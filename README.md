# PiProperty Africa

African real-estate marketplace powered by Pi Network.

## Live references
- Pi Browser application: https://propertyafrica4346.pinet.com
- Public web application: https://propertyafrique.vercel.app
- Supabase project: https://supabase.com/dashboard/project/urokmwermscderevzlyd

## Recovery status
This repository is the independent source-control home for PiProperty Africa.
The currently deployed Vercel snapshot was inspected. Its deployment file listing
exposed two paths that resolve to the same HTML asset. The Vercel file-content
connector returned a truncated base64 payload, so the full deployed frontend
source could not safely be reconstructed from that response.

The authentication Edge Function below is the recovered active implementation.
The repository is therefore a **recovery checkpoint**, not yet a complete,
reproducible application source tree. Do not deploy from this repository until
the frontend source and any required database schema/migrations have been
recovered and reviewed.

## Supabase Edge Function
Function: `verify-pi-user`

Required server secrets:
- `SUPABASE_URL` (normally injected by Supabase)
- `SUPABASE_SERVICE_ROLE_KEY`

Never put the service-role key or Pi API credentials in frontend code or commit
secrets to this repository.

## Next recovery steps
1. Recover the complete deployed HTML asset (not a truncated response).
2. Restore static assets, configuration, and the exact Supabase schema/migrations.
3. Add tests for the Pi SDK browser flow and Edge Function.
4. Validate authentication inside Pi Browser before changing production URLs.
