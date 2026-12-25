(function () {
  const PREFIX = "redmas_partner_dossier_v2_";
  const ACTIVE_KEY = "redmas_partner_active_key_v2";

  const INITIAL_DOSSIERS = {
    "RDM-PART-2026-J010": {
      dossierRef: "RDM-PART-2026-J010",
      candidat: "DJEGUEDE LAURENT",
      email: "lovelorado@gmail.com",
      statutActuel: "Partenariat actif",
      modeGestion: "distance", // "distance" | "bureau"
      dateDepot: "2026-12-10",
      pieces: "CNI vérifiée, fiche candidature, contrat v1.0",
      observations: "Dossier vérifié — double parcours activé",
      contratVersion: "v1.0",
      dateActivation: "",
      dureeMois: 12,
      delaiBeneficeMois: 3,
      capitalEngage: 1000000,
      capitalRecu: 0,
      beneficeValide: 0,
      beneficeVerse: false,
      preuveStatut: "En attente de dépôt",
      moyenChoisi: "mobile_money",
      referencePaiement: "",
      txHash: "",
      documents: [
        { nom: "Formulaire récapitulatif REDMAS", etat: "Disponible (v1.0)" },
        { nom: "Contrat de partenariat v1.0", etat: "Actif" },
        { nom: "Avenant règles 12 mois / J+90", etat: "Inclus" }
      ],
      notifications: [
        { date: "2026-12-12", texte: "Candidature approuvée par REDMAS. Espace à distance ouvert." }
      ],
      historique: []
    }
  };

  function normalizeRef(val) {
    return String(val || "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "") || "RDM-PART-2026-J010";
  }

  function storageKey(ref) {
    return PREFIX + normalizeRef(ref);
  }

  function ensureSeedDossiers() {
    Object.keys(INITIAL_DOSSIERS).forEach((ref) => {
      const k = storageKey(ref);
      if (!localStorage.getItem(k)) {
        try { localStorage.setItem(k, JSON.stringify(INITIAL_DOSSIERS[ref])); } catch (_) {}
      }
    });
  }

  function listStoredRefs() {
    ensureSeedDossiers();
    const refs = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PREFIX)) {
        refs.push(k.slice(PREFIX.length));
      }
    }
    return refs.sort();
  }

  function loadDossier(ref) {
    ensureSeedDossiers();
    const clean = normalizeRef(ref);
    const base = INITIAL_DOSSIERS[clean] || {
      dossierRef: clean,
      candidat: "NOUVEAU PARTENAIRE",
      email: "",
      statutActuel: "En attente d'activation",
      modeGestion: "distance",
      dateDepot: new Date().toISOString().slice(0, 10),
      pieces: "À compléter",
      observations: "Dossier créé localement",
      contratVersion: "v1.0",
      dateActivation: "",
      dureeMois: 12,
      delaiBeneficeMois: 3,
      capitalEngage: 1000000,
      capitalRecu: 0,
      beneficeValide: 0,
      beneficeVerse: false,
      preuveStatut: "En attente de dépôt",
      moyenChoisi: "mobile_money",
      referencePaiement: "",
      txHash: "",
      documents: [
        { nom: "Formulaire récapitulatif REDMAS", etat: "En préparation" },
        { nom: "Contrat de partenariat v1.0", etat: "À signer" }
      ],
      notifications: [
        { date: new Date().toISOString().slice(0, 10), texte: "Dossier initialisé dans l'espace partenaire." }
      ],
      historique: []
    };
    try {
      const raw = localStorage.getItem(storageKey(clean));
      return raw ? Object.assign({}, base, JSON.parse(raw)) : Object.assign({}, base);
    } catch (_) {
      return Object.assign({}, base);
    }
  }

  function saveDossier(d) {
    const clean = normalizeRef(d.dossierRef);
    d.dossierRef = clean;
    try {
      localStorage.setItem(storageKey(clean), JSON.stringify(d));
      localStorage.setItem(ACTIVE_KEY, clean);
    } catch (_) {}
  }

  function getActiveRef() {
    const saved = localStorage.getItem(ACTIVE_KEY);
    return normalizeRef(saved || "RDM-PART-2026-J010");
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

  function escapeHTML(str) {
    return String(str || "").replace(/[&<>"']/g, (m) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[m]));
  }

  function render() {
    const host = document.getElementById("redmasPartnerRemoteSpace") || document.querySelector("main");
    if (!host) return;

    const refs = listStoredRefs();
    const activeRef = getActiveRef();
    const d = loadDossier(refs.includes(activeRef) ? activeRef : refs[0]);

    const dateJ90 = addDaysISO(d.dateActivation, 90);
    const dateJ365 = addDaysISO(d.dateActivation, 365);

    const paymentInfos = {
      mobile_money: "Mobile Money (UEMOA) — Indiquez l'opérateur, le numéro expéditeur et l'ID transaction.",
      virement_bancaire: "Virement bancaire — Indiquez la banque émettrice et la référence dossier REDMAS.",
      crypto: "Cryptomonnaie (ex. USDT TRC-20) — Collez le TxHash exact pour vérification.",
      carte_visa: "Carte Visa / Passerelle (Fedapay, KKiaPay, CinetPay ou Stripe selon activation).",
      autre_systeme: "Autre système validé — Précisez le canal et la référence de reçu."
    };

    host.innerHTML = `
      <section style="border:1px solid #cbd5e1;border-radius:14px;padding:18px;background:#ffffff;font-family:system-ui,sans-serif;color:#0f172a;">
        <!-- Barre multi-partenaires + Accueil -->
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;align-items:center;border-bottom:1px solid #e2e8f0;padding-bottom:12px;">
          <div>
            <div style="font-size:12px;font-weight:700;color:#0f766e;text-transform:uppercase;">Tableau de bord partenaire REDMAS</div>
            <h3 style="margin:4px 0 0;">${escapeHTML(d.candidat)} • <span style="color:#0f766e;">${escapeHTML(d.dossierRef)}</span></h3>
            <div style="font-size:12px;color:#475569;margin-top:2px;">Statut : <strong>${escapeHTML(d.statutActuel)}</strong> ${d.email ? "• " + escapeHTML(d.email) : ""}</div>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
            <select id="rmDossierSelect" style="padding:8px 10px;border-radius:8px;border:1px solid #cbd5e1;font-size:12px;">
              ${refs.map(r => `<option value="${r}" ${r === d.dossierRef ? "selected" : ""}>Dossier ${r}</option>`).join("")}
            </select>
            <button type="button" id="rmNewDossierBtn" style="padding:8px 10px;border-radius:8px;border:1px solid #0f766e;background:#f0fdfa;color:#0f766e;font-size:12px;font-weight:600;cursor:pointer;">+ Nouveau partenaire</button>
            <button type="button" data-mode="distance" style="padding:8px 12px;border-radius:8px;border:1px solid #0f172a;background:${d.modeGestion === "distance" ? "#0f172a" : "#fff"};color:${d.modeGestion === "distance" ? "#fff" : "#0f172a"};font-size:12px;cursor:pointer;">À distance</button>
            <button type="button" data-mode="bureau" style="padding:8px 12px;border-radius:8px;border:1px solid #0f172a;background:${d.modeGestion === "bureau" ? "#0f172a" : "#fff"};color:${d.modeGestion === "bureau" ? "#fff" : "#0f172a"};font-size:12px;cursor:pointer;">Bureau Ifangni</button>
          </div>
        </div>

        <!-- Règle financière verrouillée -->
        <p style="margin:12px 0;padding:10px 12px;border-radius:10px;background:#f8fafc;color:#334155;font-size:13px;">
          <strong>Cadre REDMAS :</strong> Capital engagé sur <strong>12 mois</strong> (restitution J+365).
          <strong>Bénéfices versés 1 seule fois à 3 mois (J+90)</strong>, partage <strong>40 % / 60 %</strong> sur bénéfice net validé (hors capital).
        </p>

        <!-- Grille des blocs demandés -->
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;margin-bottom:14px;">
          <div style="border:1px solid #e2e8f0;border-radius:10px;padding:12px;">
            <div style="font-size:12px;font-weight:700;color:#0f172a;margin-bottom:6px;">Mon dossier</div>
            <div style="font-size:12px;color:#334155;line-height:1.5;">
              N° : <strong>${escapeHTML(d.dossierRef)}</strong><br>
              Dépôt : ${escapeHTML(d.dateDepot)}<br>
              Statut : ${escapeHTML(d.statutActuel)}<br>
              Pièces : ${escapeHTML(d.pieces)}<br>
              Obs. : ${escapeHTML(d.observations)}
            </div>
          </div>

          <div style="border:1px solid #e2e8f0;border-radius:10px;padding:12px;">
            <div style="font-size:12px;font-weight:700;color:#0f172a;margin-bottom:6px;">Mon partenariat</div>
            <div style="font-size:12px;color:#334155;line-height:1.5;">
              Contrat : <strong>${escapeHTML(d.contratVersion)}</strong><br>
              Activation (J0) : ${escapeHTML(d.dateActivation || "En attente")}<br>
              Bénéfice unique (J+90) : <strong>${dateJ90}</strong><br>
              Restitution capital (J+365) : <strong>${dateJ365}</strong><br>
              Durée : ${d.dureeMois} mois
            </div>
          </div>

          <div style="border:1px solid #e2e8f0;border-radius:10px;padding:12px;">
            <div style="font-size:12px;font-weight:700;color:#0f172a;margin-bottom:6px;">Notifications</div>
            <ul style="margin:0;padding-left:16px;font-size:12px;color:#334155;line-height:1.5;">
              ${(d.notifications || []).slice(0, 4).map(n => `<li><strong>${escapeHTML(n.date)} :</strong> ${escapeHTML(n.texte)}</li>`).join("")}
            </ul>
          </div>
        </div>

        <!-- Bloc Suivi financier -->
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-bottom:14px;">
          <div style="border:1px solid #e2e8f0;border-radius:10px;padding:10px;">
            <div style="font-size:12px;color:#64748b;">Capital engagé</div>
            <div style="font-weight:700;">${fmtFCFA(d.capitalEngage)}</div>
          </div>
          <div style="border:1px solid #e2e8f0;border-radius:10px;padding:10px;">
            <div style="font-size:12px;color:#64748b;">Capital reçu (validé)</div>
            <div style="font-weight:700;color:#047857;">${fmtFCFA(d.capitalRecu)}</div>
          </div>
          <div style="border:1px solid #e2e8f0;border-radius:10px;padding:10px;">
            <div style="font-size:12px;color:#64748b;">Bénéfice unique (J+90)</div>
            <div style="font-weight:700;">${fmtFCFA(d.beneficeValide)}</div>
            <div style="font-size:11px;color:#475569;">${d.beneficeVerse ? "Versé" : "En attente"}</div>
          </div>
          <div style="border:1px solid #e2e8f0;border-radius:10px;padding:10px;">
            <div style="font-size:12px;color:#64748b;">Preuve dépôt</div>
            <div style="font-weight:700;color:#0f766e;">${escapeHTML(d.preuveStatut)}</div>
          </div>
        </div>

        <!-- Système d'encaissement / preuve à distance -->
        <form id="redmasProofForm" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;background:#f8fafc;padding:12px;border-radius:10px;border:1px solid #e2e8f0;">
          <label style="font-size:12px;color:#334155;">Moyen d'encaissement
            <select id="rmPayMethod" style="width:100%;margin-top:4px;padding:8px;border-radius:8px;border:1px solid #cbd5e1;">
              <option value="mobile_money" ${d.moyenChoisi === "mobile_money" ? "selected" : ""}>Mobile Money</option>
              <option value="virement_bancaire" ${d.moyenChoisi === "virement_bancaire" ? "selected" : ""}>Virement bancaire</option>
              <option value="crypto" ${d.moyenChoisi === "crypto" ? "selected" : ""}>Cryptomonnaie (USDT / autre)</option>
              <option value="carte_visa" ${d.moyenChoisi === "carte_visa" ? "selected" : ""}>Carte Visa / Passerelle</option>
              <option value="autre_systeme" ${d.moyenChoisi === "autre_systeme" ? "selected" : ""}>Autre système validé</option>
            </select>
          </label>
          <label style="font-size:12px;color:#334155;">Date d'activation (J0)
            <input id="rmActivationDate" type="date" value="${escapeHTML(d.dateActivation)}" style="width:100%;margin-top:4px;padding:8px;border-radius:8px;border:1px solid #cbd5e1;">
          </label>
          <label style="font-size:12px;color:#334155;">Référence / Reçu / ID
            <input id="rmRef" type="text" value="${escapeHTML(d.referencePaiement)}" placeholder="Ex. TX-2026-001" style="width:100%;margin-top:4px;padding:8px;border-radius:8px;border:1px solid #cbd5e1;">
          </label>
          <label style="font-size:12px;color:#334155;">TxHash crypto (si applicable)
            <input id="rmTxHash" type="text" value="${escapeHTML(d.txHash)}" placeholder="0x... ou hash TRC-20" style="width:100%;margin-top:4px;padding:8px;border-radius:8px;border:1px solid #cbd5e1;">
          </label>
          <div style="grid-column:1/-1;font-size:12px;color:#475569;">${paymentInfos[d.moyenChoisi] || ""}</div>
          <div style="grid-column:1/-1;display:flex;flex-wrap:wrap;gap:10px;align-items:center;">
            <button type="submit" style="padding:9px 14px;border:0;border-radius:8px;background:#047857;color:#fff;font-weight:600;cursor:pointer;">Soumettre la preuve de dépôt</button>
            <button type="button" id="rmCopyRecapBtn" style="padding:9px 12px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;color:#0f172a;font-size:12px;cursor:pointer;">Copier le récapitulatif</button>
            <span id="rmCopyMsg" style="font-size:12px;color:#047857;"></span>
          </div>
        </form>

        <!-- Mes documents + Contacter REDMAS -->
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;margin-top:14px;">
          <div style="border:1px solid #e2e8f0;border-radius:10px;padding:12px;">
            <div style="font-size:12px;font-weight:700;margin-bottom:6px;">Mes documents</div>
            <ul style="margin:0;padding-left:16px;font-size:12px;color:#334155;line-height:1.6;">
              ${(d.documents || []).map(doc => `<li>${escapeHTML(doc.nom)} — <em>${escapeHTML(doc.etat)}</em></li>`).join("")}
            </ul>
          </div>
          <div style="border:1px solid #e2e8f0;border-radius:10px;padding:12px;">
            <div style="font-size:12px;font-weight:700;margin-bottom:6px;">Contacter REDMAS</div>
            <div style="font-size:12px;color:#334155;line-height:1.6;">
              Bureau : Ifangni (Bénin)<br>
              E-mail officiel : <a href="mailto:redmassolutions@gmail.com">redmassolutions@gmail.com</a><br>
              Réf. à rappeler : <strong>${escapeHTML(d.dossierRef)}</strong>
            </div>
          </div>
        </div>

        <!-- Journal des dépôts -->
        <div style="margin-top:12px;font-size:12px;color:#475569;">
          <strong>Journal des dépôts :</strong>
          ${(d.historique && d.historique.length)
            ? "<ul style='margin:6px 0 0;padding-left:18px;'>" + d.historique.map(h => `<li>${escapeHTML(h.date)} — ${escapeHTML(h.moyen)} (${escapeHTML(h.ref || "sans réf.")}) — <em>${escapeHTML(h.statut)}</em></li>`).join("") + "</ul>"
            : " Aucune preuve enregistrée pour l'instant."}
        </div>
      </section>
    `;

    host.querySelector("#rmDossierSelect")?.addEventListener("change", (e) => {
      localStorage.setItem(ACTIVE_KEY, normalizeRef(e.target.value));
      render();
    });

    host.querySelector("#rmNewDossierBtn")?.addEventListener("click", () => {
      const refInput = prompt("Référence du nouveau partenaire (ex. RDM-PART-2026-J011) :");
      if (!refInput) return;
      const nomInput = prompt("Nom complet du partenaire :") || "PARTENAIRE REDMAS";
      const clean = normalizeRef(refInput);
      const nouveau = loadDossier(clean);
      nouveau.dossierRef = clean;
      nouveau.candidat = nomInput.trim().toUpperCase();
      nouveau.notifications.unshift({
        date: new Date().toISOString().slice(0, 10),
        texte: "Dossier ajouté dans l'espace multi-partenaires."
      });
      saveDossier(nouveau);
      render();
    });

    host.querySelectorAll("[data-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cur = loadDossier(d.dossierRef);
        cur.modeGestion = btn.getAttribute("data-mode");
        saveDossier(cur);
        render();
      });
    });

    const methodSel = host.querySelector("#rmPayMethod");
    methodSel?.addEventListener("change", () => {
      const cur = loadDossier(d.dossierRef);
      cur.moyenChoisi = methodSel.value;
      saveDossier(cur);
      render();
    });

    host.querySelector("#rmCopyRecapBtn")?.addEventListener("click", () => {
      const txt = [
        `REDMAS — ${d.candidat} (${d.dossierRef})`,
        `Capital engagé: ${fmtFCFA(d.capitalEngage)} | Reçu validé: ${fmtFCFA(d.capitalRecu)}`,
        `Règle: 12 mois (J+365) | Bénéfice unique J+90 (${dateJ90})`,
        `Statut preuve: ${d.preuveStatut}`
      ].join("\n");
      navigator.clipboard?.writeText(txt).catch(() => {});
      const msg = host.querySelector("#rmCopyMsg");
      if (msg) msg.textContent = "Récapitulatif copié.";
    });

    host.querySelector("#redmasProofForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const cur = loadDossier(d.dossierRef);
      cur.moyenChoisi = host.querySelector("#rmPayMethod").value;
      cur.dateActivation = host.querySelector("#rmActivationDate").value;
      cur.referencePaiement = host.querySelector("#rmRef").value.trim();
      cur.txHash = host.querySelector("#rmTxHash").value.trim();
      cur.preuveStatut = "En attente de confirmation REDMAS";
      const refTrace = cur.txHash || cur.referencePaiement || "sans réf.";
      cur.historique.unshift({
        date: new Date().toISOString().slice(0, 10),
        moyen: cur.moyenChoisi,
        ref: refTrace,
        statut: cur.preuveStatut
      });
      cur.notifications.unshift({
        date: new Date().toISOString().slice(0, 10),
        texte: `Preuve soumise (${cur.moyenChoisi} • ${refTrace}).`
      });
      saveDossier(cur);
      render();
    });
  }

  // Pont léger pour validation future côté admin (sans casser l'existant)
  window.redmasPartnerBridge = {
    selectDossier(ref) {
      localStorage.setItem(ACTIVE_KEY, normalizeRef(ref));
      render();
    },
    confirmDeposit(ref, montantRecu, beneficeValide, beneficeVerse) {
      const cur = loadDossier(ref);
      cur.capitalRecu = Number(montantRecu) || cur.capitalRecu;
      cur.beneficeValide = Number(beneficeValide) || cur.beneficeValide;
      cur.beneficeVerse = Boolean(beneficeVerse);
      cur.preuveStatut = "Confirmé par REDMAS";
      cur.statutActuel = "Partenariat actif";
      cur.notifications.unshift({
        date: new Date().toISOString().slice(0, 10),
        texte: `Dépôt validé (${fmtFCFA(cur.capitalRecu)}).`
      });
      saveDossier(cur);
      render();
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", render);
  } else {
    render();
  }
})();
