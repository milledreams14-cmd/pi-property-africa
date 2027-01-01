import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" },
});
const requiredText = (value: unknown, max = 200) => typeof value === "string" && value.trim().length > 0 && value.length <= max;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);

  try {
    const authorization = req.headers.get("Authorization") || "";
    const match = authorization.match(/^Bearer\s+(.+)$/i);
    if (!match) return reply({ error: "A signed-in session is required" }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const adminUids = new Set((Deno.env.get("PI_ADMIN_UIDS") || "").split(",").map((uid) => uid.trim()).filter(Boolean));
    if (!supabaseUrl || !serviceKey) return reply({ error: "Server authentication is not configured" }, 503);
    if (adminUids.size === 0) return reply({ error: "Administrator identity is not configured" }, 503);

    const service = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const authResult = await service.auth.getUser(match[1]);
    const user = authResult.data.user;
    if (authResult.error || !user) return reply({ error: "Invalid or expired session" }, 401);

    const profile = await service.from("profiles").select("pi_uid, role").eq("id", user.id).maybeSingle();
    if (profile.error) return reply({ error: "Could not verify administrator identity" }, 503);
    if (!profile.data?.pi_uid || !adminUids.has(profile.data.pi_uid)) return reply({ error: "Administrator access required" }, 403);

    const body = await req.json().catch(() => ({}));
    if (body?.action === "queue") {
      const [listingResult, documentResult] = await Promise.all([
        service.from("listings").select("*").eq("status", "pending_review").order("created_at", { ascending: true }).limit(100),
        service.from("verification_documents").select("*,listings(title,owner_id)").eq("status", "pending").order("created_at", { ascending: true }).limit(100),
      ]);
      if (listingResult.error || documentResult.error) return reply({ error: "Could not load moderation queue" }, 503);
      const documents = await Promise.all((documentResult.data || []).map(async (document) => {
        const signed = await service.storage.from("verification-documents").createSignedUrl(document.storage_path, 300);
        return { ...document, signed_url: signed.data?.signedUrl || null };
      }));
      return reply({ listings: listingResult.data || [], documents });
    }

    if (body?.action === "listing") {
      if (!requiredText(body.id, 100) || !["published", "rejected"].includes(body.status)) return reply({ error: "Invalid listing action" }, 400);
      const changed = await service.from("listings").update({
        status: body.status,
        published_at: body.status === "published" ? new Date().toISOString() : null,
      }).eq("id", body.id).eq("status", "pending_review").select("id").maybeSingle();
      if (changed.error) return reply({ error: "Could not update listing" }, 503);
      if (!changed.data) return reply({ error: "Listing is no longer awaiting review" }, 409);
      const audit = await service.from("moderation_actions").insert({
        listing_id: body.id,
        moderator_id: user.id,
        action: body.status === "published" ? "approve" : "reject",
      });
      if (audit.error) console.error("Moderation audit insert failed", audit.error.message);
      return reply({ ok: true, id: body.id, status: body.status });
    }

    if (body?.action === "document") {
      if (!requiredText(body.id, 100) || !requiredText(body.listingId, 100) || !["verified", "rejected"].includes(body.status)) return reply({ error: "Invalid document action" }, 400);
      const now = new Date().toISOString();
      const changed = await service.from("verification_documents").update({
        status: body.status,
        reviewed_by: user.id,
        reviewed_at: now,
      }).eq("id", body.id).eq("listing_id", body.listingId).eq("status", "pending").select("id").maybeSingle();
      if (changed.error) return reply({ error: "Could not update document review" }, 503);
      if (!changed.data) return reply({ error: "Document is no longer awaiting review" }, 409);
      const verificationStatus = body.status === "verified" ? "verified" : "rejected";
      const listing = await service.from("listings").update({
        verification_status: verificationStatus,
        verified_at: verificationStatus === "verified" ? now : null,
      }).eq("id", body.listingId).select("id").maybeSingle();
      if (listing.error || !listing.data) return reply({ error: "Document was reviewed, but listing status could not be updated" }, 503);
      const audit = await service.from("moderation_actions").insert({
        listing_id: body.listingId,
        moderator_id: user.id,
        action: verificationStatus === "verified" ? "verify" : "unverify",
        note: verificationStatus === "verified" ? "Supporting document reviewed by platform moderator." : "Supporting document rejected by platform moderator.",
      });
      if (audit.error) console.error("Moderation audit insert failed", audit.error.message);
      return reply({ ok: true, id: body.id, status: body.status });
    }

    return reply({ error: "Unsupported moderation action" }, 400);
  } catch (error) {
    console.error("admin-moderate failed", error);
    return reply({ error: "Moderation service temporarily unavailable" }, 503);
  }
});
