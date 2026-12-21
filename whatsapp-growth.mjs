// Pure, offline WhatsApp growth helpers. No network, credentials, or message sending.
export function normalizePhone(value) {
  const raw = String(value ?? '').trim();
  if (!raw || !/^[+\d\s().-]+$/.test(raw)) return null;
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  const international = raw.startsWith('+') || raw.startsWith('00');
  if (!international && /^\d{8}$/.test(digits)) digits = '689' + digits;
  else if (!international && /^0[1-9]\d{8}$/.test(digits)) digits = '33' + digits.slice(1);
  if (digits.startsWith('689')) return /^689\d{8}$/.test(digits) ? '+' + digits : null;
  if (digits.startsWith('33')) return /^33[1-9]\d{8}$/.test(digits) ? '+' + digits : null;
  return international && /^[1-9]\d{7,14}$/.test(digits) ? '+' + digits : null;
}
export function whatsappLink(phone, message = '') {
  const number = normalizePhone(phone);
  if (!number) throw new Error('Numéro WhatsApp invalide');
  return 'https://wa.me/' + number.slice(1) + (message ? '?text=' + encodeURIComponent(message) : '');
}
export function publicCatalogueEligible(property, allowedAgentIds) {
  // Fail closed: require explicit authorization, active status and verified ownership.
  const allowed = new Set(allowedAgentIds ?? []);
  return property?.publicApproved === true && property?.confidential === false &&
    property?.offMarket === false && property?.status === 'available' &&
    Array.isArray(property.agentIds) && property.agentIds.some(id => allowed.has(id));
}
export function marketingEligible(contact) {
  return Boolean(normalizePhone(contact?.phone) && contact?.marketingConsent === true &&
    typeof contact?.consentAt === 'string' && Number.isFinite(Date.parse(contact.consentAt)) &&
    typeof contact?.consentSource === 'string' && contact.consentSource.trim() &&
    contact?.optedOut === false);
}
const fold = value => String(value ?? '').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/['’\s-]/g,'');
export function matchBuyer(buyer, property) {
  let matches = [], unknown = [], conflicts = [];
  if (property?.status !== 'available' || property?.confidential !== false || property?.offMarket !== false || property?.publicApproved !== true) conflicts.push('Diffusion non autorisée ou disponibilité non confirmée');
  const check = (name, expected, actual, predicate) => {
    if (expected == null || expected === '' || (Array.isArray(expected) && !expected.length)) return;
    if (actual == null || actual === '') return unknown.push(name);
    (predicate(expected,actual) ? matches : conflicts).push(name);
  };
  const positive = v => typeof v === 'number' && Number.isFinite(v) && v > 0;
  if (!positive(buyer?.budgetXpf) || !positive(property?.priceXpf)) unknown.push('Budget/prix');
  else check('Budget',buyer.budgetXpf,property.priceXpf,(a,b)=>b<=a);
  check('Commune',buyer?.communes,property?.commune,(a,b)=>Array.isArray(a)&&a.some(c=>fold(c)===fold(b)));
  check('Type',buyer?.propertyType,property?.propertyType,(a,b)=>fold(a)===fold(b));
  check('Chambres',buyer?.minBedrooms,Number.isInteger(property?.bedrooms)?property.bedrooms:null,(a,b)=>Number.isInteger(a)&&a>=0&&b>=a);
  for (const feature of Array.isArray(buyer?.requiredFeatures)?buyer.requiredFeatures:[]) {
    check('Critère : '+feature,true,property?.features?.[feature],(a,b)=>b===true);
  }
  return {matches,unknown,conflicts,qualified:conflicts.length===0&&unknown.length===0&&matches.length>=1};
}
export function draftCampaign(property, contacts) {
  const recipients = [], excluded = [], seen = new Set();
  // Duplicate records are excluded conservatively if any record lacks permission.
  const blocked = new Set((contacts??[]).filter(c=>!marketingEligible(c)).map(c=>normalizePhone(c?.phone)).filter(Boolean));
  for (const contact of contacts??[]) {
    const phone=normalizePhone(contact?.phone);
    if (!marketingEligible(contact)||blocked.has(phone)) {excluded.push({id:contact?.id,reason:'Consentement absent, contradictoire ou retiré'});continue;}
    const result=matchBuyer(contact,property);
    if (!result.qualified) {excluded.push({id:contact.id,reason:'Critères non confirmés ou incompatibles',...result});continue;}
    if (seen.has(phone)) {excluded.push({id:contact.id,reason:'Doublon'});continue;}
    seen.add(phone);
    recipients.push({id:contact.id,phone,match:result});
  }
  return {state:'draft',requiresHumanApproval:true,recipients,excluded};
}
