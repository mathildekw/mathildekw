(function () {
  "use strict";

  var AVAILABLE = "AVAILABLE";
  var UNDER_OFFER = "UNDER_OFFER";
  var UNAVAILABLE = "UNAVAILABLE";

  // Ajouter, retirer ou masquer un mandat se fait uniquement dans ce tableau.
  // Les mandats SOLD ou UNAVAILABLE restent archivés ici, sans carte publique.
  var featuredProperties = [
    {
      id: "duplex_pearl",
      name: "Le Duplex Pearl Resort",
      location: "Arue · Tahiti",
      tagline: "Un duplex au cœur d’un resort à Tahiti",
      image: "/images/liens/duplex-pearl-resort.jpg",
      imagePosition: "50% 68%",
      width: 700,
      height: 525,
      url: "https://le-duplex-pearl-resort.tuduri-mathilde.chatgpt.site/",
      cta: "Découvrir le duplex",
      event: "click_duplex_pearl",
      status: AVAILABLE
    },
    {
      id: "wabi_sabi",
      name: "Villa Wabi Sabi",
      location: "Punaauia · Tahiti",
      tagline: "Villa avec piscine et vue sur Moorea",
      image: "/images/liens/villa-wabi-sabi.webp",
      width: 1200,
      height: 900,
      url: "https://villa-wabi-sabi-tahiti.tuduri-mathilde.chatgpt.site/",
      cta: "Découvrir la villa",
      event: "click_wabi_sabi",
      status: UNAVAILABLE
    }
  ];

  function track(name, metadata) {
    if (typeof window.gtag === "function") {
      window.gtag("event", name, Object.assign({ page_path: window.location.pathname }, metadata || {}));
    }
  }

  function renderProperty(property) {
    var link = document.createElement("a");
    link.className = "bio-property-card";
    link.href = property.url;
    link.target = "_blank";
    link.rel = "noopener";
    link.dataset.track = property.event;
    link.setAttribute("aria-label", property.cta + " — " + property.location);

    var image = document.createElement("img");
    image.src = property.image;
    image.width = property.width;
    image.height = property.height;
    image.alt = property.name + " à " + property.location;
    image.style.objectPosition = property.imagePosition || "50% 50%";
    image.decoding = "async";
    // Les deux cartes sont le contenu principal et restent proches du premier écran.
    image.loading = "eager";

    var content = document.createElement("span");
    content.className = "bio-property-content";
    content.innerHTML = '<span class="bio-property-location"></span><h3></h3><span class="bio-property-tagline"></span><span class="bio-property-cta"><span></span><span aria-hidden="true">→</span></span>';
    content.querySelector(".bio-property-location").textContent = property.location + (property.status === UNDER_OFFER ? " · Sous offre" : "");
    content.querySelector("h3").textContent = property.name;
    content.querySelector(".bio-property-tagline").textContent = property.tagline;
    content.querySelector(".bio-property-cta span").textContent = property.cta;
    link.append(image, content);
    return link;
  }

  var list = document.querySelector("[data-featured-properties]");
  if (list) {
    featuredProperties
      .filter(function (property) { return property.status === AVAILABLE || property.status === UNDER_OFFER; })
      .forEach(function (property) { list.appendChild(renderProperty(property)); });
  }

  document.addEventListener("click", function (event) {
    var link = event.target.closest && event.target.closest("[data-track]");
    if (!link) return;
    track(link.dataset.track, { destination: (link.getAttribute("href") || "").split("?")[0] });
  }, true);

  track("bio_page_view");
}());
