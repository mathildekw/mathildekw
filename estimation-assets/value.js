(() => {
  const $ = id => document.getElementById(id);
  const price = $('sale-price'), loan = $('remaining-loan'), winwin = $('winwin');
  const format = amount => Math.round(amount).toLocaleString('fr-FR') + ' F';
  const group = amount => amount.toLocaleString('fr-FR');
  const parse = val => {
    const normalized = val.replace(/[\s\u00a0\u202f]/g, '');
    return /^\d+$/.test(normalized) ? Number(normalized) : NaN;
  };
  function rateFor(v) {
    if (v <= 10000000) return {fee:700000,label:'forfait'};
    const rate = v <= 20000000 ? 8 : v <= 30000000 ? 7 : v <= 50000000 ? 6 : v <= 200000000 ? 5 : 4;
    return {fee:v*rate/100,label:rate+' %'};
  }
  const presets = [...document.querySelectorAll('[data-price]')];
  function recalc() {
    const v = parse(price.value), l = loan.value.trim() === '' ? 0 : parse(loan.value);
    const validPrice = Number.isSafeInteger(v) && v > 0 && v <= 10000000000;
    const validLoan = Number.isSafeInteger(l) && l >= 0 && l <= 10000000000;
    const bar = validPrice ? rateFor(v) : null;
    const fullTTC = bar ? Math.round(bar.fee*1.13) : 0;
    const ht = bar ? Math.round(bar.fee * (winwin.checked ? .5 : 1)) : 0;
    const vat = Math.round(ht*.13);
    const ttc = ht + vat;
    const error = !validPrice ? 'Saisis un prix de vente positif (maximum 10 milliards F CFP).' : !validLoan ? 'Saisis le montant restant à rembourser, en francs CFP, ou laisse ce champ vide.' : ttc >= v ? 'Ce prix est inférieur ou égal aux honoraires calculés.' : '';
    price.setAttribute('aria-invalid', String(!validPrice || (!!bar && ttc >= v)));
    loan.setAttribute('aria-invalid', String(!validLoan));
    $('calc-error').textContent = error;
    $('calc-error').hidden = !error;
    presets.forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.price)===v)));
    if(error) {
      ['net-seller','price-result','fee-ht','fee-vat','fee-ttc'].forEach(id=>$(id).textContent='—');
      $('fee-rate').textContent='';
      $('loan-result').hidden=true;
      $('winwin-saving').hidden=true;
      return;
    }
    const net = v-ttc;
    $('net-seller').textContent=format(net);
    $('price-result').textContent=format(v);
    $('fee-rate').textContent='('+bar.label+(winwin.checked?' · Win/Win':'')+')';
    $('fee-ht').textContent=format(ht);
    $('fee-vat').textContent=format(vat);
    $('fee-ttc').textContent=format(ttc);
    $('winwin-saving').textContent='Économie indicative avec Win/Win : '+format(fullTTC-ttc);
    $('winwin-saving').hidden=!winwin.checked;
    $('loan-result').hidden=l===0;
    $('after-loan').textContent=net>=l?format(net-l):'Reste à couvrir : '+format(l-net);
  }
  [price,loan].forEach(el => {
    el.addEventListener('input',recalc);
    el.addEventListener('blur',()=>{const v=parse(el.value);if(Number.isSafeInteger(v))el.value=group(v);recalc();});
  });
  winwin.addEventListener('change',recalc);
  presets.forEach(b=>b.addEventListener('click',()=>{price.value=group(Number(b.dataset.price));recalc();}));
  recalc();
  const checkboxes=[...document.querySelectorAll('#seller-checklist input')];
  checkboxes.forEach(el=>el.addEventListener('change',()=>{
    const n=checkboxes.filter(c=>c.checked).length;
    $('check-progress').value=n;
    $('check-progress-text').textContent=n+' / '+checkboxes.length+' préparés';
  }));
  const quiz=['quiz-timing','quiz-price','quiz-next'].map($);
  function quizResult(){
    const [timing,priced,next]=quiz.map(el=>el.value);
    $('readiness-result').hidden=!(timing&&priced&&next);
    if(!(timing&&priced&&next)) return;
    $('quiz-title').textContent=timing==='soon'?'C’est le moment de préparer ta mise en vente.':'Tu peux prendre de l’avance sur ton projet.';
    $('quiz-copy').textContent=(priced==='yes'?'On vérifie ensemble si ton prix est cohérent avec le marché. ':'On commence par définir un prix de commercialisation argumenté. ')+(next==='yes'?'On adaptera le calendrier à ton prochain projet.':'On prendra le temps de clarifier ton calendrier et la suite.');
  }
  quiz.forEach(el=>el.addEventListener('change',quizResult));
})();
