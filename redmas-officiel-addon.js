// Extension non destructive pour REDMAS (violet foncé #240b36 + orange #ea580c)
(function () {
  try {
    const style = document.createElement("style");
    style.textContent = `
      #redmas-off-panel {
        margin-top: 14px; border: 2px solid #ea580c; border-radius: 12px;
        overflow: hidden; background: #fdfaff; display: none;
      }
      #redmas-off-panel .roff-head {
        background: linear-gradient(135deg, #240b36, #3e145c);
        color: #fff; padding: 12px 14px; border-bottom: 3px solid #f97316;
        font-weight: bold; font-size: 14px;
      }
      #redmas-off-panel .roff-body { padding: 12px 14px; font-size: 13px; }
      .roff-kpis { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; margin-bottom: 10px; }
      .roff-kpi {
        background: #fff; border: 1px solid #dfd3ea; border-top: 3px solid #ea580c;
        border-radius: 8px; padding: 8px;
      }
      .roff-kpi strong { display: block; font-size: 16px; color: #240b36; }
      .roff-row {
        background: #fff; border: 1px solid #dfd3ea; border-left: 4px solid #3e145c;
        border-radius: 8px; padding: 8px 10px; margin-top: 6px;
      }
      .roff-lock {
        margin-top: 12px; padding: 10px 12px; border-radius: 10px;
        background: #fff7ed; border: 1px dashed #ea580c; color: #240b36; font-size: 13px;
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

  function ensurePanels() {
    const espace = document.getElementById("bloc-espace-amb");
    if (!espace) return {};
    let panel = document.getElementById("redmas-off-panel");
    if (!panel) {
      panel = document.createElement("div");
      panel.id = "redmas-off-panel";
      panel.innerHTML = `
        <div class="roff-head">Bureau Officiel REDMAS — Dossiers (2 000 F) & Chaîne A → B (1 000 / 1 000)</div>
        <div class="roff-body">
          <div class="roff-kpis">
            <div class="roff-kpi"><span>Dossiers amenés</span><strong id="roff-nb-amenes">0</strong></div>
            <div class="roff-kpi"><span>Validés (remis)</span><strong id="roff-nb-valides">0</strong></div>
            <div class="roff-kpi"><span>Direct (2 000 F)</span><strong id="roff-direct">0 F</strong></div>
            <div class="roff-kpi"><span>Chaîne A→B (1 000 F)</span><strong id="roff-chaine">0 F</strong></div>
          </div>
          <div id="roff-dossiers"></div>
          <div id="roff-chaine-liste" style="margin-top:10px;"></div>
        </div>`;
      const msgLabel = espace.querySelector("label");
      if (msgLabel) espace.insertBefore(panel, msgLabel);
      else espace.appendChild(panel);
    }
    let lock = document.getElementById("redmas-nonoff-lock");
    if (!lock) {
      lock = document.createElement("div");
      lock.id = "redmas-nonoff-lock";
      lock.className = "roff-lock";
      lock.textContent = "Espace dossiers détaillé, chaîne 1 000/1 000 et reçus : réservé aux Ambassadeurs Officiels validés.";
      panel.insertAdjacentElement("afterend", lock);
    }
    return { panel, lock };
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
      const { panel, lock } = ensurePanels();
      if (!panel || !lock) return;
      const isOff = Boolean(profil && profil.autorise && profil.typeStatut === "officiel");
      panel.style.display = isOff ? "block" : "none";
      lock.style.display = isOff ? "none" : "block";
      if (!isOff) return;

      const listDirect = Array.isArray(directs) ? directs : [];
      const listChain = Array.isArray(chaines) ? chaines : [];
      const valDirect = listDirect.filter((d) => d.validationStatus === "approved").length;
      const valChaine = listChain.filter((d) => d.validationStatus === "approved").length;

      document.getElementById("roff-nb-amenes").textContent = String(listDirect.length);
      document.getElementById("roff-nb-valides").textContent = String(valDirect);
      document.getElementById("roff-direct").textContent = (valDirect * 2000).toLocaleString("fr-FR") + " F";
      document.getElementById("roff-chaine").textContent = (valChaine * 1000).toLocaleString("fr-FR") + " F";

      document.getElementById("roff-dossiers").innerHTML =
        listDirect.map((d) =>
          `<div class="roff-row"><strong>${esc(d.clientNom || "Dossier")}</strong> — ${esc(d.validationStatus || "pending")} ${d.recuBureau ? "| Reçu: " + esc(d.recuBureau) : ""}</div>`
        ).join("") || "<div class='roff-row'>Aucun dossier direct.</div>";

      document.getElementById("roff-chaine-liste").innerHTML =
        listChain.map((c) =>
          `<div class="roff-row">Chaîne A→B : <strong>${esc(c.clientNom || "Client C")}</strong> (via ${esc(c.ambassadorName || "Non officiel")}) — ${c.validationStatus === "approved" ? "1 000 F A / 1 000 F B" : "En attente"}</div>`
        ).join("");
    } catch (e) {
      console.warn("REDMAS render:", e);
    }
  };
})();
