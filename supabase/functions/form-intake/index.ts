const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const allowedOrigin = Deno.env.get("FONCIER_ALLOWED_ORIGIN") || "https://mathildekw.com";
const sheetsUrl = Deno.env.get("FONCIER_GOOGLE_SHEETS_WEBHOOK") || "";
const sheetsSecret = Deno.env.get("FONCIER_GOOGLE_SHEETS_SECRET") || "";
const cors = {
  "Access-Control-Allow-Origin": allowedOrigin,
  "Access-Control-Allow-Headers": "authorization,apikey,content-type,x-client-info",
  "Access-Control-Allow-Methods": "POST,OPTIONS"
};

function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });
}
function clean(value: unknown, max = 500) { return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max); }
async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
function requestIdentity(request: Request) {
  return (request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim();
}
function originAllowed(request: Request) {
  const origin = request.headers.get("origin");
  return !origin || origin === allowedOrigin;
}
async function database(path: string, init: RequestInit = {}) {
  const response = await fetch(`${supabaseUrl}/rest/v1/${path}`, { ...init, headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json", Prefer: "return=representation", ...(init.headers || {}) } });
  const text = await response.text();
  if (!response.ok) throw new Error(`Database ${response.status}: ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
}
async function syncSheet(kind: string, id: string, row: Record<string, unknown>) {
  if (!sheetsUrl) return { status: "not_configured", error: "Webhook Google Sheets absent" };
  try {
    const url = new URL(sheetsUrl);
    if (sheetsSecret && !url.searchParams.has("secret")) url.searchParams.set("secret", sheetsSecret);
    const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", "X-PK-Secret": sheetsSecret }, body: JSON.stringify({ kind, unique_id: id, row }) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result.ok !== true) throw new Error(result.error || `HTTP ${response.status}`);
    return { status: "synced", error: null };
  } catch (error) { return { status: "failed", error: String(error).slice(0, 500) }; }
}
async function withinRateLimit(request: Request) {
  const response = await database("rpc/consume_public_api_rate_limit", { method: "POST", body: JSON.stringify({ p_scope: "form-intake", p_identifier_hash: await sha256(requestIdentity(request)), p_limit: 12, p_window_seconds: 3600 }) });
  return response === true;
}

// Only the dedicated estimation landing page uses the transactional reservation.
// Other form-intake callers retain their existing path and schema.
const estimationPath = "/estimation-immobiliere-tahiti.html";
const estimationOrigin = "https://mathildekw.com";
const estimationTypes = ["Maison", "Appartement", "Terrain"];
const estimationCommunes = ["Faa’a", "Punaauia", "Paea", "Papeete", "Arue", "Pirae", "Mahina", "Papara", "Hitia’a O Te Ra", "Teva I Uta", "Taiarapu Est", "Taiarapu Ouest", "Autre commune ou île"];
const estimationTimings = ["Dans les 3 prochains mois", "Dans les 3 à 6 mois", "Dans les 6 à 12 mois", "Projet de vente plus tard", "Déjà en vente, sans offre concluante"];
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function isEstimationLanding(source: unknown) {
  try { const u = new URL(String(source)); return u.origin === estimationOrigin && u.pathname === estimationPath; }
  catch { return false; }
}
function cleanEstimationSource(source: unknown) {
  const u = new URL(String(source));
  const cleanUrl = new URL(estimationPath, estimationOrigin);
  for (const key of ["utm_source","utm_medium","utm_campaign","utm_content","utm_term"]) {
    const value = u.searchParams.get(key);
    if (value && /^[a-zA-Z0-9_.-]{1,100}$/.test(value)) cleanUrl.searchParams.set(key,value);
  }
  return cleanUrl.href;
}
function canonicalPhone(phone: string) {
  if (!/^\+?[\d\s().-]+$/.test(phone)) return "";
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.length === 8) digits = "689" + digits;
  if (digits.length < 8 || digits.length > 15 || /^(\d)\1+$/.test(digits) || /^(?:689)?0+$/.test(digits)) return "";
  return digits;
}
function fingerprintText(s: string) { return s.normalize("NFKC").trim().replace(/\s+/g," ").toLowerCase(); }

async function saveEstimation(data: Record<string, any>, request: Request) {
  // The landing page sends both contact channels and explicit seller consent.
  const input = data.payload;
  if (!input || typeof input !== "object" || Array.isArray(input)) return reply({error:"Demande invalide"},400);
  const key = String(input.submission_id ?? "").trim().toLowerCase();
  const nom = clean(input.nom,120);
  const telephone = clean(input.telephone,30);
  const normalizedPhone = canonicalPhone(telephone);
  const email = clean(input.email,180).toLowerCase();
  const commune = clean(input.commune,80), type = clean(input.type,40), delai = clean(input.delai,80);
  if (request.headers.get("origin") !== allowedOrigin || !isEstimationLanding(data.source)) return reply({error:"Origine non autorisée"},403);
  if (!uuidPattern.test(key) || !nom || !normalizedPhone || !/^\S+@[^\s@]+\.[^\s@]+$/.test(email)
      || !estimationTypes.includes(type) || !estimationCommunes.includes(commune) || !estimationTimings.includes(delai)
      || input.proprietaire !== "Propriétaire ou personne autorisée"
      || !(input.privacy_consent === "true" || input.privacy_consent === true)) {
    return reply({error:"Vérifie tes coordonnées et ton projet de vente"},400);
  }
  const source = cleanEstimationSource(data.source);
  const payload = {
    nom, telephone, email, commune, type, delai,
    objectif: (delai === estimationTimings[0] || delai === estimationTimings[4]) ? "Vendre maintenant" : "Vendre dans quelques mois",
    proprietaire: "Propriétaire ou personne autorisée", privacy_consent: "true",
    message: "Projet de vente confirmé. Échéance / situation : "+delai+".",
    submission_id: key
  };
  // Exclude attribution from exact-match deduplication: first touch is retained.
  // The 30-minute window does not permanently suppress a different project.
  const fingerprint = await sha256(JSON.stringify([fingerprintText(nom), normalizedPhone, email, commune, type, delai]));
  const reserved = await database("rpc/reserve_estimation_intake_v1", {method:"POST",body:JSON.stringify({
    p_request_key:key,p_fingerprint:fingerprint,p_source:source,p_contact_name:nom,p_phone:telephone,p_email:email,p_payload:payload
  })});
  if (reserved?.conflict === true) return reply({error:"Cette référence correspond déjà à une autre demande"},409);
  const stored = reserved?.stored;
  if (!stored?.id) throw new Error("Estimation reservation unavailable");
  // A repeated delivery cannot make another CRM webhook call. In case of a
  // missing/failed acknowledgement reconcile by canonical reference before any
  // recovery. The sheet writer has not yet been verified as an atomic upsert.
  if (reserved.dispatch_sheet !== true) {
    const notification = stored.sheet_status === "synced" ? "sent" : "pending";
    return reply({saved:true,reference:stored.id,deduplicated:true,notification},notification==="sent"?200:202);
  }
  const row = {...stored.payload,id:stored.id,created_at:stored.created_at,source:stored.source,phone:stored.phone,email:stored.email};
  const sheet = await syncSheet("estimation_request",stored.id,row);
  try{
    await database(`public_form_submissions?id=eq.${encodeURIComponent(String(stored.id))}`,{
      method:"PATCH",body:JSON.stringify({sheet_status:sheet.status,sheet_error:sheet.status==="synced"?null:"Synchronisation CRM à contrôler"})
    });
  }catch{
    // Persistence was confirmed, but the sync state is uncertain; do not retry.
    console.error("Estimation CRM status could not be persisted");
    return reply({saved:true,reference:stored.id,deduplicated:false,notification:"pending"},202);
  }
  if(sheet.status!=="synced")return reply({saved:true,reference:stored.id,deduplicated:false,notification:sheet.status},202);
  return reply({saved:true,reference:stored.id,deduplicated:false,notification:"sent"},201);
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { headers: cors });
  if (request.method !== "POST") return reply({ error: "Méthode non autorisée" }, 405);
  if (!originAllowed(request)) return reply({ error: "Origine non autorisée" }, 403);
  if (Number(request.headers.get("content-length") || 0) > 32768) return reply({ error: "Requête trop volumineuse" }, 413);
  try {
    if (!await withinRateLimit(request)) return reply({ error: "Trop de demandes. Réessaie plus tard." }, 429);
    const data = await request.json();
    if (JSON.stringify(data).length > 32768) return reply({ error: "Requête trop volumineuse" }, 413);
    if (clean(data.website)) return reply({ accepted: true }, 202);
    const kind = clean(data.kind, 60);
    if (kind === "estimation_request" && (isEstimationLanding(data.source) || Object.prototype.hasOwnProperty.call(data.payload ?? {}, "submission_id"))) return await saveEstimation(data, request);
    const payload = data.payload && typeof data.payload === "object" ? data.payload : {};
    const phone = clean(payload.phone || payload.telephone, 50);
    const email = clean(payload.email, 180).toLowerCase();
    const contactName = clean(payload.contact_name || payload.nom || payload.prenom || payload.fullName, 180);
    if (!kind || !clean(data.source, 300) || (!phone && !email)) return reply({ error: "Coordonnées obligatoires manquantes" }, 400);
    const existing = kind === "kw_offers_email" && email
      ? (await database(`public_form_submissions?kind=eq.kw_offers_email&email=eq.${encodeURIComponent(email)}&select=*&limit=1`))[0]
      : null;
    const submission = { kind, source: clean(data.source, 300), contact_name: contactName || null, phone: phone || null, email: email || null, payload };
    const stored = existing
      ? (await database(`public_form_submissions?id=eq.${existing.id}`, { method: "PATCH", body: JSON.stringify(submission) }))[0]
      : (await database("public_form_submissions", { method: "POST", body: JSON.stringify(submission) }))[0];
    const row = { ...payload, id: stored.id, created_at: stored.created_at, source: data.source, phone, email };
    const sheet = await syncSheet(kind, stored.id, row);
    await database(`public_form_submissions?id=eq.${stored.id}`, { method: "PATCH", body: JSON.stringify({ sheet_status: sheet.status, sheet_error: sheet.error }) });
    if (sheet.status !== "synced") return reply({ saved: true, reference: stored.id, deduplicated: !!existing, notification: sheet.status, warning: "Enregistré, notification en attente" }, 202);
    return reply({ saved: true, reference: stored.id, deduplicated: !!existing, notification: "sent" }, existing ? 200 : 201);
  } catch (error) {
    console.error("Form intake failed; check internal status and reference");
    return reply({ error: "Impossible d’enregistrer le formulaire" }, 500);
  }
});
