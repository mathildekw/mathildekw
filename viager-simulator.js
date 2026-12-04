(() => {
  const form = document.querySelector("#viager-form");
  if (!form) return;

  const results = document.querySelector("[data-viager-results]");
  const error = form.querySelector("[data-viager-error]");
  const fields = form.elements;
  const format = new Intl.NumberFormat("fr-PF", { maximumFractionDigits: 0, useGrouping: "always" });
  const money = value => `${format.format(Math.round(value))} F CFP`;
  const moneyFields = [fields.price, fields.bouquet];
  const digits = value => value.replace(/\s/g, "");
  const readAmount = field => Number(digits(field.value));
  const isTerm = () => fields.feeMode.value === "term";

  function syncSlider() {
    const price = readAmount(fields.price);
    if (Number.isFinite(price)) fields.priceSlider.value = price;
    fields.priceSlider.setAttribute("aria-valuetext", money(fields.priceSlider.valueAsNumber));
  }

  for (const field of moneyFields) {
    field.addEventListener("input", () => {
      const raw = digits(field.value);
      const valid = /^\d{1,12}$/.test(raw);
      field.setCustomValidity(!field.value || valid ? "" : "Saisis un montant entier en francs CFP.");
      const remaining = digits(field.value.slice(field.selectionStart)).length;
      if (valid) {
        field.value = format.format(Number(raw));
        let position = field.value.length;
        let count = remaining;
        while (position > 0 && count > 0) {
          position--;
          if (/\d/.test(field.value[position])) count--;
        }
        field.setSelectionRange(position, position);
      }
      if (field === fields.price && valid) syncSlider();
    });
  }

  fields.priceSlider.addEventListener("input", () => {
    fields.price.value = format.format(fields.priceSlider.valueAsNumber);
    fields.price.setCustomValidity("");
    syncSlider();
  });

  function calculate() {
    const price = readAmount(fields.price);
    const termSale = isTerm();
    const rate = termSale ? 0.0678 : 0.08136;
    const fees = Math.round(price * rate / (1 + rate));
    const net = price - fees;
    const occupied = fields.mode.value === "occupied";
    const occupation = occupied ? Math.round(net * 0.35) : 0;
    const bouquet = readAmount(fields.bouquet);
    const months = (termSale ? fields.years.valueAsNumber : 12) * 12;
    const occupiedValue = net - occupation;
    const balance = occupiedValue - bouquet;

    error.hidden = true;
    results.replaceChildren();
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    let message = "";
    if (net <= 0) message = "Les honoraires doivent être inférieurs à la valeur du bien.";
    else if (occupiedValue <= 0) message = "Le droit d’occupation doit être inférieur à la valeur hors honoraires.";
    else if (balance <= 0) message = `Avec ces hypothèses, ${money(occupiedValue)} sont disponibles après les frais et l’occupation éventuelle. Saisis un bouquet inférieur à ce total pour garder une mensualité.`;
    if (message) {
      error.textContent = message;
      error.hidden = false;
      return;
    }

    const heading = document.createElement("p");
    heading.className = "viager-monthly";
    heading.textContent = `${money(balance / months)} / mois`;
    const description = document.createElement("p");
    const upfront = bouquet > 0
      ? `Tu recevrais ${money(bouquet)} à la signature`
      : "Tu commencerais sans versement à la signature";
    const years = fields.years.valueAsNumber;
    description.textContent = termSale
      ? `${upfront}, puis la mensualité ci-dessus pendant ${years} ${years === 1 ? "an" : "ans"}, selon ce scénario.`
      : `${upfront}, puis la rente ci-dessus chaque mois, à vie, selon les conditions signées chez le notaire. Le montant affiché est indicatif.`;
    const list = document.createElement("dl");
    const items = [
      ["Honoraires d’agence TTC inclus", fees],
      ...(occupied ? [["Part liée au droit de rester", occupation]] : []),
      ["Bouquet à la signature", bouquet],
      [termSale ? "Somme répartie sur la durée choisie" : "Montant utilisé pour calculer la rente", balance],
    ];
    for (const [label, value] of items) {
      const term = document.createElement("dt");
      const amount = document.createElement("dd");
      term.textContent = label;
      amount.textContent = money(value);
      list.append(term, amount);
    }
    const comparison = document.createElement("p");
    if (balance <= occupiedValue * 0.1) {
      const explanation = document.createElement("p");
      explanation.textContent = "Ton bouquet utilise presque toute la valeur disponible. Essaie un bouquet plus bas pour comparer.";
      results.append(heading, description, list, explanation);
      return;
    }
    comparison.textContent = balance > 1000000
      ? `Avec 1 million F CFP de plus à la signature, tu recevrais ${money((balance - 1000000) / months)} par mois.`
      : "Un versement plus élevé à la signature réduit la mensualité.";
    results.append(heading, description, list, comparison);
  }

  function syncOptions() {
    form.querySelector("[data-occupation]").hidden = fields.mode.value === "free";
    form.querySelector("[data-term]").hidden = !isTerm();
    fields.years.disabled = !isTerm();
  }

  form.addEventListener("input", () => {
    syncOptions();
    error.hidden = true;
    results.textContent = "Paramètres modifiés. Relance le calcul pour actualiser ton scénario.";
  });
  form.addEventListener("submit", event => {
    event.preventDefault();
    calculate();
    if (results.firstElementChild) {
      document.querySelector("[data-viager-result-heading]").focus();
    }
  });
  syncSlider();
  syncOptions();
  form.querySelector("button[type=submit]").disabled = false;
  calculate();
})();
