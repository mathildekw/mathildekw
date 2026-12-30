import { test, expect } from "@playwright/test";
test("join hub and referral funnel are responsive", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("mk_analytics_consent", "denied"));
  await page.route("**/buyer-funnel/public/events", (route) => route.fulfill({ status: 201, contentType: "application/json", body: '{"recorded":true}' }));
  await page.route("**/buyer-funnel/public/join", async (route) => {
    const payload = route.request().postDataJSON();
    expect(payload.lead_type).toBe("seller_referral");
    expect(payload.third_party_consent).toBe(true);
    expect(payload.privacy_consent).toBe(true);
    await route.fulfill({ status: 201, contentType: "application/json", body: '{"lead_id":"synthetic-test","possible_duplicate":false}' });
  });
  await page.goto("/nous-rejoindre/");
  await expect(page.locator("h1")).toContainText("l'immobilier devenait aussi ton aventure");
  await page.getByRole("button", { name: "Je suis étudiant(e)" }).click();
  await expect(page.locator("[data-path-result-link]")).toHaveAttribute("href", "/nous-rejoindre/stage/");
  const menuButton = page.getByRole("button", { name: "Ouvrir le menu" });
  if (await menuButton.isVisible()) await menuButton.click();
  await expect(page.getByRole("link", { name: "Nous rejoindre" })).toBeVisible();
  await page.goto("/nous-rejoindre/apporteur-affaires/");
  await expect(page.locator("h1")).toContainText("Ton réseau peut te rapporter");
  await expect(page.locator("[data-gain-output]")).toHaveText(/337[\s\u202f]500 F CFP/);
  await page.locator("[data-referral-calculator]").evaluate((node) => { node.value = "4000000"; node.dispatchEvent(new Event("input", { bubbles: true })); });
  await expect(page.locator("[data-gain-output]")).toHaveText(/450[\s\u202f]000 F CFP/);
  await page.getByRole("link", { name: "Faire une recommandation" }).click();
  await expect(page.locator("#formulaire")).toBeInViewport();
  await page.locator('[name="property_type"][value="Maison"]').check();
  await page.getByRole("button", { name: "Continuer" }).click();
  await page.locator("#island").selectOption("Tahiti");
  await page.locator("#city").fill("Punaauia");
  await page.getByRole("button", { name: "Continuer" }).click();
  await expect(page.locator('[name="seller_project_stage"]')).toHaveCount(6);
  await page.locator('[name="seller_project_stage"][value="considering"]').check();
  await page.getByRole("button", { name: "Continuer" }).click();
  await page.locator("#owner_first_name").fill("Propriétaire fictif");
  await page.locator("#owner_phone").fill("+689 87 00 00 00");
  await page.getByRole("button", { name: "Continuer" }).click();
  await page.locator("#notes").fill("Données entièrement synthétiques pour le test.");
  await page.getByRole("button", { name: "Continuer" }).click();
  await page.locator("#referrer_first_name").fill("Apporteur");
  await page.locator("#referrer_last_name").fill("Test");
  await page.locator("#referrer_phone").fill("+689 88 00 00 00");
  await page.locator('[name="third_party_consent"]').check();
  await page.locator('[name="privacy_consent"]').check();
  await page.getByRole("button", { name: "Envoyer la recommandation" }).click();
  await expect(page.getByRole("heading", { name: "Merci pour la mise en relation" })).toBeVisible();
  await expect(page.locator("[data-whatsapp]")).toHaveAttribute("href", /wa\.me/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)).toBe(false);
});

for (const scenario of [
  { name: "optional source left blank", source: "", analytics: "denied", attribution: false },
  { name: "declared source without analytics", source: "Mon école / établissement", analytics: "denied", attribution: true },
  { name: "source with explicit analytics linkage", source: "Google / moteur de recherche", analytics: "granted", attribution: true },
  { name: "analytics allowed but linkage declined", source: "Facebook", analytics: "granted", attribution: false },
]) test(`internship landing and application funnel work end to end: ${scenario.name}`, async ({ page }) => {
  const analyticsSession = "11111111-2222-4333-8444-555555555555";
  await page.addInitScript(({ analytics, analyticsSession }) => {
    localStorage.setItem("mk_analytics_consent", analytics);
    sessionStorage.setItem("pk_funnel_session", analyticsSession);
  }, { analytics: scenario.analytics, analyticsSession });
  await page.route("**/public/events", (route) => route.fulfill({ status: 201, contentType: "application/json", body: '{"recorded":true}' }));
  await page.route("**/buyer-funnel/public/events", (route) => route.fulfill({ status: 201, contentType: "application/json", body: '{"recorded":true}' }));
  await page.route("**/buyer-funnel/public/join", async (route) => {
    const payload = route.request().postDataJSON();
    expect(payload.lead_type).toBe("internship_candidate");
    expect(payload.motivation).toContain("Niveau : Bac +3");
    expect(payload.motivation).toContain("ordinateur : yes");
    expect(payload.motivation).toContain("Je souhaite découvrir une activité immobilière réelle.");
    if (scenario.source) expect(payload.motivation).toContain("Site découvert via : " + scenario.source);
    else expect(payload.motivation).not.toContain("Site découvert via :");
    if (scenario.analytics === "granted" && scenario.attribution) {
      expect(payload.session_id).toBe(analyticsSession);
      expect(payload.motivation).toContain("Attribution de la visite autorisée");
    } else {
      expect(payload.session_id).not.toBe(analyticsSession);
      expect(payload.motivation).not.toContain("Attribution de la visite autorisée");
    }
    expect(payload).not.toHaveProperty("discovery_source");
    expect(payload).not.toHaveProperty("attribution_consent");
    await route.fulfill({ status: 201, contentType: "application/json", body: '{"lead_id":"synthetic-internship"}' });
  });
  await page.goto("/nous-rejoindre/stage/");
  await expect(page.locator("h1")).toContainText("autrement qu'en cours");
  await expect(page.locator("[data-internship-requirements] li")).toHaveCount(4);
  await page.getByRole("link", { name: "Candidater pour un stage" }).first().click();
  await page.locator("#first_name").fill("Étudiante");
  await page.locator("#last_name").fill("Fictive");
  await page.locator("#phone").fill("+689 87 00 00 00");
  await page.locator("#email").fill("stage@example.test");
  await page.locator("#school").fill("Établissement fictif");
  await page.locator("#education").fill("Commerce");
  await page.locator("#education_level").fill("Bac +3");
  await page.getByRole("button", { name: "Continuer" }).click();
  await page.locator("#start_date").fill("2027-01-04");
  await page.locator("#end_date").fill("2027-02-26");
  await page.locator("#duration").fill("8");
  await page.getByRole("button", { name: "Continuer" }).click();
  await page.locator('[name="preferred_missions"][value="Prospection commerciale"]').check();
  await page.locator("#has_laptop").selectOption("yes");
  await page.locator("#phone_comfort").selectOption("learning");
  await page.locator("#mobility").selectOption("discuss");
  await page.locator("#motivation").fill("Je souhaite découvrir une activité immobilière réelle.");
  await expect(page.locator("#discovery_source")).toBeVisible();
  if (scenario.source) await page.locator("#discovery_source").selectOption(scenario.source);
  if (scenario.attribution) await page.locator('[name="attribution_consent"]').check();
  await page.locator('[name="privacy_consent"]').check();
  await page.getByRole("button", { name: "Envoyer ma candidature" }).click();
  await expect(page.getByRole("heading", { name: "Merci !" })).toBeVisible();
  await expect(page.locator("[data-whatsapp]")).toHaveAttribute("href", /stage%20immobilier/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)).toBe(false);
});
