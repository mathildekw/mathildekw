(() => {
  "use strict";
  // Nothing loads unless a visitor opts in on the genuine domain.
  if(location.origin!=="https://mathildekw.com" || location.pathname!=="/estimation-immobiliere-tahiti.html")return;
  const panel=document.querySelector("#tracking-preferences"), analytics=document.querySelector("#allow-analytics"), marketing=document.querySelector("#allow-marketing");
  const key="mk_estimation_tracking_v1";
  let previous=null;
  try {const value=JSON.parse(localStorage.getItem(key)||"null");if(value&&typeof value.analytics==="boolean"&&typeof value.marketing==="boolean"&&Date.now()-value.at<15552000000)previous=value;}catch{}
  const state=window.estimationTrackingConsent={analytics:false,marketing:false};
  const append=src=>{const s=document.createElement("script");s.async=true;s.src=src;document.head.appendChild(s);};
  function safeLocation(){
    const u=new URL(location.pathname,location.origin);
    const query=new URLSearchParams(location.search);
    for(const k of ["utm_source","utm_medium","utm_campaign","utm_content","utm_term"]){const v=query.get(k);if(v&&/^[a-zA-Z0-9_.-]{1,100}$/.test(v))u.searchParams.set(k,v);}
    return u.href;
  }
  function enable(prefs){
    if(prefs.analytics&&!state.analytics){
      state.analytics=true;
      window.dataLayer=window.dataLayer||[];
      window.gtag=window.gtag||function(){window.dataLayer.push(arguments);};
      window.gtag("js",new Date());
      window.gtag("config","G-C7YJNCBMD9",{page_location:safeLocation(),page_title:document.title,allow_google_signals:false,allow_ad_personalization_signals:false});
      append("https://www.googletagmanager.com/gtag/js?id=G-C7YJNCBMD9");
      window.clarity=window.clarity||function(){(window.clarity.q=window.clarity.q||[]).push(arguments);};
      append("https://www.clarity.ms/tag/whwpwxoeln");
    }
    if(prefs.marketing&&!state.marketing){
      state.marketing=true;
      if(!window.fbq){
        const n=window.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments);};
        window._fbq=n;n.push=n;n.loaded=true;n.version="2.0";n.queue=[];
        append("https://connect.facebook.net/en_US/fbevents.js");
        n("init","1635998494357484");n("track","PageView");
      }
    }
  }
  function save(allowAnalytics,allowMarketing){
    const prefs={analytics:allowAnalytics,marketing:allowMarketing,at:Date.now()};
    let saved=false;
    try{localStorage.setItem(key,JSON.stringify(prefs));saved=true;}catch{}
    const revoked=(state.analytics&&!prefs.analytics)||(state.marketing&&!prefs.marketing);
    if(revoked){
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
