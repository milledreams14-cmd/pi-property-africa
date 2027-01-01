import assert from 'node:assert/strict';
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';

const root = process.cwd();
const config = JSON.parse(await readFile(path.join(root, 'vercel.json'), 'utf8'));
assert.equal(config.outputDirectory, 'src', 'Vercel must publish src');
const output = path.join(root, config.outputDirectory);
assert.deepEqual((await readdir(output)).sort(), ['index.html', 'privacy.html', 'terms.html'], 'the configured output must contain the app and legal pages');
const html = await readFile(path.join(output, 'index.html'), 'utf8');
const inlineScripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)].filter(([, attrs]) => !/(?:^|\s)src\s*=/.test(attrs));
assert.ok(inlineScripts.length > 0, 'the app must include inline scripts');
for (const [i, script] of inlineScripts.entries()) new vm.Script(script[2], { filename: 'src/index.html:inline-' + (i + 1) });

const resourceRefs = [...html.matchAll(/\b(?:src|href)\s*=\s*['\"]([^'\"]+)['\"]/gi)].map(([, ref]) => ref);
const unresolvedRelativeRefs = resourceRefs.filter(ref => !/^(?:[a-z][a-z0-9+.-]*:|\/|#)/i.test(ref));
assert.deepEqual(unresolvedRelativeRefs, [], 'all relative assets must resolve within the static output');
for (const ref of resourceRefs.filter(ref => ref.startsWith('/') && !ref.startsWith('//'))) {
  const target = ref === '/' ? path.join(output, 'index.html') : path.join(output, ref.slice(1));
  await stat(target);
}
assert.match(html, /pi\.init\(\{version:'2\.0',sandbox:false\}\)/, 'Pi must initialize in Mainnet mode');
assert.match(html, /pi\.authenticate\(\['username'\]/, 'sign-in must request a real Pi identity');
assert.match(html, /functions\/v1\/verify-pi-user/, 'Pi identity must be checked by the Edge Function');
assert.match(html, /verifyOtp\(\{token_hash:data\.token_hash,type:'magiclink'\}\)/, 'the verified token must establish a Supabase session');
assert.doesNotMatch(html, /onAuthStateChange\(async/, 'auth listener must release Supabase lock before loading a profile');
assert.match(html, /if\(window\.__ppSession\?\.user\?\.id===userId\)profile=r\.data/, 'stale profile responses must be ignored');
assert.match(html, /function previewListing\(/, 'listing preview must be available before publication');
assert.match(html, /async function editListing\(/, 'owners must be able to edit their own listing');
assert.match(html, /\.eq\('owner_id',window\.__ppSession\.user\.id\)\.select\(\)\.single\(\)/, 'listing edits must be scoped to the signed-in owner');
assert.match(html, /q\.range\(all\.length,all\.length\+pageSize-1\)/, 'search must page beyond the first set of results');
const payloadSource = html.match(/function listingPayload\(v\)\{[\s\S]*?\n\}/)?.[0];
assert.ok(payloadSource, 'listing validation and persistence payload must exist');
const payloadContext = { window: { __ppSession: { user: { id: 'seller-1' } } }, currencyForCountry: () => 'XOF' };
vm.runInNewContext(payloadSource + '\nthis.makePayload=listingPayload;', payloadContext);
const land = payloadContext.makePayload({ title: 'Five hectare farm', description: 'Rural farmland near the village with road access and water.', transaction_type: 'sale', property_type: 'land', price: '2500000', country_code: 'BJ', city: '', neighborhood: '', area_value: '5', area_unit: 'ha', bedrooms: '', bathrooms: '', locality: 'Kpota', land_subtype: 'agricultural', region: 'Plateau', district: '', commune: '', land_use: 'crops', water_access: 'well', road_access: 'dirt', electricity_available: '', zoning_status: '', document_status: 'not_declared', gps_latitude: '', gps_longitude: '' });
assert.equal(land.area_m2, 50000, 'hectares must persist as square metres');
assert.equal(land.locality, 'Kpota', 'rural locality must be retained');
assert.equal(land.status, 'pending_review', 'seller submission must enter review');
assert.throws(() => payloadContext.makePayload({ property_type: 'land', locality: '' }), /village or locality/, 'land without a rural locality must be rejected');

assert.match(html, /adminRequest\(\{action:'document'/, 'admin mutations must call the server function');
assert.match(html, /adminRequest\(\{action:'listing'/, 'listing moderation must call the server function');
const adminFunction = await readFile(path.join(root, 'supabase/functions/admin-moderate/index.ts'), 'utf8');
assert.match(adminFunction, /auth\.getUser\(match\[1\]\)/, 'moderation must validate the Supabase bearer token server-side');
assert.match(adminFunction, /PI_ADMIN_UIDS/, 'moderation must require a Pi UID allowlist');
assert.match(adminFunction, /profile\.data\?\.pi_uid/, 'moderation must match the verified profile UID');
const verifyFunction = await readFile(path.join(root, 'supabase/functions/verify-pi-user/index.ts'), 'utf8');
const securityMigration = await readFile(path.join(root, 'supabase/migrations/20270101224138_harden_profile_listing_permissions.sql'), 'utf8');
assert.match(securityMigration, /guard_listing_trust_fields/);
assert.match(securityMigration, /REVOKE INSERT, UPDATE, DELETE ON TABLE public\.profiles FROM authenticated/);
assert.match(verifyFunction, /role: isPiAdmin \? "admin" : "member"/, 'new admin profiles must use the Pi UID allowlist');
assert.match(verifyFunction, /profileById\.data\.role === "admin" \? "member"/, 'stale admin roles must be demoted when the UID is not allowlisted');
assert.doesNotMatch(verifyFunction, /username\.toLowerCase\(\) === \"evrardboss\"/, 'username must not grant admin access');
assert.match(await readFile(path.join(output, 'privacy.html'), 'utf8'), /Privacy policy/i, 'privacy policy must be a published page');

const profileSource = html.match(/async function getProfile\(\)\{[^\n]+\}/)?.[0];
assert.ok(profileSource, 'getProfile implementation must exist');
let resolveQuery;
const pendingQuery = new Promise(resolve => { resolveQuery = resolve; });
const profileContext = { window: { __ppSession: { user: { id: 'owner-a' } } }, profile: null, db: { from() { return { select() { return this; }, eq() { return this; }, maybeSingle() { return pendingQuery; } }; } } };
vm.runInNewContext(profileSource + '\nthis.loadProfile=getProfile;', profileContext);
const loading = profileContext.loadProfile();
profileContext.window.__ppSession = { user: { id: 'owner-b' } };
resolveQuery({ data: { pi_username: 'owner-a' }, error: null });
await loading;
assert.equal(profileContext.profile, null, 'an older session must not overwrite the active profile');

console.log('Verified inline scripts, Vercel output, legal URLs, Pi auth, seller preview/edit, admin server auth, and stale-session protection.');
