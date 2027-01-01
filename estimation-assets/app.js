"use strict";
const form=document.querySelector('#lead'),steps=[...form.querySelectorAll('[data-step]')],bars=[...document.querySelectorAll('.progress i')],counter=document.querySelector('#counter'),error=document.querySelector('#error'),actions=document.querySelector('#actions'),next=document.querySelector('#next'),success=document.querySelector('#success'),estimate=document.querySelector('#estimation'),sticky=document.querySelector('#sticky-estimation');
const mode=document.body.dataset.estimationMode==="production"&&location.origin==="https://mathildekw.com"&&location.pathname==="/estimation-immobiliere-tahiti.html"?"production":"preview";
const query=new URLSearchParams(location.search);
const qaMode=query.get("measurement_debug")==="1"&&query.get("utm_campaign")==="estimation_tracking_qa"&&query.get("utm_source")==="internal"&&query.get("utm_medium")==="test";
let step=0,type='',submitting=false,completed=false,formVisible=true,started=false,submission=null,ambiguous=false;
const recovery=document.querySelector('#form-recovery');
const replayKey='mk_estimation_pending_v1';
const uuidPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
// Store only the opaque request identifier and timestamp, never contact details.
let retryId=null;
function pending(recent,id){
  if(mode!=="production")return;
  try{if(recent)sessionStorage.setItem(replayKey,JSON.stringify({at:Date.now(),id:id||null}));else sessionStorage.removeItem(replayKey);}catch{}
}
function previousPending(){
  if(mode!=="production")return null;
  try{
    const value=JSON.parse(sessionStorage.getItem(replayKey)||"null");
    const at=typeof value==="number"?value:Number(value?.at);
    if(at>0&&Date.now()-at<7200000)return {id:uuidPattern.test(value?.id||"")?value.id:null};
  }catch{}
  return null;
}
const previous=previousPending();
ambiguous=!!previous;retryId=previous?.id||null;
function recover(message){
  error.textContent=message;error.hidden=false;recovery.hidden=false;
}
function uncertainMessage(){return retryId
  ?"La confirmation n’a pas été reçue. Tu peux réessayer avec les mêmes informations, sans créer de doublon, ou me joindre directement."
  :"Ton envoi est peut-être déjà enregistré. Pour éviter une demande en double, contacte-moi directement : je vérifierai avec toi.";}

const data=()=>Object.fromEntries(new FormData(form).entries());
const events=[];
function measure(event,details={}){
  // First-party in-memory preview events, never personal data or external tracking.
  const item={event,step:typeof details.step==="number"?details.step:step+1,...(details.code?{code:details.code}:{})};
  events.push(item);
  document.dispatchEvent(new CustomEvent("estimation:analytics",{detail:{...item}}));
  // Future live deployment only: integrate the site's verified consent manager.
  // Deny by default, and trigger Lead only after the server has confirmed the save.
  if(mode==="production"){
    const privacy=window.estimationTrackingConsent||{};
    // Consent-gated GA4 and Clarity events are handled by tracking.js; Meta remains separate.
    if(event==="estimation_request_saved"&&privacy.marketing===true&&typeof window.fbq==="function")window.fbq("track","Lead",{content_name:"Estimation immobilière à Tahiti"});
  }
}
window.estimationPreviewEvents=()=>events.map(e=>({...e}));
function updateSticky(){
  const keyboardActive=estimate.contains(document.activeElement)&&/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);
  sticky.hidden=completed||formVisible||keyboardActive;
}
if("IntersectionObserver" in window){
  new IntersectionObserver(([entry])=>{formVisible=entry.isIntersecting;updateSticky();},{rootMargin:"0px 0px -75px 0px",threshold:0}).observe(estimate);
}else{
  const onScroll=()=>{const r=estimate.getBoundingClientRect();formVisible=r.bottom>0&&r.top<window.innerHeight-75;updateSticky();};
  addEventListener("scroll",onScroll,{passive:true});onScroll();
}
document.addEventListener("focusin",updateSticky);document.addEventListener("focusout",()=>setTimeout(updateSticky,0));
function clearError(){
  error.hidden=true;recovery.hidden=true;
  for(const el of form.querySelectorAll('[aria-invalid="true"]')){el.removeAttribute("aria-invalid");el.removeAttribute("aria-describedby");}
}
function bringFormIntoView(){
  if(window.innerWidth<=760)estimate.scrollIntoView({block:"start",behavior:"instant"});
}
function show(index,focus=true){
  step=index;
  steps.forEach((element,i)=>element.hidden=i!==index);
  bars.forEach((bar,i)=>bar.classList.toggle('done',i<=index));
  document.querySelectorAll('.type').forEach(button=>{button.classList.toggle('selected',button.dataset.type===type);button.setAttribute('aria-pressed',String(button.dataset.type===type));});
  counter.textContent=(index+1)+' sur '+steps.length;
  clearError();actions.hidden=index===0;next.textContent=index===2?'Demander mon estimation offerte':'Continuer';
  if(focus){const legend=steps[index].querySelector('legend');legend.tabIndex=-1;legend.focus({preventScroll:true});bringFormIntoView();}
}
function validate(){
  if(step===2){
    const phone=form.elements.phone,value=phone.value.trim();
    phone.setCustomValidity(value&&!EstimationIntake.validPhone(value)?'Indique un numéro de téléphone valide.':'');
    const email=form.elements.email;
    email.setCustomValidity(email.value.trim()&&!/^\S+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())?'Indique une adresse e-mail valide.':'');
    form.elements.name.setCustomValidity(form.elements.name.value.trim()?'':'Indique ton prénom et ton nom.');
  }
  const invalid=[...steps[step].querySelectorAll('input,select')].find(element=>!element.checkValidity());
  if(!invalid)return true;
  error.textContent=invalid.name==='owner'?'Confirme que tu es propriétaire ou autorisé(e) à organiser la vente.':invalid.type==='radio'?'Indique quand tu envisages de vendre.':invalid.name==='consent'?'Confirme que je peux te recontacter.':invalid.name==='phone'?'Indique un numéro de téléphone valide.':invalid.name==='email'?'Indique une adresse e-mail valide.':invalid.name==='name'?'Indique ton prénom et ton nom.':'Choisis la commune de ton bien.';
  error.hidden=false;invalid.setAttribute("aria-invalid","true");invalid.setAttribute("aria-describedby","error");
  measure("estimation_form_error",{code:"validation_"+invalid.name});invalid.focus({preventScroll:true});invalid.scrollIntoView({block:"nearest",behavior:"instant"});return false;
}
document.querySelectorAll('.type').forEach(button=>button.addEventListener('click',()=>{
  type=button.dataset.type;
  if(!started){started=true;measure("estimation_form_start",{step:1});}
  measure("estimation_step_completed",{step:1});show(1);
}));
async function advance(){
  if(step===0||submitting||completed||!validate())return;
  if(step===2&&qaMode){error.textContent="Test interne : aucune demande réelle n’a été envoyée.";error.hidden=false;return;}
  if(step===2&&mode!=="production"){recover("Ce formulaire doit être ouvert depuis mathildekw.com pour transmettre ta demande.");return;}
  if(step===2&&ambiguous&&!retryId){recover(uncertainMessage());return;}
  if(step===1){measure("estimation_step_completed",{step:2});show(2);return;}
  submitting=true;next.disabled=true;next.textContent="Enregistrement…";error.hidden=true;
  const v=data();
  let requestAttempted=false;
  const wasAmbiguous=ambiguous;
  form.setAttribute("aria-busy","true");
  try{
    const base=EstimationIntake.makeRequest(v,type,location.href);
    const fingerprint=JSON.stringify(base);
    if(ambiguous&&submission&&submission.fingerprint!==fingerprint){recover("Pour vérifier ta première demande, réessaie avec les mêmes informations ou contacte-moi directement.");return;}
    if(!submission||submission.fingerprint!==fingerprint)submission={fingerprint,id:retryId||EstimationIntake.newSubmissionId()};
    if(!submission.id){recover("Impossible de sécuriser l’envoi depuis ce navigateur. Contacte-moi directement.");return;}
    retryId=submission.id;
    const request=EstimationIntake.makeRequest(v,type,location.href,submission.id);
    pending(true,retryId);
    requestAttempted=true;
    const result=await EstimationIntake.save(request,{mode,href:location.href,config:window.MK_SITE_CONFIG,fetch:window.fetch.bind(window)});
    pending(false);retryId=null;ambiguous=false;
    measure("estimation_step_completed",{step:3});
    // A confirmed database save with pending CRM sync is not a confirmed CRM lead.
    // When the endpoint confirms a replay, do not count it a second time.
    measure(result.preview?"estimation_preview_completed":result.duplicate?"estimation_request_recovered":result.notification==="sent"?"estimation_request_saved":"estimation_request_pending_sync",{step:3});
    // Preview never claims real submission or books an appointment.
    document.querySelector('#success-title').textContent='Merci, ta demande est enregistrée !';
    const property=(type==='Maison'?'une maison':type==='Appartement'?'un appartement':'un terrain')+' à '+v.commune;
    document.querySelector('#success-summary').textContent=v.timing==='Déjà en vente, sans offre concluante'?'On fera le point sur ta vente : '+property+'.':'Ton projet : vendre '+property+'.';
    document.querySelector('#success-copy').textContent='Je te recontacterai pour convenir d’un rendez-vous d’estimation.';
    if(!result.preview&&result.notification!=="sent")document.querySelector('#success-copy').textContent='Ta demande a bien été enregistrée. Si nécessaire, tu peux aussi me joindre au 88 07 82 47 pour convenir d’un rendez-vous.';
    completed=true;form.reset();form.hidden=true;counter.textContent='Terminé';success.hidden=false;success.focus({preventScroll:true});updateSticky();
    // Restore a stable reading position after the form collapses: the confirmation is visible first.
    requestAnimationFrame(()=>{if(window.innerWidth<=760)estimate.scrollIntoView({block:"start",behavior:"instant"});else success.scrollIntoView({block:"nearest",behavior:"instant"});});
  }catch(e){
    if(!wasAmbiguous&&(!requestAttempted||e.definitelyRejected)){pending(false);retryId=null;recover("L’envoi n’a pas abouti. Tu peux réessayer ou me joindre directement.");}
    else{ambiguous=true;recover(e.conflict?"Cette référence correspond à une autre demande. Contacte-moi pour vérifier ton premier envoi.":uncertainMessage());}
    measure("estimation_form_error",{code:"save_failed"});
  }finally{form.removeAttribute("aria-busy");submitting=false;next.disabled=false;next.textContent='Demander mon estimation offerte';}
}
form.addEventListener('submit',event=>{event.preventDefault();advance();});
// Older cached HTML used a type=button; the submit button also permits keyboard submission.
if(next.type!=="submit")next.addEventListener('click',advance);
document.querySelector('#back').addEventListener('click',()=>{if(!submitting)show(Math.max(0,step-1));});
form.addEventListener('change',clearError);
form.elements.phone.addEventListener('input',()=>form.elements.phone.setCustomValidity(''));
form.elements.name.addEventListener('input',()=>form.elements.name.setCustomValidity(''));
form.elements.email.addEventListener('input',()=>form.elements.email.setCustomValidity(''));
document.querySelectorAll('a[href="#estimation"]').forEach(a=>a.addEventListener("click",()=>{measure("estimation_cta_clicked");}));
measure("estimation_page_view",{step:0});
show(0,false);
if(ambiguous)recover(uncertainMessage());

// Load the third-party player on the visitor's explicit click, never on page load.
const tntvPoster=document.querySelector('#tntv-poster');
if(tntvPoster){
  tntvPoster.addEventListener('click',event=>{
    if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    const frame=document.createElement('iframe');
    frame.title='Reportage TNTV : Immobilier en Polynésie — pourquoi les prix restent-ils sous tension ?';
    frame.src='https://www.youtube-nocookie.com/embed/bJb93pkmkIM?autoplay=1&rel=0';
    frame.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    frame.setAttribute('allowfullscreen','');
    frame.referrerPolicy='strict-origin-when-cross-origin';
    tntvPoster.replaceWith(frame);
    frame.focus();
  });
}

// Open the case linked from the three hero proof figures (including a direct #case- URL).
function revealLinkedCase(){
  if(!location.hash.startsWith('#case-'))return;
  const target=document.getElementById(location.hash.slice(1));
  if(target?.matches('details.case-disclosure')&&!target.open){
    target.open=true;
    requestAnimationFrame(()=>target.scrollIntoView({block:'start',behavior:'instant'}));
  }
}
window.addEventListener('hashchange',revealLinkedCase);
document.querySelectorAll('.hero-proof-grid a').forEach(link=>link.addEventListener('click',()=>{
  const target=document.getElementById(link.hash.slice(1));
  if(target?.matches('details.case-disclosure'))target.open=true;
}));
revealLinkedCase();
