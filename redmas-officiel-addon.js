// Extension non destructive REDMAS — Bureau commercial numérique (vues internes)
(function () {
  let dernierProfil = null;
  let derniersDirects = [];
  let dernieresChaines = [];
  let bureauOuvert = false;
  let ongletActif = "dashboard";

  const TILES = [
    { id: "dashboard", label: "Mon tableau de bord", icon: "⊞" },
    { id: "publications", label: "Mes publications", icon: "➤" },
    { id: "prospects", label: "Mes prospects", icon: "👥" },
    { id: "parrainage", label: "Parrainage", icon: "👤+" },
    { id: "missions", label: "Mes missions", icon: "📋" },
    { id: "demandes", label: "Demandes clients", icon: "📦" },
    { id: "bibliotheque", label: "Bibliothèque", icon: "▤" },
    { id: "formation", label: "Formation", icon: "🎓" },
    { id: "recompenses", label: "Mes récompenses", icon: "👛" },
    { id: "messagerie", label: "Messagerie", icon: "💬" }
  ];

  try {
    const style = document.createElement("style");
    style.textContent = `
      #redmas-off-toggle-wrap { margin-top: 12px; display: none; }
      #redmas-btn-toggle-bureau {
        width: 100%; padding: 13px 14px; border: 2px solid #ea580c; border-radius: 12px;
        background: linear-gradient(135deg, #0f233d, #240b36); color: #fff;
        font-weight: bold; font-size: 14px; cursor: pointer;
      }
      #redmas-off-panel {
        margin-top: 12px; border: 2px solid #ea580c; border-radius: 16px;
        overflow: hidden; background: #f4f6f9; display: none;
        box-shadow: 0 6px 18px rgba(15, 35, 61, 0.12);
      }
      .roff-hero {
        background: linear-gradient(135deg, #0f233d 0%, #1e3a5f 60%, #240b36 100%);
        color: #fff; padding: 14px 16px;
      }
      .roff-hero-top {
        display: flex; justify-content: space-between; align-items: center; gap: 8px;
        margin-bottom: 10px;
      }
      .roff-hero-title { font-size: 13px; font-weight: bold; letter-spacing: 0.3px; }
      .roff-hero-sub { font-size: 11px; opacity: 0.85; }
      .roff-close-btn {
        background: rgba(255,255,255,0.14); color: #fff; border: 1px solid #f97316;
        border-radius: 8px; padding: 4px 10px; font-size: 12px; cursor: pointer;
      }
      .roff-meta {
        display: grid; grid-template-columns: 1fr 1fr; gap: 10px;
        border-top: 1px solid rgba(255,255,255,0.2); padding-top: 10px;
      }
      .roff-meta span { display: block; font-size: 11px; opacity: 0.8; }
      .roff-meta strong { font-size: 14px; font-weight: 800; }

      .roff-body { padding: 12px; }
      .roff-grid {
        display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px;
      }
      .roff-tile {
        background: #fff; border: 1px solid #e2e8f0; border-radius: 14px;
        padding: 14px 12px; text-align: left; cursor: pointer;
        box-shadow: 0 2px 6px rgba(15, 23, 61, 0.04);
        display: flex; flex-direction: column; gap: 8px;
      }
      .roff-tile.active {
        border-color: #ea580c; background: #fff7ed;
      }
      .roff-tile-ico {
        font-size: 18px; color: #ea580c; font-weight: bold; line-height: 1;
      }
      .roff-tile-lbl {
        font-size: 13px; font-weight: bold; color: #0f233d; line-height: 1.25;
      }

      .roff-view {
        margin-top: 12px; background: #fff; border: 1px solid #dfd3ea;
        border-top: 3px solid #ea580c; border-radius: 12px; padding: 12px;
        font-size: 13px;
      }
      .roff-view-head {
        display: flex; justify-content: space-between; align-items: center;
        margin-bottom: 10px; font-weight: bold; color: #240b36;
      }
      .roff-back-btn {
        background: #f1f5f9; color: #0f233d; border: 1px solid #cbd5e1;
        border-radius: 6px; padding: 4px 8px; font-size: 11px; cursor: pointer;
      }
      .roff-kpis { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; margin-bottom: 10px; }
      .roff-kpi {
        background: #fdfaff; border: 1px solid #dfd3ea; border-top: 3px solid #ea580c;
        border-radius: 8px; padding: 8px;
      }
      .roff-kpi span { display: block; font-size: 11px; color: #475569; }
      .roff-kpi strong { display: block; font-size: 15px; color: #240b36; margin-top: 2px; }
      .roff-row {
        background: #f8fafc; border: 1px solid #e2e8f0; border-left: 4px solid #3e145c;
        border-radius: 8px; padding: 8px 10px; margin-top: 6px;
      }
      .roff-lock {
        margin-top: 12px; padding: 10px 12px; border-radius: 10px;
        background: #fff7ed; border: 1px dashed #ea580c; color: #240b36; font-size: 13px; display: none;
      }
    `;
    document.head.appendChild(style);
  } catch (e) {
    console.warn("REDMAS addon style:", e);
  }

  function esc(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function placerSousPartage(espace, el) {
    const btnDeco = espace.querySelector(".btn-gray");
    if (btnDeco) espace.insertBefore(el, btnDeco);
    else espace.appendChild(el);
  }

  function ensureUI() {
    const espace = document.getElementById("bloc-espace-amb");
    if (!espace) return {};

    let toggleWrap = document.getElementById("redmas-off-toggle-wrap");
    if (!toggleWrap) {
      toggleWrap = document.createElement("div");
      toggleWrap.id = "redmas-off-toggle-wrap";
      toggleWrap.innerHTML = `
        <button type="button" id="redmas-btn-toggle-bureau">
          💼 Ouvrir mon bureau commercial numérique
        </button>`;
      placerSousPartage(espace, toggleWrap);

      document.getElementById("redmas-btn-toggle-bureau").addEventListener("click", () => {
        bureauOuvert = !bureauOuvert;
        appliquerAffichage();
      });
    }

    let panel = document.getElementById("redmas-off-panel");
    if (!panel) {
      panel = document.createElement("div");
      panel.id = "redmas-off-panel";
      panel.innerHTML = `
        <div class="roff-hero">
          <div class="roff-hero-top">
            <div>
              <div class="roff-hero-title">ESPACE AMBASSADEUR</div>
              <div class="roff-hero-sub">Votre bureau commercial numérique</div>
            </div>
            <button type="button" class="roff-close-btn" id="roff-btn-fermer">Fermer</button>
          </div>
          <div class="roff-meta">
            <div><span>Statut</span><strong id="roff-statut-lbl">AMBASSADEUR OFFICIEL</strong></div>
            <div><span>Matricule</span><strong id="roff-matricule-lbl">RDM2026001</strong></div>
          </div>
        </div>
        <div class="roff-body">
          <div class="roff-grid" id="roff-grid">
            ${TILES.map((t) => `
              <button type="button" class="roff-tile" data-view="${t.id}">
                <span class="roff-tile-ico">${t.icon}</span>
                <span class="roff-tile-lbl">${t.label}</span>
              </button>
            `).join("")}
          </div>
          <div class="roff-view" id="roff-view"></div>
        </div>`;
      toggleWrap.insertAdjacentElement("afterend", panel);

      document.getElementById("roff-btn-fermer").addEventListener("click", () => {
        bureauOuvert = false;
        appliquerAffichage();
      });

      panel.querySelectorAll(".roff-tile").forEach((btn) => {
        btn.addEventListener("click", () => {
          ongletActif = btn.getAttribute("data-view") || "dashboard";
          rendreVueInterne();
        });
      });
    }

    let lock = document.getElementById("redmas-nonoff-lock");
    if (!lock) {
      lock = document.createElement("div");
      lock.id = "redmas-nonoff-lock";
      lock.className = "roff-lock";
      lock.textContent = "Bureau commercial numérique, commissions 2 000 F / chaîne A→B et reçus : réservé aux Ambassadeurs Officiels validés.";
      panel.insertAdjacentElement("afterend", lock);
    }

    return { toggleWrap, panel, lock };
  }

  function rendreVueInterne() {
    const viewEl = document.getElementById("roff-view");
    const panel = document.getElementById("redmas-off-panel");
    if (!viewEl || !panel) return;

    panel.querySelectorAll(".roff-tile").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-view") === ongletActif);
    });

    const valDirect = derniersDirects.filter((d) => d.validationStatus === "approved").length;
    const valChaine = dernieresChaines.filter((d) => d.validationStatus === "approved").length;
    const totalDirect = valDirect * 2000;
    const totalChaine = valChaine * 1000;
    const codeRef = (dernierProfil?.codeAmbassadeur || "RDM2026001").trim();

    const kpisHtml = `
      <div class="roff-kpis">
        <div class="roff-kpi"><span>Dossiers amenés</span><strong>${derniersDirects.length}</strong></div>
        <div class="roff-kpi"><span>Validés (remis)</span><strong>${valDirect}</strong></div>
        <div class="roff-kpi"><span>Direct (2 000 F)</span><strong>${totalDirect.toLocaleString("fr-FR")} F</strong></div>
        <div class="roff-kpi"><span>Chaîne A→B (1 000 F)</span><strong>${totalChaine.toLocaleString("fr-FR")} F</strong></div>
      </div>`;

    let titre = "Mon tableau de bord";
    let contenu = "";

    if (ongletActif === "recompenses") {
      titre = "Mes récompenses & commissions";
      contenu = `${kpisHtml}<div class="roff-row">Cumul estimé validé : <strong>${(totalDirect + totalChaine).toLocaleString("fr-FR")} F</strong></div>`;
    } else if (ongletActif === "demandes") {
      titre = "Demandes clients (Directs)";
      contenu = derniersDirects.map((d) =>
        `<div class="roff-row"><strong>${esc(d.clientNom || "Dossier")}</strong> — ${esc(d.validationStatus || "pending")} ${d.recuBureau ? "| Reçu: " + esc(d.recuBureau) : ""}</div>`
      ).join("") || "<div class='roff-row'>Aucun dossier direct enregistré.</div>";
    } else if (ongletActif === "parrainage") {
      titre = "Parrainage & Chaîne A → B";
      contenu = `<div class="roff-row">Votre code de référence : <strong>${esc(codeRef)}</strong></div>` + (
        dernieresChaines.map((c) =>
          `<div class="roff-row">Chaîne A→B : <strong>${esc(c.clientNom || "Client C")}</strong> (via ${esc(c.ambassadorName || "Non officiel")}) — ${c.validationStatus === "approved" ? "1 000 F A / 1 000 F B" : "En attente"}</div>`
        ).join("") || "<div class='roff-row'>Aucun filleul en chaîne pour le moment.</div>"
      );
    } else if (ongletActif === "publications") {
      titre = "Mes publications";
      contenu = `<div class="roff-row">Utilisez les boutons <strong>WhatsApp</strong>, <strong>Facebook</strong> ou <strong>Instagram</strong> ci-dessus avec votre code <strong>${esc(codeRef)}</strong>.</div>`;
    } else if (ongletActif === "prospects") {
      titre = "Mes prospects";
      contenu = `<div class="roff-row">${derniersDirects.length} contact(s) suivi(s) via vos dossiers REDMAS.</div>`;
    } else if (ongletActif === "missions") {
      titre = "Mes missions";
      contenu = `<div class="roff-row">Orienter les porteurs de projet vers le bureau REDMAS d'Ifangni et assurer le suivi des pièces.</div>`;
    } else if (ongletActif === "bibliotheque") {
      titre = "Bibliothèque";
      contenu = `<div class="roff-row">Fiches équipements : motos, machines à coudre, moulins à condiments, motopompes.</div>`;
    } else if (ongletActif === "formation") {
      titre = "Formation";
      contenu = `<div class="roff-row">Sessions d'onboarding et bonnes pratiques de prospection REDMAS (module en cours d'enrichissement).</div>`;
    } else if (ongletActif === "messagerie") {
      titre = "Messagerie";
      contenu = `<div class="roff-row">${esc(dernierProfil?.noteAdmin || "Aucun nouveau message de la direction REDMAS.")}</div>`;
    } else {
      titre = "Mon tableau de bord";
      contenu = kpisHtml;
    }

    viewEl.innerHTML = `
      <div class="roff-view-head">
        <span>${esc(titre)}</span>
        <button type="button" class="roff-back-btn" id="roff-btn-grid">Grille</button>
      </div>
      ${contenu}`;

    const backBtn = document.getElementById("roff-btn-grid");
    if (backBtn) {
      backBtn.addEventListener("click", () => {
        ongletActif = "dashboard";
        rendreVueInterne();
      });
    }
  }

  function appliquerAffichage() {
    const { toggleWrap, panel, lock } = ensureUI();
    if (!toggleWrap || !panel || !lock) return;

    const isOff = Boolean(dernierProfil && dernierProfil.autorise && dernierProfil.typeStatut === "officiel");
    toggleWrap.style.display = isOff ? "block" : "none";
    lock.style.display = isOff ? "none" : "block";
    panel.style.display = isOff && bureauOuvert ? "block" : "none";

    if (!isOff) {
      bureauOuvert = false;
      return;
    }

    const statutEl = document.getElementById("roff-statut-lbl");
    const matEl = document.getElementById("roff-matricule-lbl");
    if (statutEl) statutEl.textContent = "AMBASSADEUR OFFICIEL";
    if (matEl) matEl.textContent = (dernierProfil?.codeAmbassadeur || "RDM2026001").trim();

    if (bureauOuvert) {
      rendreVueInterne();
    }
  }

  function ensureAdminSponsorField() {
    try {
      const codeInput = document.getElementById("dossier-code-amb");
      if (!codeInput || document.getElementById("dossier-parrain-code-addon")) return;
      const lbl = document.createElement("label");
      lbl.textContent = "Code parrain A (optionnel — chaîne B non officiel → C)";
      const inp = document.createElement("input");
      inp.type = "text";
      inp.id = "dossier-parrain-code-addon";
      inp.placeholder = "Ex: AMB/RED-1234";
      codeInput.insertAdjacentElement("afterend", lbl);
      lbl.insertAdjacentElement("afterend", inp);
    } catch (e) {
      console.warn("REDMAS sponsor field:", e);
    }
  }

  document.addEventListener("DOMContentLoaded", ensureAdminSponsorField);
  setTimeout(ensureAdminSponsorField, 500);

  window.addEventListener("redmas:dossier-valide", (ev) => {
    try {
      const recu = prompt("Numéro de reçu physique bureau Ifangni (optionnel) :", "");
      if (recu && ev.detail && ev.detail.id && typeof window.REDMAS_ADDON_SET_RECU === "function") {
        window.REDMAS_ADDON_SET_RECU(ev.detail.id, recu.trim());
      }
    } catch (e) {
      console.warn("REDMAS reçu:", e);
    }
  });

  window.REDMAS_ADDON_RENDER = function (profil, directs, chaines) {
    try {
      dernierProfil = profil || null;
      derniersDirects = Array.isArray(directs) ? directs : [];
      dernieresChaines = Array.isArray(chaines) ? chaines : [];
      appliquerAffichage();
    } catch (e) {
      console.warn("REDMAS render:", e);
    }
  };
})();
