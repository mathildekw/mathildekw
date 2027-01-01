/* Verified integration contract with mathildekw.com's existing form-intake.
   Preview mode cannot transmit contacts or advertising events. */
(function(root){
  "use strict";
  const PATH="/estimation-immobiliere-tahiti.html";
  const ORIGIN="https://mathildekw.com";
  const UTM_KEYS=["utm_source","utm_medium","utm_campaign","utm_content","utm_term"];
  function sourceUrl(value){
    const url=new URL(value);
    const clean=new URL(url.pathname,url.origin);
    for(const key of UTM_KEYS){
      const item=url.searchParams.get(key);
      if(item && /^[a-zA-Z0-9_.-]{1,100}$/.test(item))clean.searchParams.set(key,item);
    }
    return clean.href;
  }
  // Format check only: ownership/reachability must be verified at first contact.
  function validPhone(value){
    const text=String(value||"").trim();
    if(!/^\+?[\d\s().-]+$/.test(text))return false;
    const digits=text.replace(/\D/g,"");
    return digits.length>=8 && digits.length<=15 && !/^(\d)\1+$/.test(digits)
      && !/^(?:689)?0+$/.test(digits);
  }
  function newSubmissionId(){
    // Idempotency token for the proposed server contract. The real endpoint must enforce it.
    if(typeof crypto==="undefined")return null;
    if(typeof crypto.randomUUID==="function")return crypto.randomUUID();
    if(typeof crypto.getRandomValues!=="function")return null;
    const bytes=crypto.getRandomValues(new Uint8Array(16));
    bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;
    const hex=Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
    return hex.slice(0,8)+"-"+hex.slice(8,12)+"-"+hex.slice(12,16)+"-"+hex.slice(16,20)+"-"+hex.slice(20);
  }
  function makeRequest(value, type, href, submissionId){
    if(!["Maison","Appartement","Terrain"].includes(type))throw new Error("Choisis ton type de bien.");
    const timing=String(value.timing||"");
    const allowed=["Dans les 3 prochains mois","Dans les 3 à 6 mois","Dans les 6 à 12 mois","Projet de vente plus tard","Déjà en vente, sans offre concluante"];
    if(!allowed.includes(timing)||value.owner!=="yes"||!value.consent)throw new Error("Confirme ton projet de vente et ton autorisation de contact.");
    const name=String(value.name||"").trim(), phone=String(value.phone||"").trim(), email=String(value.email||"").trim(), commune=String(value.commune||"").trim();
    if(!name||!commune||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email)||!validPhone(phone))throw new Error("Vérifie tes coordonnées.");
    return {kind:"estimation_request",source:sourceUrl(href),payload:{
      nom:name,telephone:phone,email,commune,type,
      objectif:(timing===allowed[0]||timing===allowed[4])?"Vendre maintenant":"Vendre dans quelques mois",
      delai:timing,proprietaire:"Propriétaire ou personne autorisée",privacy_consent:"true",
      message:"Projet de vente confirmé. Échéance / situation : "+timing+".",
      ...(submissionId?{submission_id:submissionId}:{})
    }};
  }
  async function save(request, options={}){
    if(options.mode!=="production")return {preview:true};
    const current=new URL(options.href);
    if(current.origin!==ORIGIN||current.pathname!==PATH)throw new Error("Envoi indisponible depuis la maquette privée.");
    if(!options.config?.leads?.webhookUrl||!options.config?.foncier?.anonKey){const error=new Error("Service indisponible.");error.definitelyRejected=true;throw error;}
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),options.timeoutMs||15000);
    try{
      const response=await options.fetch(options.config.leads.webhookUrl,{
        method:"POST",headers:{"Content-Type":"application/json",apikey:options.config.foncier.anonKey,Authorization:"Bearer "+options.config.foncier.anonKey},
        body:JSON.stringify(request),signal:controller.signal
      });
      const result=await response.json().catch(()=>({}));
      if(!response.ok||result.saved!==true||!result.reference){
        const error=new Error("Enregistrement non confirmé.");
        error.definitelyRejected=[400,401,403,405,413,429].includes(response.status);
        error.conflict=response.status===409;
        throw error;
      }
      return {saved:true,notification:result.notification,reference:result.reference,...((result.deduplicated===true||result.duplicate===true)?{duplicate:true}:{})};
    }finally{clearTimeout(timer);}
  }
  const api={makeRequest,sourceUrl,save,validPhone,newSubmissionId};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else root.EstimationIntake=api;
})(typeof window!=="undefined"?window:globalThis);
