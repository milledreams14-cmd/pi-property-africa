# Pi Next submission draft

Status: preparation only. Do not present unverified features or a local preview as live functionality.

## Official deadline and criteria

The official deadline is Tuesday, 5 January 2027 at 11:59 PM Pacific / Wednesday, 6 January 2027 at 07:59 UTC. The official judging criteria cover Mainnet Listing Guidelines, Pi utility and ecosystem fit, technical completeness and innovation, UI/UX/accessibility/navigation, long-term Mainnet utility, and uniqueness. All team members must register, one team member submits the app, and the submission includes a public demo video no longer than three minutes. The app must have an English name, compliant logo, accurate English description, preview images, PiNet integration and a privacy policy.

Official source: https://minepi.com/pi-next/

## App metadata draft

- English app name: PiProperty Africa
- Pi Mainnet app ID: 6b34f301d6612624361ebc2b
- App URLs: preserve the URLs already registered in Pi Developer Portal; verify the exact PiNet hostname in the portal before submitting.
- Privacy policy URL after the static pages are deployed: https://propertyafrique.vercel.app/privacy.html
- Terms URL after deployment: https://propertyafrique.vercel.app/terms.html

### English description draft

PiProperty Africa helps Pioneers discover homes, land and commercial property across African countries, including rural and agricultural locations. Users can browse and filter listings, save favorites, send enquiries, and sign in with their Pi account. Sellers can submit property details and photographs for review. Listing information and seller-provided documents are not a legal title guarantee; buyers should verify original records with local authorities before paying.

## Demonstration outline (about 2:30)

1. **0:00–0:20 — Need:** show why buyers and sellers need rural and cross-border property discovery.
2. **0:20–0:45 — Pi identity:** in Pi Browser, press the Pi sign-in button and show the real Pi permission flow and verified username. Do not use a simulated login.
3. **0:45–1:10 — Discovery:** search a real published listing by country, location and property type; open its photographs and details.
4. **1:10–1:50 — Seller:** sign in with a real seller account, create a listing, preview it and submit it. Show the persisted status in the seller dashboard.
5. **1:50–2:15 — Buyer contact:** save a real listing and submit an enquiry; show its receipt to the seller account.
6. **2:15–2:30 — Trust:** show the real moderation queue and explain that document review is not proof of title.

Only record steps that have passed against the live Supabase project and Pi Browser. If Pi sign-in, upload or moderation is not verified, omit that step and disclose the limitation.

## Submission checklist

- [ ] Confirm every team member registered for Pi Next in Developer Web Console.
- [ ] Confirm the current Pi app name, app ID, Mainnet setting and exact registered PiNet/Vercel URLs in Developer Portal.
- [ ] Deploy and verify root, privacy and terms URLs.
- [ ] Verify a real Pi sign-in and session in Pi Browser.
- [ ] Verify listing creation, image upload, buyer enquiry, favorites and seller dashboard with real accounts.
- [ ] Set the exact admin Pi UID in Supabase secret PI_ADMIN_UIDS; test the already-deployed admin-moderate v1 function.
- [ ] Review database and Storage RLS policies against the production schema.
- [ ] Capture genuine screenshots from the deployed app. Do not use sample cards as real offers.
- [ ] Check logo against Pi trademark rules and use an accurate English listing description.
- [ ] Record and publish an unedited, genuine feature walkthrough of at most three minutes.
- [ ] Submit once through Developer Web Console and include the public video, team members, preview images and policy URL.

## Current limits

The repository now contains one security-hardening migration; it still does not contain the complete original production schema or all RLS/Storage policy definitions. The admin-moderate Edge Function is deployed as version 1, but the exact PI_ADMIN_UIDS secret must be configured and verified before admin actions can be declared operational. verify-pi-user remains deployed at version 5; the source update to UID-based admin assignment and stale-role demotion is not deployed. Pi Browser authentication and real production persistence remain unverified. This checklist is a draft; it is not a submitted hackathon application.
