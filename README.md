# PiProperty Africa

PiProperty Africa is a Pi-authenticated property discovery and enquiry app for urban and rural listings across African countries.

## Live references
- Pi Browser application: https://propertyafrique4346.pinet.com
- Public web application: https://propertyafrique.vercel.app
- Supabase project: https://supabase.com/dashboard/project/urokmwermscderevzlyd

## Vercel

Keep the Vercel Root Directory at the repository root. The project has no build step. vercel.json publishes src, which contains the application entry point and static privacy and terms pages. Root paths such as /privacy.html and /terms.html therefore resolve from that output directory.

Run the dependency-free repository checks with node scripts/verify.mjs. The checks parse every inline browser script, verify static output paths and exercise key Pi, listing and session contracts. They do not replace a live Pi Browser test.

## Pi authentication

Sign-in is user initiated. The browser loads Pi SDK 2.0 in Mainnet mode (sandbox: false) and then calls Pi.authenticate(['username']). It sends the resulting access token to verify-pi-user; that Edge Function verifies the identity against Pi's /v2/me, creates or finds the Supabase user and profile, and returns a one-time magic-link hash. The browser exchanges the hash with verifyOtp and uses the resulting Supabase session.

The Pi app ID and allowed URLs are managed in Pi Developer Portal and must not be changed as part of a repository deployment.

## Supabase functions and secrets

- verify-pi-user is deployed as version 5 and checks the Pi access token server-side using SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY. The repository source now uses the exact Pi UID allowlist and demotes stale admin roles, but that source update could not be deployed through the available integration. The deployed v5 still grants the admin profile role by the unique Pi username `evrardboss`; admin mutations remain separately protected by the UID allowlist in admin-moderate.
- admin-moderate is deployed on Supabase (version 1). It validates a Supabase bearer session, checks the authenticated profile's Pi UID against PI_ADMIN_UIDS, then loads private moderation queues or changes listing/document status. Set PI_ADMIN_UIDS as a Supabase Edge Function secret to a comma-separated list of exact Pi UIDs before moderation actions can work. Secret presence could not be verified through the available project connector. Do not put it in frontend files.
- The frontend's Supabase publishable key is public by design. Never put the service-role key or Pi API credentials in browser code or Git.

## Data and deployment limits

The repository does not yet include the complete production schema or original policy migrations. The migration `supabase/migrations/20270101224138_harden_profile_listing_permissions.sql` records the latest write-permission hardening. A live read-only inspection on 1 January 2027 confirmed RLS is enabled on the core profiles, listings, enquiries, favorites, image, verification and moderation tables, and that Supabase has a public `listing-images` bucket (JPEG/PNG/WebP, 8 MB) and a private `verification-documents` bucket (PDF/JPEG/PNG, 10 MB) with owner-scoped storage policies. These configuration checks do not prove end-to-end listing, enquiry, favourite or upload workflows; those still require real signed-in Pioneer tests. The `admin-moderate` function is present in source but must be deployed, and the exact Pi UID must be configured in the `PI_ADMIN_UIDS` Edge Function secret before administration can work. Never claim live workflows until they are tested with real accounts.

## Pi Next submission preparation

The official final submission deadline is Wednesday, 6 January 2027 at 07:59 UTC (Tuesday, 5 January at 11:59 PM Pacific). See [the official Pi Next page](https://minepi.com/pi-next/) and [submission checklist](docs/hackathon-submission.md). The submission requires all team members to register, one app submission per team, a public demo video of at most three minutes, preview images, an accurate English description, an English app name, a compliant logo, PiNet integration and a privacy policy.
