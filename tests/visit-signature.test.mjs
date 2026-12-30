import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const edge = await readFile(new URL("supabase/functions/visit-signature/index.ts", root), "utf8");
const migration = await readFile(new URL("supabase/migrations/20261027010000_visit_signature_system.sql", root), "utf8");
const retryMigration = await readFile(new URL("supabase/migrations/20261027023000_visit_signature_email_retry.sql", root), "utf8");
const page = await readFile(new URL("signature-bon-visite.html", root), "utf8");
const client = await readFile(new URL("signature-bon-visite.js", root), "utf8");

assert.match(edge, /verifyTallySignature/);
assert.match(edge, /HMAC/);
assert.match(edge, /TALLY_TERRAIN_WEBHOOK_SECRET/);
assert.match(edge, /document_hash/);
assert.match(edge, /evidenceHash/);
assert.match(edge, /ipPepper/);
assert.match(edge, /auth\/v1\/otp\?redirect_to=/);
assert.match(edge, /signature-bon-visite\.html\?request=/);
assert.doesNotMatch(edge, /\n\s*email_redirect_to\s*:/);
assert.match(edge, /retryPendingEmails/);
assert.match(edge, /email_attempts/);
assert.match(edge, /email: sent \? "sent" : "queued"/);
assert.match(edge, /auth\/v1\/user/);
assert.match(edge, /Bon de presentation et de visite/);
assert.doesNotMatch(edge.toLowerCase(), /talqor/);
assert.match(migration, /enable row level security/i);
assert.match(migration, /revoke all .* anon, authenticated/i);
assert.match(migration, /source_event_id/);
assert.match(migration, /evidence_hash/);
assert.match(retryMigration, /visit-signature-email-retry/);
assert.match(retryMigration, /visit-signature\/retry-email/);
assert.match(retryMigration, /next_email_attempt_at/);
assert.match(page, /noindex,nofollow,noarchive/);
assert.match(page, /Signer et confirmer le bon de visite/);
assert.match(page, /data-signature-feedback/);
assert.match(page, /data-signer-error/);
const listing = await readFile(new URL("terrain-professionnel-punaauia.html", root), "utf8");
// The land listing deliberately returned to a simple Tally inquiry in 4a27e34.
// Preserve the personal follow-up and confidentiality, not the retired auto-signature UI.
assert.match(listing, /data-tally-src="https:\/\/tally\.so\/embed\/RWGO0j\?/);
assert.match(listing, /href="https:\/\/tally\.so\/r\/RWGO0j"/);
assert.match(listing, /Je reçois ta demande par email et je te recontacte personnellement/);
assert.match(listing, /localisation exacte est communiquée après qualification de la demande/);
assert.doesNotMatch(listing, /Tally\.FormSubmitted|data-visit-confirmation|deuxième email distinct/);
assert.match(client, /Authorization: "Bearer "/);
assert.match(client, /certificateBase64/);
assert.match(client, /Ce nom ne correspond pas à ta demande/);
assert.match(client, /scrollIntoView/);

console.log("visit-signature: validation email, intégrité et preuve contrôlées");
