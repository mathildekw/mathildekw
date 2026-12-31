const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { stripTypeScriptTypes } = require('node:module');
const { randomUUID } = require('node:crypto');
const path = require('node:path');
const vm = require('node:vm');
const source = "https://mathildekw.com/estimation-immobiliere-tahiti.html?utm_source=meta&utm_medium=paid_social&utm_campaign=estimation_tahiti_2027";
let handler, rows = [], sheets = [], keys = new Map(), failSheet = false, allowRate = true, now = 0;
const env = {SUPABASE_URL:'https://mock-db.invalid',SUPABASE_SERVICE_ROLE_KEY:'mock',FONCIER_ALLOWED_ORIGIN:'https://mathildekw.com',FONCIER_GOOGLE_SHEETS_WEBHOOK:'https://mock-sheets.invalid',FONCIER_GOOGLE_SHEETS_SECRET:'mock'};
global.Deno = {env:{get:k=>env[k]},serve:fn=>handler=fn};
global.fetch = async (input, init={}) => {
  const u = new URL(input), b = init.body ? JSON.parse(init.body):{};
  assert.ok(['mock-db.invalid','mock-sheets.invalid'].includes(u.hostname),'All HTTP must be mocked');
  if(u.hostname==='mock-sheets.invalid'){
    sheets.push(b);
    await new Promise(resolve=>setTimeout(resolve,2));
    return Response.json({ok:!failSheet},{status:failSheet?503:200});
  }
  if(u.pathname.endsWith('consume_public_api_rate_limit')) return Response.json(allowRate);
  if(u.pathname.endsWith('reserve_estimation_intake_v1')){
    // Simulates the reservation RPC contract, not its PostgreSQL transaction.
    let match = keys.get(b.p_request_key);
    if(match && match.fingerprint!==b.p_fingerprint) return Response.json({conflict:true});
    if(!match){
      match=[...keys.values()].find(x=>x.fingerprint===b.p_fingerprint && x.time>=now-30*60*1000);
      if(match) keys.set(b.p_request_key,match);
      else{
        const stored={id:'mock-'+(rows.length+1),kind:'estimation_request',created_at:'2026-12-31T00:00:00Z',source:b.p_source,contact_name:b.p_contact_name,email:b.p_email,phone:b.p_phone,payload:b.p_payload,sheet_status:'pending'};
        rows.push(stored);keys.set(b.p_request_key,{fingerprint:b.p_fingerprint,stored,time:now});
        return Response.json({dispatch_sheet:true,stored});
      }
    }
    return Response.json({dispatch_sheet:false,stored:match.stored});
  }
  if(u.pathname.endsWith('public_form_submissions')&&init.method==='POST'){
    const row={id:'mock-'+(rows.length+1),created_at:'2026-12-31T00:00:00Z',...b};rows.push(row);return Response.json([row]);
  }
  if(init.method==='PATCH'){
    const id=u.searchParams.get('id')?.slice(3), row=rows.find(x=>x.id===id);assert.ok(row);Object.assign(row,b);return Response.json([row]);
  }
  throw Error('Unexpected mock query');
};
const raw=readFileSync(path.join(__dirname,'../supabase/functions/form-intake/index.ts'),'utf8');
vm.runInThisContext(stripTypeScriptTypes(raw),{filename:'form-intake.mock.js'});
const payload={nom:'TEST ISOLÉ',telephone:'88 00 12 34',email:'fixture@example.invalid',commune:'Pirae',type:'Terrain',delai:'Dans les 3 prochains mois',objectif:'Vendre maintenant',proprietaire:'Propriétaire ou personne autorisée',privacy_consent:'true',submission_id:randomUUID()};
const request=(p=payload,s=source,kind='estimation_request')=>({kind,source:s,payload:p});
const call=async (body=request(),origin='https://mathildekw.com')=>{
  const r=await handler(new Request(source,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)}));
  return {status:r.status,body:await r.json()};
};
(async()=>{
  const results=await Promise.all(Array.from({length:4},()=>call()));
  assert.equal(rows.length,1);assert.equal(sheets.length,1);
  assert.equal(results.filter(r=>r.status===201).length,1);
  assert.ok(results.every(r=>r.body.saved && r.body.reference===rows[0].id));
  assert.equal(sheets[0].unique_id,rows[0].id);assert.equal(sheets[0].row.source,source);assert.equal(sheets[0].row.email,payload.email);assert.equal(sheets[0].row.privacy_consent,'true');assert.equal(sheets[0].row.objectif,'Vendre maintenant');
  const alias=await call(request({...payload,submission_id:randomUUID(),telephone:'+689 88 00 12 34',email:'Fixture@EXAMPLE.INVALID',nom:'test isolé'},source+'&utm_content=other'));
  assert.equal(alias.status,200);assert.equal(alias.body.reference,rows[0].id);assert.equal(sheets.length,1);assert.equal(rows[0].source,source);
  const conflict=await call(request({...payload,commune:'Arue'}));assert.equal(conflict.status,409);
  let r=await call(request({...payload,submission_id:randomUUID(),commune:'Arue'}));assert.equal(r.status,201);assert.equal(rows.length,2);
  for(const [change,expected] of [[{email:''},400],[{telephone:'00000000'},400],[{privacy_consent:false},400],[{proprietaire:'Non'},400],[{submission_id:'invalid'},400],[{submission_id:payload.submission_id+'extra'},400],[{type:'Invalide'},400],[{delai:'Patrimoine'},400]]){
    assert.equal((await call(request({...payload,...change}))).status,expected);
  }
  assert.equal((await call(request(payload,'https://foreign.invalid/'))).status,403);
  assert.equal((await call(request(),'https://foreign.invalid')).status,403);
  assert.equal(rows.length,2);assert.equal(sheets.length,2);
  failSheet=true;const failedPayload={...payload,submission_id:randomUUID(),commune:'Mahina'};
  r=await call(request(failedPayload));assert.equal(r.status,202);assert.equal(r.body.saved,true);assert.equal(r.body.notification,'failed');const failedRef=r.body.reference;
  failSheet=false;r=await call(request(failedPayload));assert.equal(r.status,202);assert.equal(r.body.reference,failedRef);assert.equal(sheets.length,3);assert.equal(rows.length,3);
  now=31*60*1000;r=await call(request({...payload,submission_id:randomUUID()}));assert.equal(r.status,201);assert.equal(rows.length,4);
  allowRate=false;assert.equal((await call()).status,429);allowRate=true;
  r=await call(request({nom:'TEST',telephone:'88 00 12 35',email:'visit@example.invalid'},'https://mathildekw.com/visite.html','visit_request'));assert.equal(r.status,201);assert.equal(sheets.at(-1).kind,'visit_request');
  console.log('PASS: concurrent replay, equivalent new UUID, first attribution, changed-payload conflict, distinct project, 8 validation cases, foreign origins, failed CRM sync and safe repeat, dedupe window, rate limit, and legacy visit path. All HTTP and database RPC mocked; no real records or emails.');
})().catch(e=>{console.error(e);process.exitCode=1;});
