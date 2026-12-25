(function () {
  // === CONFIGURATION OFFICIELLE REDMAS (À REMPLACER PAR TES VRAIES COORDONNÉES) ===
  const REDMAS_CONFIG = {
    tauxUsdtFcfa: 615,
    mobileMoney: {
      operateur: "MTN MoMo / Moov Money (Bénin)",
      numero: "+229 01 40 49 45 56",
      titulaire: "REDMAS SOLUTION"
    },
    banque: {
      nomBanque: "Nom de la banque (ex. BOA / Ecobank / UBA)",
      titulaire: "REDMAS SOLUTION",
      rib: "BJ062 01816 111838739001 27"
    },
    crypto: {
      usdtBep20: "0x712ea361cb1ebe9beaddf81eb19116318604ebcf",
      usdtTron: "TMbxH3DSmPKCNBJwLvtEZnpbAU6oEVg5wo"
    },
    contacts: {
      email: "redmassolutions@gmail.com",
      telephone: "+229 01 97 07 43 61",
      whatsappDigits: "22966052666", // Chiffres uniquement pour wa.me
      facebook: "https://facebook.com/redmas2026",
      messenger: "https://m.me/redmas"
    }
  };

  const ACCOUNTS_PREFIX = "redmas_partner_account_v3_";
  const DOSSIER_PREFIX = "redmas_partner_dossier_v3_";
  const SESSION_KEY = "redmas_partner_session_v3";

  function normMatricule(val) {
    return String(val || "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  }

  function escapeHTML(str) {
    return String(str || "").replace(/[&<>"']/g, (m) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[m]));
  }

  function fmtFCFA(n) {
    return (Number(n) || 0).toLocaleString("fr-FR", { maximumFractionDigits: 0 }) + " FCFA";
  }

  function fmtUSDT(n) {
    return (Number(n) || 0).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " USDT";
  }

  function addDaysISO(isoDate, days) {
    if (!isoDate) return "À définir après activation";
    const d = new Date(isoDate + "T00:00:00");
    if (isNaN(d.getTime())) return "À définir après activation";
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  }

  function getAccount(matricule) {
    try {
      const raw = localStorage.getItem(ACCOUNTS_PREFIX + normMatricule(matricule));
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function saveAccount(acc) {
    const m = normMatricule(acc.matricule);
    acc.matricule = m;
    try { localStorage.setItem(ACCOUNTS_PREFIX + m, JSON.stringify(acc)); } catch (_) {}
  }

  function getDossier(matricule, fallbackName) {
    const m = normMatricule(matricule);
    const def = {
      dossierRef: m,
      candidat: fallbackName || "PARTENAIRE REDMAS",
      statutActuel: "Partenariat actif",
      modeGestion: "distance",
      dateDepot: new Date().toISOString().slice(0, 10),
      dateActivation: "",
      dureeMois: 12,
      capitalEngage: 1000000,
      capitalRecu: 0,
      beneficeValide: 0,
      beneficeVerse: false,
      preuveStatut: "En attente de dépôt",
      moyenChoisi: "mobile_money",
      reseauCrypto: "BEP20",
      montantFcfa: 1000000,
      montantUsdt: Number((1000000 / REDMAS_CONFIG.tauxUsdtFcfa).toFixed(2)),
      expediteur: "",
      dateHeureVirement: "",
      referencePaiement: "",
      txHash: "",
      noteSignalement: "",
      historique: [],
      notifications: [
        { date: new Date().toISOString().slice(0, 10), texte: "Bienvenue sur votre espace partenaire sécurisé." }
      ]
    };
    try {
      const raw = localStorage.getItem(DOSSIER_PREFIX + m);
      return raw ? Object.assign({}, def, JSON.parse(raw)) : def;
    } catch (_) {
      return def;
    }
  }

  function saveDossier(d) {
    const m = normMatricule(d.dossierRef);
    d.dossierRef = m;
    try { localStorage.setItem(DOSSIER_PREFIX + m, JSON.stringify(d)); } catch (_) {}
  }

  function getSession() {
    return localStorage.getItem(SESSION_KEY) || "";
  }

  function setSession(matricule) {
    if (matricule) localStorage.setItem(SESSION_KEY, normMatricule(matricule));
    else localStorage.removeItem(SESSION_KEY);
  }

  function bindCopyButtons(root) {
    root.querySelectorAll("[data-copy]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const val = btn.getAttribute("data-copy") || "";
        navigator.clipboard?.writeText(val).catch(() => {});
        const old = btn.textContent;
        btn.textContent = "Copié !";
        setTimeout(() => { btn.textContent = old; }, 1200);
      });
    });
  }

  function buildSignalText(d) {
    const ref = d.txHash || d.referencePaiement || "Non précisée";
    const canal = d.moyenChoisi === "crypto" ? `Crypto USDT (${d.reseauCrypto || "BEP20/TRON"})` : d.moyenChoisi;
    return [
      "Bonjour REDMAS, je signale que mon virement / dépôt est effectué.",
      `Matricule : ${d.dossierRef}`,
      `Partenaire : ${d.candidat}`,
      `Canal : ${canal}`,
      `Montant : ${fmtFCFA(d.montantFcfa)} / ${fmtUSDT(d.montantUsdt)}`,
      `Expéditeur : ${d.expediteur || "Non précisé"}`,
      `Date/Heure : ${d.dateHeureVirement || "Non précisée"}`,
      `Référence / TxHash : ${ref}`,
      d.noteSignalement ? `Note : ${d.noteSignalement}` : ""
    ].filter(Boolean).join("\n");
  }

  // === VUE 1 : CONNEXION / CRÉATION DE COMPTE (AVEC ŒIL OBSERVATEUR) ===
  function renderAuth(host, activeTab = "login", msg = "", isError = false) {
    host.innerHTML = `
      <section style="max-width:460px;margin:0 auto;border:1px solid #cbd5e1;border-radius:14px;padding:20px;background:#fff;font-family:system-ui,sans-serif;color:#0f172a;">
        <div style="font-size:12px;font-weight:700;color:#0f766e;text-transform:uppercase;">Espace Partenaire REDMAS</div>
        <h3 style="margin:6px 0 12px;">${activeTab === "login" ? "Connexion partenaire" : "Créer mon compte partenaire"}</h3>

        <div style="display:flex;gap:8px;margin-bottom:14px;">
          <button type="button" id="rmTabLogin" style="flex:1;padding:9px;border-radius:8px;border:1px solid #0f172a;background:${activeTab === "login" ? "#0f172a" : "#fff"};color:${activeTab === "login" ? "#fff" : "#0f172a"};font-weight:600;cursor:pointer;">Se connecter</button>
          <button type="button" id="rmTabRegister" style="flex:1;padding:9px;border-radius:8px;border:1px solid #0f172a;background:${activeTab === "register" ? "#0f172a" : "#fff"};color:${activeTab === "register" ? "#fff" : "#0f172a"};font-weight:600;cursor:pointer;">Créer un compte</button>
        </div>

        ${msg ? `<div style="margin-bottom:12px;padding:9px 12px;border-radius:8px;font-size:13px;background:${isError ? "#fef2f2" : "#f0fdf4"};color:${isError ? "#991b1b" : "#166534"};border:1px solid ${isError ? "#fecaca" : "#bbf7d0"};">${escapeHTML(msg)}</div>` : ""}

        <form id="rmAuthForm" style="display:grid;gap:12px;">
          ${activeTab === "register" ? `
            <label style="font-size:13px;color:#334155;">Nom complet
              <input id="rmAuthName" type="text" required placeholder="Ex. DJEGUEDE LAURENT" style="width:100%;box-sizing:border-box;margin-top:4px;padding:10px;border-radius:8px;border:1px solid #cbd5e1;">
            </label>
          ` : ""}

          <label style="font-size:13px;color:#334155;">Matricule partenaire
            <input id="rmAuthMatricule" type="text" required placeholder="Ex. RDM-PART-2026-J010" style="width:100%;box-sizing:border-box;margin-top:4px;padding:10px;border-radius:8px;border:1px solid #cbd5e1;text-transform:uppercase;">
          </label>

          <label style="font-size:13px;color:#334155;">Mot de passe
            <div style="position:relative;margin-top:4px;">
              <input id="rmAuthPassword" type="password" required placeholder="Votre mot de passe" style="width:100%;box-sizing:border-box;padding:10px 44px 10px 10px;border-radius:8px;border:1px solid #cbd5e1;">
              <button type="button" id="rmTogglePwd" aria-label="Afficher ou masquer le mot de passe" title="Voir le mot de passe" style="position:absolute;right:6px;top:50%;transform:translateY(-50%);border:0;background:transparent;cursor:pointer;font-size:18px;padding:4px;">👁️</button>
            </div>
          </label>

          <button type="submit" style="padding:11px;border:0;border-radius:8px;background:#047857;color:#fff;font-weight:700;cursor:pointer;">
            ${activeTab === "login" ? "Accéder à mon espace" : "Créer mon compte et accéder"}
          </button>
        </form>
        <p style="margin:12px 0 0;font-size:12px;color:#64748b;">
          Première visite ? Cliquez sur <strong>Créer un compte</strong> avec votre matricule REDMAS et choisissez votre mot de passe.
        </p>
      </section>
    `;

    host.querySelector("#rmTabLogin")?.addEventListener("click", () => renderAuth(host, "login"));
    host.querySelector("#rmTabRegister")?.addEventListener("click", () => renderAuth(host, "register"));

    const pwdInput = host.querySelector("#rmAuthPassword");
    const toggleBtn = host.querySelector("#rmTogglePwd");
    toggleBtn?.addEventListener("click", () => {
      const hidden = pwdInput.type === "password";
      pwdInput.type = hidden ? "text" : "password";
      toggleBtn.textContent = hidden ? "🙈" : "👁️";
    });

    host.querySelector("#rmAuthForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const matricule = normMatricule(host.querySelector("#rmAuthMatricule").value);
      const password = host.querySelector("#rmAuthPassword").value;

      if (!matricule || !password) {
        renderAuth(host, activeTab, "Veuillez renseigner le matricule et le mot de passe.", true);
        return;
      }

      if (activeTab === "register") {
        const nom = (host.querySelector("#rmAuthName")?.value || "PARTENAIRE REDMAS").trim().toUpperCase();
        if (getAccount(matricule)) {
          renderAuth(host, "login", "Ce matricule possède déjà un compte. Connectez-vous.", true);
          return;
        }
        saveAccount({ matricule, nom, password, createdAt: new Date().toISOString().slice(0, 10) });
        const d = getDossier(matricule, nom);
        d.candidat = nom;
        saveDossier(d);
        setSession(matricule);
        renderDashboard(host, matricule);
      } else {
        const acc = getAccount(matricule);
        if (!acc) {
          renderAuth(host, "register", "Aucun compte trouvé pour ce matricule. Créez d'abord votre compte.", true);
          return;
        }
        if (acc.password !== password) {
          renderAuth(host, "login", "Mot de passe incorrect. Vérifiez avec l'œil 👁️.", true);
          return;
        }
        setSession(matricule);
        renderDashboard(host, matricule);
      }
    });
  }

  // === VUE 2 : TABLEAU DE BORD PARTENAIRE ===
  function renderDashboard(host, matricule, feedbackMsg = "") {
    const acc = getAccount(matricule);
    const d = getDossier(matricule, acc?.nom);
    const dateJ90 = addDaysISO(d.dateActivation, 90);
    const dateJ365 = addDaysISO(d.dateActivation, 365);

    const signalText = buildSignalText(d);
    const waUrl = `https://wa.me/${encodeURIComponent(REDMAS_CONFIG.contacts.whatsappDigits)}?text=${encodeURIComponent(signalText)}`;
    const mailUrl = `mailto:${encodeURIComponent(REDMAS_CONFIG.contacts.email)}?subject=${encodeURIComponent("Preuve de virement REDMAS — " + d.dossierRef)}&body=${encodeURIComponent(signalText)}`;

    const paymentDetailsHTML = {
      mobile_money: `
        <div style="border:1px solid #bae6fd;background:#f0f9ff;padding:12px;border-radius:10px;font-size:13px;">
          <strong>Dépôt Mobile Money (${escapeHTML(REDMAS_CONFIG.mobileMoney.operateur)})</strong><br>
          Numéro officiel : <strong style="font-size:15px;">${escapeHTML(REDMAS_CONFIG.mobileMoney.numero)}</strong>
          <button type="button" data-copy="${escapeHTML(REDMAS_CONFIG.mobileMoney.numero)}" style="margin-left:8px;padding:3px 8px;border-radius:6px;border:1px solid #0284c7;background:#fff;color:#0284c7;cursor:pointer;font-size:12px;">Copier</button><br>
          Titulaire : ${escapeHTML(REDMAS_CONFIG.mobileMoney.titulaire)}
        </div>
      `,
      virement_bancaire: `
        <div style="border:1px solid #cbd5e1;background:#f8fafc;padding:12px;border-radius:10px;font-size:13px;">
          <strong>Virement bancaire — ${escapeHTML(REDMAS_CONFIG.banque.nomBanque)}</strong><br>
          Titulaire : ${escapeHTML(REDMAS_CONFIG.banque.titulaire)}<br>
          Compte / RIB : <strong>${escapeHTML(REDMAS_CONFIG.banque.rib)}</strong>
          <button type="button" data-copy="${escapeHTML(REDMAS_CONFIG.banque.rib)}" style="margin-left:8px;padding:3px 8px;border-radius:6px;border:1px solid #0f172a;background:#fff;color:#0f172a;cursor:pointer;font-size:12px;">Copier</button>
        </div>
      `,
      crypto: `
        <div style="border:1px solid #fde68a;background:#fffbeb;padding:12px;border-radius:10px;font-size:13px;display:grid;gap:8px;">
          <div><strong>1) Adresse USDT (réseau BEP20 / BSC) :</strong><br>
            <code style="word-break:break-all;font-size:12px;">${escapeHTML(REDMAS_CONFIG.crypto.usdtBep20)}</code>
            <button type="button" data-copy="${escapeHTML(REDMAS_CONFIG.crypto.usdtBep20)}" style="margin-left:6px;padding:3px 8px;border-radius:6px;border:1px solid #b45309;background:#fff;color:#b45309;cursor:pointer;font-size:12px;">Copier</button>
          </div>
          <div><strong>2) Adresse USDT (réseau TRON / TRC-20) :</strong><br>
            <code style="word-break:break-all;font-size:12px;">${escapeHTML(REDMAS_CONFIG.crypto.usdtTron)}</code>
            <button type="button" data-copy="${escapeHTML(REDMAS_CONFIG.crypto.usdtTron)}" style="margin-left:6px;padding:3px 8px;border-radius:6px;border:1px solid #b45309;background:#fff;color:#b45309;cursor:pointer;font-size:12px;">Copier</button>
          </div>
        </div>
      `,
      autre_moyen: `
        <div style="border:1px solid #bbf7d0;background:#f0fdf4;padding:12px;border-radius:10px;font-size:13px;">
          <strong>Autres moyens & assistance directe REDMAS :</strong>
          <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;">
            <a href="${mailUrl}" style="padding:7px 11px;border-radius:8px;background:#0f172a;color:#fff;text-decoration:none;font-size:12px;">E-mail</a>
            <a href="tel:${escapeHTML(REDMAS_CONFIG.contacts.telephone.replace(/\s+/g, ""))}" style="padding:7px 11px;border-radius:8px;background:#0369a1;color:#fff;text-decoration:none;font-size:12px;">Téléphone</a>
            <a href="${waUrl}" target="_blank" rel="noopener" style="padding:7px 11px;border-radius:8px;background:#16a34a;color:#fff;text-decoration:none;font-size:12px;">WhatsApp</a>
            <a href="${escapeHTML(REDMAS_CONFIG.contacts.facebook)}" target="_blank" rel="noopener" style="padding:7px 11px;border-radius:8px;background:#1d4ed8;color:#fff;text-decoration:none;font-size:12px;">Facebook</a>
            <a href="${escapeHTML(REDMAS_CONFIG.contacts.messenger)}" target="_blank" rel="noopener" style="padding:7px 11px;border-radius:8px;background:#2563eb;color:#fff;text-decoration:none;font-size:12px;">Messenger</a>
          </div>
        </div>
      `
    };

    host.innerHTML = `
      <section style="border:1px solid #cbd5e1;border-radius:14px;padding:18px;background:#fff;font-family:system-ui,sans-serif;color:#0f172a;">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px;align-items:center;border-bottom:1px solid #e2e8f0;padding-bottom:12px;">
          <div>
            <div style="font-size:12px;font-weight:700;color:#0f766e;text-transform:uppercase;">Tableau de bord partenaire REDMAS</div>
            <h3 style="margin:4px 0 0;">${escapeHTML(d.candidat)} • <span style="color:#0f766e;">${escapeHTML(d.dossierRef)}</span></h3>
            <div style="font-size:12px;color:#475569;">Statut : <strong>${escapeHTML(d.statutActuel)}</strong></div>
          </div>
          <button type="button" id="rmLogoutBtn" style="padding:8px 12px;border-radius:8px;border:1px solid #dc2626;background:#fef2f2;color:#b91c1c;font-weight:600;cursor:pointer;font-size:12px;">Déconnexion</button>
        </div>

        ${feedbackMsg ? `<div style="margin:12px 0;padding:10px 12px;border-radius:10px;background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;font-size:13px;">${escapeHTML(feedbackMsg)}</div>` : ""}

        <p style="margin:12px 0;padding:10px 12px;border-radius:10px;background:#f8fafc;color:#334155;font-size:13px;">
          <strong>Règle contractuelle :</strong> Capital engagé sur <strong>12 mois</strong> (restitution J+365 : <strong>${dateJ365}</strong>).
          <strong>Bénéfices versés 1 seule fois à 3 mois (J+90 : ${dateJ90})</strong>, partage <strong>40 % / 60 %</strong> sur bénéfice net validé (hors capital).
        </p>

        <!-- Cartes de suivi -->
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-bottom:14px;">
          <div style="border:1px solid #e2e8f0;border-radius:10px;padding:10px;"><div style="font-size:12px;color:#64748b;">Capital engagé</div><div style="font-weight:700;">${fmtFCFA(d.capitalEngage)}</div></div>
          <div style="border:1px solid #e2e8f0;border-radius:10px;padding:10px;"><div style="font-size:12px;color:#64748b;">Capital reçu (validé)</div><div style="font-weight:700;color:#047857;">${fmtFCFA(d.capitalRecu)}</div></div>
          <div style="border:1px solid #e2e8f0;border-radius:10px;padding:10px;"><div style="font-size:12px;color:#64748b;">Bénéfice unique (J+90)</div><div style="font-weight:700;">${fmtFCFA(d.beneficeValide)}</div><div style="font-size:11px;color:#475569;">${d.beneficeVerse ? "Versé" : "En attente"}</div></div>
          <div style="border:1px solid #e2e8f0;border-radius:10px;padding:10px;"><div style="font-size:12px;color:#64748b;">Preuve dépôt</div><div style="font-weight:700;color:#0f766e;">${escapeHTML(d.preuveStatut)}</div></div>
        </div>

        <!-- Convertisseur automatique FCFA <-> USDT -->
        <div style="border:1px solid #cbd5e1;border-radius:10px;padding:12px;margin-bottom:14px;background:#f8fafc;">
          <div style="font-size:13px;font-weight:700;margin-bottom:8px;">Calculateur automatique FCFA ⇄ Crypto (1 USDT = ${REDMAS_CONFIG.tauxUsdtFcfa} FCFA)</div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;">
            <label style="font-size:12px;color:#334155;">Montant en FCFA
              <input id="rmCalcFcfa" type="number" min="0" step="100" value="${d.montantFcfa}" style="width:100%;box-sizing:border-box;margin-top:4px;padding:8px;border-radius:8px;border:1px solid #cbd5e1;">
            </label>
            <label style="font-size:12px;color:#334155;">Équivalent en USDT (Crypto)
              <input id="rmCalcUsdt" type="number" min="0" step="0.01" value="${d.montantUsdt}" style="width:100%;box-sizing:border-box;margin-top:4px;padding:8px;border-radius:8px;border:1px solid #cbd5e1;">
            </label>
          </div>
          <div id="rmCalcSummary" style="font-size:12px;color:#475569;margin-top:6px;">
            ${fmtFCFA(d.montantFcfa)} ≈ <strong>${fmtUSDT(d.montantUsdt)}</strong>
          </div>
        </div>

             <!-- Formulaire de dépôt + Preuves essentielles -->
        <form id="rmProofForm" style="display:grid;gap:10px;border:1px solid #e2e8f0;border-radius:12px;padding:14px;background:#ffffff;">
          <div style="font-size:14px;font-weight:700;">1. Coordonnées de dépôt & Preuves essentielles du virement</div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;">
            <label style="font-size:12px;color:#334155;">Moyen de dépôt
              <select id="rmPayMethod" style="width:100%;box-sizing:border-box;margin-top:4px;padding:9px;border-radius:8px;border:1px solid #cbd5e1;">
                <option value="mobile_money" ${d.moyenChoisi === "mobile_money" ? "selected" : ""}>Mobile Money</option>
                <option value="virement_bancaire" ${d.moyenChoisi === "virement_bancaire" ? "selected" : ""}>Virement bancaire</option>
                <option value="crypto" ${d.moyenChoisi === "crypto" ? "selected" : ""}>Cryptomonnaie (USDT BEP20 & TRON)</option>
                <option value="autre_moyen" ${d.moyenChoisi === "autre_moyen" ? "selected" : ""}>Autre moyen (E-mail, Tél, WhatsApp, FB, Messenger)</option>
              </select>
            </label>

            <label style="font-size:12px;color:#334155;">Réseau crypto utilisé (si USDT)
              <select id="rmCryptoNet" style="width:100%;box-sizing:border-box;margin-top:4px;padding:9px;border-radius:8px;border:1px solid #cbd5e1;">
                <option value="BEP20" ${d.reseauCrypto === "BEP20" ? "selected" : ""}>USDT BEP20 (BSC)</option>
                <option value="TRON" ${d.reseauCrypto === "TRON" ? "selected" : ""}>USDT TRON (TRC-20)</option>
              </select>
            </label>
          </div>

          ${paymentDetailsHTML[d.moyenChoisi] || ""}

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;">
            <label style="font-size:12px;color:#334155;">Titulaire / Numéro expéditeur *
              <input id="rmExpediteur" type="text" required value="${escapeHTML(d.expediteur)}" placeholder="Ex. DJEGUEDE LAURENT / +229..." style="width:100%;box-sizing:border-box;margin-top:4px;padding:8px;border-radius:8px;border:1px solid #cbd5e1;">
            </label>
            <label style="font-size:12px;color:#334155;">Date & heure du virement *
              <input id="rmDateHeure" type="datetime-local" required value="${escapeHTML(d.dateHeureVirement)}" style="width:100%;box-sizing:border-box;margin-top:4px;padding:8px;border-radius:8px;border:1px solid #cbd5e1;">
            </label>
            <label style="font-size:12px;color:#334155;">Référence / ID reçu bancaire ou MoMo
              <input id="rmRef" type="text" value="${escapeHTML(d.referencePaiement)}" placeholder="Ex. VIR-2026-889" style="width:100%;box-sizing:border-box;margin-top:4px;padding:8px;border-radius:8px;border:1px solid #cbd5e1;">
            </label>
            <label style="font-size:12px;color:#334155;">TxHash crypto (obligatoire si USDT)
              <input id="rmTxHash" type="text" value="${escapeHTML(d.txHash)}" placeholder="Hash BEP20 (0x...) ou TRON" style="width:100%;box-sizing:border-box;margin-top:4px;padding:8px;border-radius:8px;border:1px solid #cbd5e1;">
            </label>
          </div>

          <label style="font-size:12px;color:#334155;">Capture d'écran ou photo du reçu (preuve visuelle)
            <input id="rmProofFile" type="file" accept="image/*" style="width:100%;box-sizing:border-box;margin-top:4px;padding:7px;border-radius:8px;border:1px solid #cbd5e1;background:#f8fafc;">
          </label>

          <label style="font-size:12px;color:#334155;">Message / précision pour l'équipe REDMAS
            <input id="rmNote" type="text" value="${escapeHTML(d.noteSignalement)}" placeholder="Ex. Virement effectué ce matin, merci de vérifier." style="width:100%;box-sizing:border-box;margin-top:4px;padding:8px;border-radius:8px;border:1px solid #cbd5e1;">
          </label>

          <button type="submit" style="padding:11px 14px;border:0;border-radius:8px;background:#047857;color:#fff;font-weight:700;cursor:pointer;">Envoyer et enregistrer la preuve de virement</button>
        </form>

        <!-- Bloc 2 : Signaler que le virement est fait -->
        <div style="margin-top:14px;border:1px solid #cbd5e1;border-radius:12px;padding:14px;background:#f8fafc;">
          <div style="font-size:14px;font-weight:700;margin-bottom:6px;">2. Signaler à REDMAS que le virement est fait</div>
          <div style="font-size:12px;color:#475569;margin-bottom:10px;">
            Utilisez un canal officiel ci-dessous pour transmettre immédiatement votre signalement (avec votre matricule et référence).
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            <a href="${waUrl}" target="_blank" rel="noopener" style="padding:9px 13px;border-radius:8px;background:#16a34a;color:#fff;text-decoration:none;font-size:12px;font-weight:600;">Signaler sur WhatsApp</a>
            <a href="${mailUrl}" style="padding:9px 13px;border-radius:8px;background:#0f172a;color:#fff;text-decoration:none;font-size:12px;font-weight:600;">Signaler par E-mail</a>
            <a href="tel:${escapeHTML(REDMAS_CONFIG.contacts.telephone.replace(/\s+/g, ""))}" style="padding:9px 13px;border-radius:8px;background:#0369a1;color:#fff;text-decoration:none;font-size:12px;font-weight:600;">Appeler REDMAS</a>
            <a href="${escapeHTML(REDMAS_CONFIG.contacts.facebook)}" target="_blank" rel="noopener" style="padding:9px 13px;border-radius:8px;background:#1d4ed8;color:#fff;text-decoration:none;font-size:12px;font-weight:600;">Facebook</a>
            <a href="${escapeHTML(REDMAS_CONFIG.contacts.messenger)}" target="_blank" rel="noopener" style="padding:9px 13px;border-radius:8px;background:#2563eb;color:#fff;text-decoration:none;font-size:12px;font-weight:600;">Messenger</a>
          </div>
        </div>

        <!-- Journal des preuves -->
        <div style="margin-top:14px;font-size:12px;color:#475569;">
          <strong>Journal des preuves de virement :</strong>
          ${d.historique.length
            ? "<ul style='margin:6px 0 0;padding-left:18px;display:grid;gap:8px;'>" + d.historique.map(h => `
                <li>
                  <div><strong>${escapeHTML(h.date)}</strong> — ${escapeHTML(h.moyen)} — ${escapeHTML(h.montant)} — Réf./TxHash : <code>${escapeHTML(h.ref || "sans réf.")}</code> — <em>${escapeHTML(h.statut)}</em></div>
                  <div style="color:#64748b;">Expéditeur : ${escapeHTML(h.expediteur || "-")} • Date virement : ${escapeHTML(h.dateHeureVirement || "-")} • Fichier : ${escapeHTML(h.fichierNom || "aucun")}</div>
                  ${h.previewUrl ? `<img src="${h.previewUrl}" alt="Preuve de virement" style="margin-top:4px;max-width:220px;border-radius:8px;border:1px solid #cbd5e1;">` : ""}
                </li>
              `).join("") + "</ul>"
            : " Aucune preuve enregistrée pour l'instant."}
        </div>
      </section>
    `;

    bindCopyButtons(host);

    host.querySelector("#rmLogoutBtn")?.addEventListener("click", () => {
      setSession("");
      renderAuth(host, "login", "Vous êtes déconnecté.", false);
    });

    const fcfaIn = host.querySelector("#rmCalcFcfa");
    const usdtIn = host.querySelector("#rmCalcUsdt");
    const calcSum = host.querySelector("#rmCalcSummary");

    fcfaIn?.addEventListener("input", () => {
      const f = Number(fcfaIn.value) || 0;
      const u = f / REDMAS_CONFIG.tauxUsdtFcfa;
      usdtIn.value = f ? u.toFixed(2) : "";
      if (calcSum) calcSum.innerHTML = `${fmtFCFA(f)} ≈ <strong>${fmtUSDT(u)}</strong>`;
    });

    usdtIn?.addEventListener("input", () => {
      const u = Number(usdtIn.value) || 0;
      const f = Math.round(u * REDMAS_CONFIG.tauxUsdtFcfa);
      fcfaIn.value = u ? f : "";
      if (calcSum) calcSum.innerHTML = `${fmtUSDT(u)} ≈ <strong>${fmtFCFA(f)}</strong>`;
    });

    host.querySelector("#rmPayMethod")?.addEventListener("change", (e) => {
      const cur = getDossier(matricule, acc?.nom);
      cur.moyenChoisi = e.target.value;
      cur.reseauCrypto = host.querySelector("#rmCryptoNet")?.value || cur.reseauCrypto;
      cur.montantFcfa = Number(fcfaIn?.value) || cur.montantFcfa;
      cur.montantUsdt = Number(usdtIn?.value) || cur.montantUsdt;
      saveDossier(cur);
      renderDashboard(host, matricule);
    });

    host.querySelector("#rmCryptoNet")?.addEventListener("change", (e) => {
      const cur = getDossier(matricule, acc?.nom);
      cur.reseauCrypto = e.target.value;
      saveDossier(cur);
      renderDashboard(host, matricule);
    });

    host.querySelector("#rmProofForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const cur = getDossier(matricule, acc?.nom);
      cur.moyenChoisi = host.querySelector("#rmPayMethod").value;
      cur.reseauCrypto = host.querySelector("#rmCryptoNet")?.value || "BEP20";
      cur.montantFcfa = Number(fcfaIn?.value) || 0;
      cur.montantUsdt = Number(usdtIn?.value) || 0;
      cur.expediteur = host.querySelector("#rmExpediteur").value.trim();
      cur.dateHeureVirement = host.querySelector("#rmDateHeure").value.trim();
      cur.referencePaiement = host.querySelector("#rmRef").value.trim();
      cur.txHash = host.querySelector("#rmTxHash").value.trim();
      cur.noteSignalement = host.querySelector("#rmNote").value.trim();

      if (cur.moyenChoisi === "crypto" && !cur.txHash) {
        renderDashboard(host, matricule, "Pour un virement crypto USDT, veuillez renseigner le TxHash.");
        return;
      }
      if (cur.moyenChoisi !== "crypto" && !cur.referencePaiement && !cur.txHash) {
        renderDashboard(host, matricule, "Veuillez indiquer la référence / ID du reçu de virement.");
        return;
      }

      const fileInput = host.querySelector("#rmProofFile");
      const file = fileInput?.files?.[0];

      const commitEntry = (previewUrl) => {
        cur.preuveStatut = "Preuve envoyée — En attente de confirmation";
        cur.historique.unshift({
          date: new Date().toISOString().slice(0, 10),
          moyen: cur.moyenChoisi === "crypto" ? `crypto (${cur.reseauCrypto})` : cur.moyenChoisi,
          montant: `${fmtFCFA(cur.montantFcfa)} / ${fmtUSDT(cur.montantUsdt)}`,
          expediteur: cur.expediteur,
          dateHeureVirement: cur.dateHeureVirement,
          ref: cur.txHash || cur.referencePaiement,
          fichierNom: file ? file.name : "",
          previewUrl: previewUrl || "",
          statut: cur.preuveStatut
        });
        saveDossier(cur);
        renderDashboard(host, matricule, "Preuve enregistrée. Vous pouvez maintenant cliquer sur « Signaler sur WhatsApp » ou « Signaler par E-mail ».");
      };

      if (file && file.size <= 1500000) {
        const reader = new FileReader();
        reader.onload = () => commitEntry(typeof reader.result === "string" ? reader.result : "");
        reader.onerror = () => commitEntry("");
        reader.readAsDataURL(file);
      } else {
        commitEntry("");
      }
    });
  }

  function init() {
    const host = document.getElementById("redmasPartnerRemoteSpace") || document.querySelector("main");
    if (!host) return;
    const sessionMatricule = getSession();
    if (sessionMatricule && getAccount(sessionMatricule)) {
      renderDashboard(host, sessionMatricule);
    } else {
      renderAuth(host, "login");
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
