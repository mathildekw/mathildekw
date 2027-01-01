(() => {
  "use strict";
  // Nothing loads unless a visitor opts in on the genuine domain.
  if(location.origin!=="https://mathildekw.com" || location.pathname!=="/estimation-immobiliere-tahiti.html")return;
  const panel=document.querySelector("#tracking-preferences"), analytics=document.querySelector("#allow-analytics"), marketing=document.querySelector("#allow-marketing");
  const key="mk_estimation_tracking_v1";
  const measurementId="G-SJHRFHZHER", clarityId="whwpwxoeln";
  const query=new URLSearchParams(location.search);
  const qa=query.get("measurement_debug")==="1"&&query.get("utm_campaign")==="estimation_tracking_qa"&&query.get("utm_source")==="internal"&&query.get("utm_medium")==="test";
  const sections=[
    ["#estimation","formulaire"],["#sticky-estimation","cta_fixe"],[".hero-proof","preuves_intro"],
    [".hero","introduction"],[".success-band","mandat_success"],[".cases-section","reussites"],
    [".team-band","equipe"],[".reviews-band","avis"],[".tntv-band","reportage_tntv"],
    [".method-section","methode"],[".seller-tools-section","outils"],[".faq-section","faq"],
    [".closing-band","conclusion"],[".header","entete"],[".footer","pied_de_page"]
  ];
  const namedControls=[
    ["#back","form_retour"],["#tntv-poster","tntv_lire"],[".review-link","avis_google"],
    [".success-terms > summary","success_conditions"],[".team-services > summary","equipe_services"],
    [".extra-reviews > summary","avis_supplementaires"],["#calculator-title > summary","outil_simulateur"],
    [".fee-details > summary","outil_bareme"],["#market-title > summary","outil_marche"],
    ["#prep-title > summary","outil_preparation"],[".mistake-guide > summary","outil_erreurs"],
    [".faq-disclosure > summary","faq_ouvrir"],["#sale-price","simulateur_prix"],
    ["#remaining-loan","simulateur_credit"],["#winwin","simulateur_winwin"],
    ["#quiz-timing","quiz_delai"],["#quiz-price","quiz_prix"],["#quiz-next","quiz_projet"],
    ["#seller-checklist input","checklist_case"],["[data-price]","simulateur_exemple"]
  ];
  const cases={"case-appartement":"lafayette","case-parcelles":"pirae","case-activites":"punaruu"};
  const fields=new Set(["commune","timing","owner","name","phone","email","consent"]);
  const faqNames=["non_vente","autre_agence","acheteur_soi_meme","duree","vente_plus_tard","valeur","notaire"];
  function currentStep(){
    const step=document.querySelector("#lead [data-step]:not([hidden])")?.dataset.step;
    return ["0","1","2"].includes(step)?String(Number(step)+1):undefined;
  }
  function sectionFor(el){
    return sections.find(([selector])=>el.closest(selector))?.[1]||"autre";
  }
  function emit(name, params={}){
    if(!state.analytics||typeof window.gtag!=="function")return;
    window.gtag("event",name,{...params,send_to:measurementId,...(qa?{debug_mode:true}:{})});
  }
  function describeClick(target){
    if(target.closest("#tracking-preferences,#tracking-settings"))return null;
    const page_section=sectionFor(target);
    const el=target.closest("a,button,summary,input,select,textarea,[role=button],label");
    const step=page_section==="formulaire"?currentStep():undefined;
    const base={page_section,...(step?{form_step:step}:{})};
    if(!el)return {...base,click_target:"surface",click_kind:"surface"};
    // A label activates its associated control; count the resulting control click only.
    if(el.matches("label")&&(el.control||el.querySelector("input,select,textarea")))return null;
    let click_target;
    if(el.matches(".type")){
      click_target=({Maison:"type_maison",Appartement:"type_appartement",Terrain:"type_terrain"})[el.dataset.type];
    }else if(el.id==="next")click_target=step==="3"?"form_envoyer":"form_continuer";
    else if(el.matches("summary")){
      const details=el.parentElement;
      if(cases[details.id])click_target="cas_"+cases[details.id];
      else if(details.matches('details[name="estimation-faq"]')){
        const index=[...document.querySelectorAll('details[name="estimation-faq"]')].indexOf(details);
        click_target="faq_"+(faqNames[index]||"autre");
      }else if(details.matches(".prep-disclosure")){
        click_target=details.querySelector("#seller-checklist")?"outil_checklist":"outil_quiz";
      }
    }
    if(!click_target)click_target=namedControls.find(([selector])=>el.matches(selector))?.[1];
    if(!click_target&&el.matches("input,select,textarea")&&fields.has(el.name))click_target="champ_"+el.name;
    if(!click_target&&el.matches("a")){
      const href=el.getAttribute("href")||"";
      if(href==="#estimation")click_target="cta_estimation";
      else if(href.startsWith("#case-"))click_target="preuve_"+(cases[href.slice(1)]||"autre");
      else if(href.startsWith("tel:"))click_target="contact_telephone";
      else if(href.startsWith("https://wa.me/"))click_target="contact_whatsapp";
      else if(href.includes("youtube.com/"))click_target="tntv_youtube";
      else if(href.includes("politique-confidentialite.html"))click_target="confidentialite";
      else if(href.includes("/contact.html"))click_target="contact_site";
      else if(href==="/")click_target="accueil_site";
      else click_target="lien_autre";
    }
    return {...base,click_target:click_target||"controle_autre",
      click_kind:el.matches("a")?"lien":el.matches("summary")?"accordeon":el.matches("input,select,textarea")?"champ":"bouton"};
  }
  document.addEventListener("click",event=>{
    if(!state.analytics)return;
    const target=event.target instanceof Element?event.target:null;
    if(!target)return;
    const data=describeClick(target);
    if(data)emit("estimation_click",data);
  },true);
  const depths=[25,50,75,90,100], reached=new Set(), seen=new Set();
  let scheduled=false,observer=null;
  function trackScroll(){
    scheduled=false;if(!state.analytics)return;
    const h=document.documentElement.scrollHeight;
    const depth=h>0?Math.min(100,Math.round((window.scrollY+window.innerHeight)/h*100)):0;
    for(const n of depths)if(depth>=n&&!reached.has(n)){reached.add(n);emit("estimation_scroll_"+n);}
  }
  window.addEventListener("scroll",()=>{if(state.analytics&&!scheduled){scheduled=true;requestAnimationFrame(trackScroll);}},{passive:true});
  function startBehaviorTracking(){
    trackScroll();
    if("IntersectionObserver" in window){
      observer=new IntersectionObserver(entries=>{
        if(!state.analytics)return;
        for(const entry of entries)if(entry.isIntersecting){
          const page_section=sectionFor(entry.target);
          if(!seen.has(page_section)){seen.add(page_section);emit("estimation_section_view",{page_section});}
          observer.unobserve(entry.target);
        }
      },{rootMargin:"-10% 0px -10% 0px",threshold:0});
      for(const [selector] of sections)if(selector!=="#sticky-estimation")document.querySelectorAll(selector).forEach(el=>observer.observe(el));
    }
  }
  let previous=null;
  try {const value=JSON.parse(localStorage.getItem(key)||"null");if(value&&typeof value.analytics==="boolean"&&typeof value.marketing==="boolean"&&Date.now()-value.at<15552000000)previous=value;}catch{}
  const state=window.estimationTrackingConsent={analytics:false,marketing:false};
  const append=src=>{const s=document.createElement("script");s.async=true;s.src=src;document.head.appendChild(s);};
  function safeLocation(){
    const u=new URL(location.pathname,location.origin);
    for(const k of ["utm_source","utm_medium","utm_campaign","utm_content","utm_term"]){const v=query.get(k);if(v&&/^[a-zA-Z0-9_.-]{1,100}$/.test(v))u.searchParams.set(k,v);}
    return u.href;
  }
  function enable(prefs){
    if(prefs.analytics&&!state.analytics){
      state.analytics=true;
      window.dataLayer=window.dataLayer||[];
      window.gtag=window.gtag||function(){window.dataLayer.push(arguments);};
      window.gtag("js",new Date());
      window.gtag("consent","default",{analytics_storage:"granted",ad_storage:"denied",ad_user_data:"denied",ad_personalization:"denied"});
      let referrer="";
      try{if(document.referrer)referrer=new URL(document.referrer).origin+"/";}catch{}
      window.gtag("config",measurementId,{page_location:safeLocation(),page_referrer:referrer,page_title:document.title,allow_google_signals:false,allow_ad_personalization_signals:false,...(qa?{debug_mode:true}:{})});
      append("https://www.googletagmanager.com/gtag/js?id="+measurementId);
      window.clarity=window.clarity||function(){(window.clarity.q=window.clarity.q||[]).push(arguments);};
      window.clarity("consentv2",{ad_Storage:"denied",analytics_Storage:"granted"});
      window.clarity("set","landing_page","estimation_tahiti");
      if(qa)window.clarity("set","traffic_type","qa");
      append("https://www.clarity.ms/tag/"+clarityId);
      startBehaviorTracking();
    }
    if(prefs.marketing&&!state.marketing&&!qa){
      state.marketing=true;
      if(!window.fbq){
        const n=window.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments);};
        window._fbq=n;n.push=n;n.loaded=true;n.version="2.0";n.queue=[];
        append("https://connect.facebook.net/en_US/fbevents.js");
        n("init","1635998494357484");n("track","PageView");
      }
    }
  }
  // Form events use the same verified destination, with only fixed non-personal values.
  document.addEventListener("estimation:analytics",event=>{
    const item=event.detail;
    if(!state.analytics||!item||!/^estimation_(form_start|form_error|step_completed|request_saved|request_recovered|request_pending_sync|cta_clicked)$/.test(item.event))return;
    const params={page_section:"formulaire",...(item.step>=1&&item.step<=3?{form_step:String(item.step)}:{}),
      ...(/^(save_failed|validation_(commune|timing|owner|name|phone|email|consent))$/.test(item.code||"")?{error_code:item.code}:{})};
    emit(item.event,params);
    if(typeof window.clarity==="function")window.clarity("event",item.event);
  });
  function save(allowAnalytics,allowMarketing){
    const prefs={analytics:allowAnalytics,marketing:allowMarketing,at:Date.now()};
    let saved=false;
    try{localStorage.setItem(key,JSON.stringify(prefs));saved=true;}catch{}
    const revoked=(state.analytics&&!prefs.analytics)||(state.marketing&&!prefs.marketing);
    if(revoked){
      if(state.analytics&&!prefs.analytics){
        if(typeof window.clarity==="function")window.clarity("consentv2",{ad_Storage:"denied",analytics_Storage:"denied"});
        if(typeof window.gtag==="function")window.gtag("consent","update",{analytics_storage:"denied"});
      }
      state.analytics=false;state.marketing=false;
      // Reload with the updated opt-in preference; blocked storage defaults to neither.
      location.reload();return;
    }
    previous=prefs;enable(prefs);panel.hidden=true;
  }
  if(previous){analytics.checked=previous.analytics;marketing.checked=previous.marketing;enable(previous);}
  else panel.hidden=false;
  document.querySelector("#tracking-reject").addEventListener("click",()=>save(false,false));
  document.querySelector("#tracking-accept").addEventListener("click",()=>save(true,true));
  document.querySelector("#tracking-save").addEventListener("click",()=>save(analytics.checked,marketing.checked));
  document.querySelector("#tracking-settings").addEventListener("click",()=>{
    analytics.checked=!!previous?.analytics;marketing.checked=!!previous?.marketing;panel.hidden=false;panel.scrollIntoView({block:"center",behavior:"instant"});analytics.focus({preventScroll:true});
  });
})();
