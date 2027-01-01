import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);

  try {
    const body = await req.json().catch(() => ({}));
    const accessToken = body?.accessToken;
    if (typeof accessToken !== "string" || accessToken.length < 20 || accessToken.length > 4096) {
      return reply({ error: "Pi access token required" }, 400);
    }

    // Pi Platform API is the source of truth. Never trust client-supplied identity fields.
    const piResponse = await fetch("https://api.minepi.com/v2/me", {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(12000),
    });
    if (!piResponse.ok) return reply({ error: "Pi authentication failed" }, 401);

    const pioneerResponse = await piResponse.json();
    const pioneer = pioneerResponse?.user ?? pioneerResponse;
    if (typeof pioneer?.uid !== "string" || typeof pioneer?.username !== "string" || !pioneer.username.trim()) {
      console.error("Unexpected Pi /v2/me response shape");
      return reply({ error: "Invalid Pi identity response" }, 502);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceKey) return reply({ error: "Server authentication is not configured" }, 503);

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const safeUid = pioneer.uid.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
    if (!safeUid) return reply({ error: "Invalid Pi identity" }, 502);
    const adminUids = new Set((Deno.env.get("PI_ADMIN_UIDS") || "").split(",").map((uid) => uid.trim()).filter(Boolean));
    const isPiAdmin = adminUids.has(pioneer.uid);
    const email = `pi_${safeUid}@accounts.pi-property.africa`;

    const byPiUid = await admin.from("profiles").select("id").eq("pi_uid", pioneer.uid).maybeSingle();
    if (byPiUid.error) return reply({ error: "Could not look up the Pi account" }, 503);

    let userId: string | null = byPiUid.data?.id ?? null;
    if (!userId) {
      const created = await admin.auth.admin.createUser({
        email,
        email_confirm: true,
        user_metadata: {
          pi_uid: pioneer.uid,
          pi_username: pioneer.username,
          provider: "pi",
        },
      });

      if (created.error || !created.data?.user) {
        const listed = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
        const matching = listed.data?.users?.find((u: { email?: string }) => u.email?.toLowerCase() === email);
        if (listed.error || !matching) return reply({ error: "Could not create the Pi account" }, 503);
        userId = matching.id;
        const updated = await admin.auth.admin.updateUserById(userId, {
          user_metadata: { pi_uid: pioneer.uid, pi_username: pioneer.username, provider: "pi" },
          email_confirm: true,
        });
        if (updated.error) return reply({ error: "Could not update the Pi account" }, 503);
      } else {
        userId = created.data.user.id;
      }
    }

    const profileById = await admin.from("profiles").select("id, role").eq("id", userId).maybeSingle();
    if (profileById.error) return reply({ error: "Could not load the Pi profile" }, 503);
    if (profileById.data) {
      const updatedProfile = await admin.from("profiles").update({
        pi_uid: pioneer.uid,
        pi_username: pioneer.username,
        full_name: pioneer.username,
        role: isPiAdmin ? "admin" : (profileById.data.role === "admin" ? "member" : profileById.data.role),
        updated_at: new Date().toISOString(),
      }).eq("id", userId);
      if (updatedProfile.error) return reply({ error: "Could not update the Pi profile" }, 503);
    } else {
      const insertedProfile = await admin.from("profiles").insert({
        id: userId,
        pi_uid: pioneer.uid,
        pi_username: pioneer.username,
        full_name: pioneer.username,
        role: isPiAdmin ? "admin" : "member",
      });
      if (insertedProfile.error) return reply({ error: "Could not create the Pi profile" }, 503);
    }

    const link = await admin.auth.admin.generateLink({ type: "magiclink", email });
    const tokenHash = link.data?.properties?.hashed_token;
    if (link.error || typeof tokenHash !== "string" || !tokenHash) {
      console.error("Supabase generateLink failed:", link.error?.message);
      return reply({ error: "Could not establish a secure application session" }, 503);
    }

    return reply({
      verified: true,
      uid: pioneer.uid,
      username: pioneer.username,
      token_hash: tokenHash,
      type: "magiclink",
    });
  } catch (error) {
    console.error("verify-pi-user failed:", error);
    return reply({ error: "Authentication service temporarily unavailable" }, 503);
  }
});
