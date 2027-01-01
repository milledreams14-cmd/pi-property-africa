# PiProperty Africa

African real-estate marketplace powered by Pi Network.

## Live references
- Pi Browser application: https://propertyafrica4346.pinet.com
- Public web application: https://propertyafrique.vercel.app
- Supabase project: https://supabase.com/dashboard/project/urokmwermscderevzlyd

## Recovery and deployment

The Vercel project must use this repository root as its Root Directory. There is no build step: [vercel.json](vercel.json) sets the static output directory to `src`, where [index.html](src/index.html) is the actual application entry point. Vercel then serves it at `/`. A project setting that points the Root Directory at `src` would make that output path incorrect.

The browser authentication flow is user initiated. The page loads and initializes Pi SDK in Mainnet mode (`sandbox: false`); pressing **Sign in with Pi** calls `Pi.authenticate(['username'])`. The access token goes to `verify-pi-user`, which checks it against Pi's `/v2/me`, creates or finds the Supabase user/profile, and returns a one-time magic-link token hash. The browser exchanges that hash with `verifyOtp` and displays the verified Pioneer username. The Pi app ID and registered URLs remain configured in Pi Developer Portal.

This repository still has no database migrations or schema definitions, so table policies and the deployed Supabase function configuration cannot be established from Git alone. Verify those against the Supabase project before production deployment. The browser's publishable key is public by design; service-role and Pi API credentials must remain in Supabase secrets.

## Supabase Edge Function
Function: `verify-pi-user`

Required server secrets:
- `SUPABASE_URL` (normally injected by Supabase)
- `SUPABASE_SERVICE_ROLE_KEY`

Never put the service-role key or Pi API credentials in frontend code or commit
secrets to this repository.
