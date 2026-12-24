(function () {
  const STORAGE_KEY = "redmas_partner_remote_v1";

  const DEFAULT_STATE = {
    dossierRef: "RDM-PART-2026-J010",
    candidat: "DJEGUEDE LAURENT",
    modeGestion: "distance", // "distance" | "bureau"
    capitalEngage: 1000000,
    capitalRecu: 0,
    dureeMois: 12,
    delaiBeneficeMois: 3,
    beneficeValide: 0,
    beneficeVerse: false,
    dateActivation: "",
    preuveStatut: "En attente de dépôt",
    moyenChoisi: "mobile_money",
    referencePaiement: "",
    txHash: "",
    historique: []
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? Object.assign({}, DEFAULT_STATE, JSON.parse(raw)) : Object.assign({}, DEFAULT_STATE);
    } catch (_) {
      return Object.assign({}, DEFAULT_STATE);
    }
  }

  function saveState(st) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(st)); } catch (_) {}
  }

  function addDaysISO(isoDate, days) {
    if (!isoDate) return "À définir après activation";
    const d = new Date(isoDate + "T00:00:00");
    if (isNaN(d.getTime())) return "À définir après activation";
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  }

  function fmtFCFA(n) {
    return (Number(n) || 0).toLocaleString("fr-FR") + " FCFA";
  }

  function render() {
    const host = document.getElementById("redmasPartnerRemoteSpace") || document.querySelector("main");
    if (!host) return;

    const st = loadState();
    const dateJ90 = addDaysISO(st.dateActivation, 90);
    const dateJ365 = addDaysISO(st.dateActivation, 365);

    const paymentInfos = {
      mobile_money: "Mobile Money (UEMOA) — Indiquez l'opérateur, le numéro expéditeur et l'ID transaction.",
      virement_bancaire: "Virement bancaire — Indiquez la banque émettrice et la référence dossier REDMAS.",
      crypto: "Cryptomonnaie (ex. USDT TRC-20) — Collez le TxHash exact pour vérification.",
      carte_visa: "Carte Visa / Passerelle (Fedapay, KKiaPay, CinetPay ou Stripe selon activation).",
      autre_systeme: "Autre système validé — Précisez le canal et la référence de reçu."
    };

    host.innerHTML = `
      <section style="border:1px solid #cbd5e1;border-radius:14px;padding:18px;background:#ffffff;font-family:system-ui,sans-serif;">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px;align-items:center;border-bottom:1px solid #e2e8f0;padding-bottom:12px;">
          <div>
            <div style="font-size:12px;font-weight:700;color:#0f766e;text-transform:uppercase;">Espace Partenaire REDMAS • Double Parcours</div>
            <h3 style="margin:4px 0 0;color:#0f172a;">${st.candidat} — ${st.dossierRef}</h3>
          </div>
          <div style="display:flex;gap:8px;">
            <button type="button" data-mode="distance" style="padding:8px 12px;border-radius:8px;border:1px solid #0f172a;background:${st.modeGestion === "distance" ? "#0f172a" : "#fff"};color:${st.modeGestion === "distance" ? "#fff" : "#0f172a"};cursor:pointer;">À distance</button>
            <button type="button" data-mode="bureau" style="padding:8px 12px;border-radius:8px;border:1px solid #0f172a;background:${st.modeGestion === "bureau" ? "#0f172a" : "#fff"};color:${st.modeGestion === "bureau" ? "#fff" : "#0f172a"};cursor:pointer;">Bureau Ifangni</button>
          </div>
        </div>

        <p style="margin:12px 0;padding:10px 12px;border-radius:10px;background:#f8fafc;color:#334155;font-size:13px;">
          <strong>Règle contractuelle :</strong> Capital engagé sur <strong>12 mois</strong> (restitution à J+365).
          <strong>Bénéfices versés 1 seule fois à 3 mois (J+90)</strong>, partage <strong>40 % / 60 %</strong> sur bénéfice net validé (hors capital).
        </p>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-bottom:14px;">
          <div style="border:1px solid #e2e8f0;border-radius:10px;padding:10px;">
            <div style="font-size:12px;color:#64748b;">Capital engagé</div>
            <div style="font-weight:700;color:#0f172a;">${fmtFCFA(st.capitalEngage)}</div>
          </div>
          <div style="border:1px solid #e2e8f0;border-radius:10px;padding:10px;">
            <div style="font-size:12px;color:#64748b;">Capital reçu (vérifié)</div>
            <div style="font-weight:700;color:#047857;">${fmtFCFA(st.capitalRecu)}</div>
          </div>
          <div style="border:1px solid #e2e8f0;border-radius:10px;padding:10px;">
            <div style="font-size:12px;color:#64748b;">Bénéfice unique (J+90)</div>
            <div style="font-weight:700;color:#0f172a;">${dateJ90}</div>
            <div style="font-size:11px;color:#475569;">${st.beneficeVerse ? "Versé" : "En attente"} • ${fmtFCFA(st.beneficeValide)}</div>
          </div>
          <div style="border:1px solid #e2e8f0;border-radius:10px;padding:10px;">
            <div style="font-size:12px;color:#64748b;">Restitution capital (J+365)</div>
            <div style="font-weight:700;color:#0f172a;">${dateJ365}</div>
          </div>
        </div>

        <form id="redmasProofForm" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;background:#f8fafc;padding:12px;border-radius:10px;border:1px solid #e2e8f0;">
          <label style="font-size:12px;color:#334155;">Moyen de dépôt
            <select id="rmPayMethod" style="width:100%;margin-top:4px;padding:8px;border-radius:8px;border:1px solid #cbd5e1;">
              <option value="mobile_money" ${st.moyenChoisi === "mobile_money" ? "selected" : ""}>Mobile Money</option>
              <option value="virement_bancaire" ${st.moyenChoisi === "virement_bancaire" ? "selected" : ""}>Virement bancaire</option>
              <option value="crypto" ${st.moyenChoisi === "crypto" ? "selected" : ""}>Cryptomonnaie (USDT / autre)</option>
              <option value="carte_visa" ${st.moyenChoisi === "carte_visa" ? "selected" : ""}>Carte Visa / Passerelle</option>
              <option value="autre_systeme" ${st.moyenChoisi === "autre_systeme" ? "selected" : ""}>Autre système validé</option>
            </select>
          </label>
          <label style="font-size:12px;color:#334155;">Date d'activation (J0)
            <input id="rmActivationDate" type="date" value="${st.dateActivation}" style="width:100%;margin-top:4px;padding:8px;border-radius:8px;border:1px solid #cbd5e1;">
          </label>
          <label style="font-size:12px;color:#334155;">Référence / Reçu / ID
            <input id="rmRef" type="text" value="${st.referencePaiement}" placeholder="Ex. TX-2026-001" style="width:100%;margin-top:4px;padding:8px;border-radius:8px;border:1px solid #cbd5e1;">
          </label>
          <label style="font-size:12px;color:#334155;">TxHash crypto (si applicable)
            <input id="rmTxHash" type="text" value="${st.txHash}" placeholder="0x... ou hash TRC-20" style="width:100%;margin-top:4px;padding:8px;border-radius:8px;border:1px solid #cbd5e1;">
          </label>
          <div style="grid-column:1/-1;font-size:12px;color:#475569;">${paymentInfos[st.moyenChoisi] || ""}</div>
          <div style="grid-column:1/-1;display:flex;gap:10px;align-items:center;">
            <button type="submit" style="padding:9px 14px;border:0;border-radius:8px;background:#047857;color:#fff;font-weight:600;cursor:pointer;">Soumettre la preuve de dépôt</button>
            <span style="font-size:12px;color:#0f172a;">Statut : <strong>${st.preuveStatut}</strong></span>
          </div>
        </form>

        <div style="margin-top:12px;font-size:12px;color:#475569;">
          <strong>Journal des dépôts :</strong>
          ${st.historique.length
            ? "<ul style='margin:6px 0 0;padding-left:18px;'>" + st.historique.map(h => `<li>${h.date} — ${h.moyen} (${h.ref || "sans réf."}) — <em>${h.statut}</em></li>`).join("") + "</ul>"
            : " Aucune preuve enregistrée pour l'instant."}
        </div>
      </section>
    `;

    host.querySelectorAll("[data-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const next = loadState();
        next.modeGestion = btn.getAttribute("data-mode");
        saveState(next);
        render();
      });
    });

    const form = host.querySelector("#redmasProofForm");
    const methodSel = host.querySelector("#rmPayMethod");
    methodSel?.addEventListener("change", () => {
      const next = loadState();
      next.moyenChoisi = methodSel.value;
      saveState(next);
      render();
    });

    form?.addEventListener("submit", (e) => {
      e.preventDefault();
      const next = loadState();
      next.moyenChoisi = host.querySelector("#rmPayMethod").value;
      next.dateActivation = host.querySelector("#rmActivationDate").value;
      next.referencePaiement = host.querySelector("#rmRef").value.trim();
      next.txHash = host.querySelector("#rmTxHash").value.trim();
      next.preuveStatut = "En attente de confirmation REDMAS";
      next.historique.unshift({
        date: new Date().toISOString().slice(0, 10),
        moyen: next.moyenChoisi,
        ref: next.txHash || next.referencePaiement,
        statut: next.preuveStatut
      });
      saveState(next);
      render();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", render);
  } else {
    render();
  }
})();
