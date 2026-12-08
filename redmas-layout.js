// redmas-layout.js
const REDMAS_INFO = {
  logo: "./1001582842.jpg",
  name: "REDMAS",
  tagline: "Réseau d'espace de développement à la solution face au chômage de masse",
  activities: "Location immobilier - commerce - général et divers - toutes prestations de services",
  legal: "N°RCCM RB/PNO/21A23620 / IFU 0202122881868",
  officeLabel: "Bureau Ifangni",
  phones: [
    { label: "Tél 1", display: "+229 01 54 26 00 50", tel: "+2290154260050" },
    { label: "Tél 2", display: "+229 01 97 07 43 61", tel: "+2290197074361" },
    { label: "Tél 3", display: "+229 01 69 10 83 43", tel: "+2290169108343" },
    { label: "Tél 4", display: "+229 01 96 15 97 68", tel: "+2290196159768" }
  ],
  whatsapp: {
    label: "WhatsApp Bureau Ifangni",
    display: "+229 01 66 05 26 66",
    waUrl: "https://wa.me/2290166052666"
  },
  photos: [
    { src: "./1001643596.png", alt: "Équipe REDMAS" },
    { src: "./1001642999.png", alt: "Bureau et accueil REDMAS" },
    { src: "./1001643001.png", alt: "Accompagnement REDMAS" },
    { src: "./1001642971.png", alt: "Conseillère REDMAS" }
  ]
};

export function renderRedmasBranding({ showPhotos = true, showLegalBanner = true } = {}) {
  const header = document.querySelector("header");
  if (header) {
    // Conserve un bouton Déconnexion existant si présent dans le header (ex: espace-client ou admin)
    const existingLogoutBtn = header.querySelector("#logout, #logoutBtn, [data-logout='true']");

    header.innerHTML = "";
    header.style.background = "#102b4e";
    header.style.color = "#ffffff";
    header.style.padding = "18px 15px";
    header.style.borderBottom = "5px solid #f58220";

    const container = document.createElement("div");
    container.style.maxWidth = "1050px";
    container.style.margin = "0 auto";
    container.style.display = "flex";
    container.style.flexDirection = "column";
    container.style.gap = "12px";

    const topRow = document.createElement("div");
    topRow.style.display = "flex";
    topRow.style.justifyContent = "space-between";
    topRow.style.alignItems = "center";
    topRow.style.gap = "12px";
    topRow.style.flexWrap = "wrap";

    // Logo + Nom + Slogan
    const brand = document.createElement("div");
    brand.style.display = "flex";
    brand.style.alignItems = "center";
    brand.style.gap = "12px";
    brand.style.textAlign = "left";

    const logoImg = document.createElement("img");
    logoImg.src = REDMAS_INFO.logo;
    logoImg.alt = "Logo REDMAS";
    logoImg.style.width = "54px";
    logoImg.style.height = "54px";
    logoImg.style.objectFit = "contain";
    logoImg.style.background = "#ffffff";
    logoImg.style.borderRadius = "10px";
    logoImg.style.padding = "4px";
    logoImg.style.flexShrink = "0";
    logoImg.onerror = () => { logoImg.style.display = "none"; };

    const titleWrap = document.createElement("div");
    const title = document.createElement("div");
    title.textContent = REDMAS_INFO.name + " — " + REDMAS_INFO.officeLabel;
    title.style.fontSize = "20px";
    title.style.fontWeight = "bold";

    const tagline = document.createElement("div");
    tagline.textContent = REDMAS_INFO.tagline;
    tagline.style.fontSize = "12px";
    tagline.style.opacity = "0.92";
    tagline.style.marginTop = "3px";
    tagline.style.maxWidth = "600px";

    titleWrap.append(title, tagline);
    brand.append(logoImg, titleWrap);

    // Numéros + WhatsApp
    const contactsWrap = document.createElement("div");
    contactsWrap.style.display = "flex";
    contactsWrap.style.gap = "7px";
    contactsWrap.style.flexWrap = "wrap";
    contactsWrap.style.alignItems = "center";

    REDMAS_INFO.phones.forEach(p => {
      const a = document.createElement("a");
      a.href = "tel:" + p.tel;
      a.textContent = p.label + ": " + p.display;
      a.style.background = "#1b3f6e";
      a.style.color = "#ffffff";
      a.style.padding = "6px 9px";
      a.style.borderRadius = "6px";
      a.style.fontSize = "11px";
      a.style.fontWeight = "bold";
      a.style.textDecoration = "none";
      a.style.border = "1px solid rgba(255,255,255,0.2)";
      contactsWrap.appendChild(a);
    });

    const waLink = document.createElement("a");
    waLink.href = REDMAS_INFO.whatsapp.waUrl;
    waLink.target = "_blank";
    waLink.rel = "noopener noreferrer";
    waLink.textContent = "WhatsApp (" + REDMAS_INFO.officeLabel + "): " + REDMAS_INFO.whatsapp.display;
    waLink.style.background = "#f58220";
    waLink.style.color = "#ffffff";
    waLink.style.padding = "6px 10px";
    waLink.style.borderRadius = "6px";
    waLink.style.fontSize = "11px";
    waLink.style.fontWeight = "bold";
    waLink.style.textDecoration = "none";
    contactsWrap.appendChild(waLink);

    if (existingLogoutBtn) {
      contactsWrap.appendChild(existingLogoutBtn);
    }

    topRow.append(brand, contactsWrap);
    container.appendChild(topRow);

    if (showLegalBanner) {
      const legalBar = document.createElement("div");
      legalBar.style.fontSize = "11px";
      legalBar.style.color = "#e2e8f0";
      legalBar.style.borderTop = "1px solid rgba(255,255,255,0.16)";
      legalBar.style.paddingTop = "8px";
      legalBar.style.display = "flex";
      legalBar.style.justifyContent = "space-between";
      legalBar.style.gap = "8px";
      legalBar.style.flexWrap = "wrap";

      const actSpan = document.createElement("span");
      actSpan.textContent = REDMAS_INFO.activities;

      const legSpan = document.createElement("span");
      legSpan.textContent = REDMAS_INFO.legal;
      legSpan.style.fontWeight = "bold";
      legSpan.style.color = "#fdba74";

      legalBar.append(actSpan, legSpan);
      container.appendChild(legalBar);
    }

    header.appendChild(container);
  }

  // Bande photos avant <main>
  const main = document.querySelector("main");
  const oldGallery = document.getElementById("redmasPhotoGallery");
  if (oldGallery) oldGallery.remove();

  if (showPhotos && main && Array.isArray(REDMAS_INFO.photos) && REDMAS_INFO.photos.length > 0) {
    const gallery = document.createElement("section");
    gallery.id = "redmasPhotoGallery";
    gallery.style.maxWidth = "1050px";
    gallery.style.width = "100%";
    gallery.style.margin = "20px auto 0";
    gallery.style.padding = "0 14px";

    const card = document.createElement("div");
    card.style.background = "#ffffff";
    card.style.padding = "14px";
    card.style.borderRadius = "12px";
    card.style.boxShadow = "0 4px 16px rgba(16,43,78,0.08)";

    const label = document.createElement("div");
    label.textContent = "REDMAS — Équipe & Bureau Ifangni";
    label.style.fontSize = "13px";
    label.style.fontWeight = "bold";
    label.style.color = "#102b4e";
    label.style.marginBottom = "10px";

    const grid = document.createElement("div");
    grid.style.display = "grid";
    grid.style.gridTemplateColumns = "repeat(auto-fit, minmax(140px, 1fr))";
    grid.style.gap = "10px";

    REDMAS_INFO.photos.forEach(item => {
      const img = document.createElement("img");
      img.src = item.src;
      img.alt = item.alt || "Photo REDMAS";
      img.style.width = "100%";
      img.style.height = "155px";
      img.style.objectFit = "cover";
      img.style.objectPosition = "top center";
      img.style.borderRadius = "8px";
      img.onerror = () => { img.style.display = "none"; };
      grid.appendChild(img);
    });

    card.append(label, grid);
    gallery.appendChild(card);
    main.parentNode.insertBefore(gallery, main);
  }
}
