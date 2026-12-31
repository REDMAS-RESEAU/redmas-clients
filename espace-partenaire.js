(function () {
  // === CONFIGURATION OFFICIELLE REDMAS ===
  const REDMAS_CONFIG = {
    tauxUsdtFcfa: 615,
    codesAutorises: [],
    mobileMoney: {
      operateur: "CELTIS MoMo / Moov Money (Bénin)",
      numero: "+229 01 40 49 45 56",
      titulaire: "DJEGUEDE LAURENT"
    },
    banque: {
      nomBanque: "Banque REDMAS (UEMOA)",
      titulaire: "DJEGUEDE LAURENT",
      rib: "BJ062 01816 111838739001 27"
    },
    crypto: {
      usdtBep20: "0x712ea361cb1ebe9beaddf81eb19116318604ebcf",
      usdtTron: "TMbxH3DSmPKCNBJwLvtEZnpbAU6oEVg5wo"
    },
    contacts: {
      email: "redmassolutions@gmail.com",
      telephone: "+229 01 97 07 43 61",
      whatsappDigits: "22966052666",
      facebook: "https://facebook.com/redmas2026",
      messenger: "https://m.me/redmas"
    }
  };

  const ACCOUNTS_PREFIX = "redmas_partner_acc_v4_";
  const DOSSIER_PREFIX = "redmas_partner_dos_v4_";
  const SESSION_KEY = "redmas_partner_sess_v4";

  let countdownInterval = null;

  function normNameKey(val) {
    return String(val || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "");
  }

  function normCode(val) {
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
    const parts = String(isoDate).slice(0, 10).split("-").map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return "À définir après activation";
    const d = new Date(parts[0], parts[1] - 1, parts[2] + Number(days || 0));
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }
  function getAccountByName(fullName) {
    const key = normNameKey(fullName);
    if (!key) return null;
    try {
      const raw = localStorage.getItem(ACCOUNTS_PREFIX + key);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function saveAccount(acc) {
    const key = normNameKey(acc.nomComplet);
    acc.key = key;
    try { localStorage.setItem(ACCOUNTS_PREFIX + key, JSON.stringify(acc)); } catch (_) {}
  }

  function getDossier(accountKey, fullName) {
    const def = {
      accountKey,
      candidat: fullName || "PARTENAIRE REDMAS",
      matriculeDebloque: "",
      statutActuel: "Compte actif — Code dépôt requis",
      modeGestion: "distance",
      dateDepot: new Date().toISOString().slice(0, 10),
      dateActivation: "",
      echeanceJ365: "",
      beneficeConfirme: false,
      dateConfirmationBenefice: "",
      dureeMois: 12,
      capitalEngage: 1000000,
      capitalRecu: 0,
      depotConfirme: false,
      beneficeValide: 0,
      beneficeVerse: false,
      preuveStatut: "En attente de code & dépôt",
      moyenChoisi: "mobile_money",
      reseauCrypto: "BEP20",
      montantFcfa: 1000000,
      montantUsdt: Number((1000000 / REDMAS_CONFIG.tauxUsdtFcfa).toFixed(2)),
      expediteur: "",
      dateHeureVirement: "",
      referencePaiement: "",
      txHash: "",
      noteSignalement: "",
      payoutMethod: "mobile_money",
      payoutTitulaire: "",
      payoutDetails: "",
      capitalRestitue: false,
      historique: [],
      notifications: [
        { date: new Date().toISOString().slice(0, 10), texte: "Compte créé. Saisissez votre code matricule pour afficher les coordonnées de dépôt." }
      ]
    };
    try {
      const raw = localStorage.getItem(DOSSIER_PREFIX + accountKey);
      return raw ? Object.assign({}, def, JSON.parse(raw)) : def;
    } catch (_) {
      return def;
    }
  }

  function saveDossier(d) {
    try { localStorage.setItem(DOSSIER_PREFIX + d.accountKey, JSON.stringify(d)); } catch (_) {}
  }

  function findAccountKeyByCode(code) {
    const target = normCode(code);
    if (!target) return "";
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(DOSSIER_PREFIX)) {
        try {
          const obj = JSON.parse(localStorage.getItem(k) || "{}");
          if (normCode(obj.matriculeDebloque) === target) {
            return obj.accountKey || k.slice(DOSSIER_PREFIX.length);
          }
        } catch (_) {}
      }
    }
    return "";
  }

  function getSession() {
    return localStorage.getItem(SESSION_KEY) || "";
  }

  function setSession(key) {
    if (key) localStorage.setItem(SESSION_KEY, key);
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
      `Partenaire : ${d.candidat}`,
      `Code / Matricule : ${d.matriculeDebloque || "Non renseigné"}`,
      `Canal : ${canal}`,
      `Montant : ${fmtFCFA(d.montantFcfa)} / ${fmtUSDT(d.montantUsdt)}`,
      `Expéditeur : ${d.expediteur || "Non précisé"}`,
      `Date/Heure : ${d.dateHeureVirement || "Non précisée"}`,
      `Référence / TxHash : ${ref}`,
      d.noteSignalement ? `Note : ${d.noteSignalement}` : ""
    ].filter(Boolean).join("\n");
  }

  function formatCountdown(ms) {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const jours = Math.floor(totalSec / 86400);
    const heures = Math.floor((totalSec % 86400) / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    return `${jours}j ${String(heures).padStart(2, "0")}h ${String(mins).padStart(2, "0")}m ${String(secs).padStart(2, "0")}s`;
  }

  function startCountdown(host, d) {
    if (countdownInterval) {
      clearInterval(countdownInterval);
      countdownInterval = null;
    }

    const el90 = host.querySelector("#rmCountdown90");
    const el365 = host.querySelector("#rmCountdown365");
    if (!el90 && !el365) return;

    const baseDate = d.dateActivation || d.dateConfirmationBenefice;
    const isActive = Boolean(d.depotConfirme || d.beneficeConfirme) && Boolean(baseDate);

    if (!isActive) {
      if (el90) el90.textContent = "Décompte J+90 actif après confirmation admin";
      if (el365) el365.textContent = "Décompte 1 an (J+365) actif après confirmation admin";
      return;
    }

    const startMs = new Date(baseDate + (baseDate.length === 10 ? "T00:00:00" : "")).getTime();
    if (isNaN(startMs)) {
      if (el90) el90.textContent = "Date de confirmation invalide";
      if (el365) el365.textContent = "Date de confirmation invalide";
      return;
    }

    const target90 = startMs + 90 * 86400000;
    const target365 = d.echeanceJ365
      ? new Date(d.echeanceJ365 + (d.echeanceJ365.length === 10 ? "T00:00:00" : "")).getTime()
      : startMs + 365 * 86400000;

    function tick() {
      const now = Date.now();
      if (el90) {
        const diff90 = target90 - now;
        el90.textContent = diff90 <= 0
          ? (d.beneficeVerse ? "Bénéfice J+90 versé" : "Échéance J+90 atteinte")
          : `J+90 : ${formatCountdown(diff90)}`;
      }
      if (el365) {
        const diff365 = target365 - now;
        el365.textContent = diff365 <= 0
          ? (d.capitalRestitue ? "Capital restitué (J+365)" : "Échéance 1 an atteinte")
          : `1 an (J+365) : ${formatCountdown(diff365)}`;
      }
    }

    tick();
    countdownInterval = setInterval(tick, 1000);
  }

  function renderAuth(host, activeTab = "register", msg = "", isError = false) {
    if (countdownInterval) {
      clearInterval(countdownInterval);
      countdownInterval = null;
    }
    host.innerHTML = `
      <section style="max-width:460px;margin:0 auto;border:1px solid #cbd5e1;border-radius:14px;padding:20px;background:#fff;font-family:system-ui,sans-serif;color:#0f172a;">
        <div style="font-size:12px;font-weight:700;color:#0f766e;text-transform:uppercase;">Espace Partenaire REDMAS</div>
        <h3 style="margin:6px 0 12px;">${activeTab === "register" ? "Créer mon compte partenaire" : "Connexion partenaire"}</h3>

        <div style="display:flex;gap:8px;margin-bottom:14px;">
          <button type="button" id="rmTabRegister" style="flex:1;padding:9px;border-radius:8px;border:1px solid #0f172a;background:${activeTab === "register" ? "#0f172a" : "#fff"};color:${activeTab === "register" ? "#fff" : "#0f172a"};font-weight:600;cursor:pointer;">Créer un compte</button>
          <button type="button" id="rmTabLogin" style="flex:1;padding:9px;border-radius:8px;border:1px solid #0f172a;background:${activeTab === "login" ? "#0f172a" : "#fff"};color:${activeTab === "login" ? "#fff" : "#0f172a"};font-weight:600;cursor:pointer;">Se connecter</button>
        </div>

        ${msg ? `<div style="margin-bottom:12px;padding:9px 12px;border-radius:8px;font-size:13px;background:${isError ? "#fef2f2" : "#f0fdf4"};color:${isError ? "#991b1b" : "#166534"};border:1px solid ${isError ? "#fecaca" : "#bbf7d0"};">${escapeHTML(msg)}</div>` : ""}

        <form id="rmAuthForm" style="display:grid;gap:12px;">
          <label style="font-size:13px;color:#334155;">Nom et prénom
            <input id="rmAuthName" type="text" required placeholder="Ex. DJEGUEDE Laurent" style="width:100%;box-sizing:border-box;margin-top:4px;padding:10px;border-radius:8px;border:1px solid #cbd5e1;">
          </label>

          <label style="font-size:13px;color:#334155;">Mot de passe
            <div style="position:relative;margin-top:4px;">
              <input id="rmAuthPassword" type="password" required placeholder="Votre mot de passe" style="width:100%;box-sizing:border-box;padding:10px 44px 10px 10px;border-radius:8px;border:1px solid #cbd5e1;">
              <button type="button" id="rmTogglePwd" aria-label="Afficher ou masquer le mot de passe" title="Voir le mot de passe" style="position:absolute;right:6px;top:50%;transform:translateY(-50%);border:0;background:transparent;cursor:pointer;font-size:18px;padding:4px;">👁️</button>
            </div>
          </label>

          <button type="submit" style="padding:11px;border:0;border-radius:8px;background:#047857;color:#fff;font-weight:700;cursor:pointer;">
            ${activeTab === "register" ? "Créer mon compte" : "Accéder à mon espace"}
          </button>
        </form>
        <p style="margin:12px 0 0;font-size:12px;color:#64748b;">
          Aucun code matricule n'est demandé à l'inscription. Votre code partenaire sera demandé dans l'espace avant l'affichage des coordonnées de dépôt.
        </p>
      </section>
    `;

    host.querySelector("#rmTabRegister")?.addEventListener("click", () => renderAuth(host, "register"));
    host.querySelector("#rmTabLogin")?.addEventListener("click", () => renderAuth(host, "login"));

    const pwdInput = host.querySelector("#rmAuthPassword");
    const toggleBtn = host.querySelector("#rmTogglePwd");
    toggleBtn?.addEventListener("click", () => {
      const hidden = pwdInput.type === "password";
      pwdInput.type = hidden ? "text" : "password";
      toggleBtn.textContent = hidden ? "🙈" : "👁️";
    });

    host.querySelector("#rmAuthForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const nomComplet = host.querySelector("#rmAuthName").value.trim().replace(/\s+/g, " ");
      const key = normNameKey(nomComplet);
      const password = host.querySelector("#rmAuthPassword").value;

      if (!key || !password) {
        renderAuth(host, activeTab, "Veuillez renseigner votre nom et prénom ainsi que votre mot de passe.", true);
        return;
      }

              if (activeTab === "register") {
          if (getAccountByName(nomComplet)) {
            renderAuth(host, "login", "Ce nom possède déjà un compte. Connectez-vous.", true);
            return;
          }

          let dossierTrouve = null;
          if (typeof window.REDMAS_FIRESTORE_CHECK_CANDIDATURE === "function") {
            dossierTrouve = await window.REDMAS_FIRESTORE_CHECK_CANDIDATURE(key, nomComplet).catch(() => null);
          }

          if (!dossierTrouve) {
            renderAuth(
              host,
              "register",
              "Création de compte bloquée : vous devez d'abord remplir et envoyer le formulaire officiel de candidature partenaire avant de créer votre compte.",
              true
            );
            return;
          }

          const dossierRef = dossierTrouve.dossierRef || dossierTrouve.id || "";

          saveAccount({ key, nomComplet, password, dossierRef, createdAt: new Date().toISOString().slice(0, 10) });
          if (typeof window.REDMAS_FIRESTORE_SAVE_ACCOUNT === "function") {
            window.REDMAS_FIRESTORE_SAVE_ACCOUNT({ key, nomComplet, password, dossierRef }).catch(() => {});
          }
          const d = getDossier(key, nomComplet.toUpperCase());
          d.dossierRef = dossierRef;
          saveDossier(d);
          setSession(key);
          renderDashboard(host, key, "Compte créé. Saisissez votre code matricule ci-dessous pour déverrouiller les dépôts.");
        } else {
          let acc = getAccountByName(nomComplet);
          let remoteAcc = null;
          if (typeof window.REDMAS_FIRESTORE_FETCH_ACCOUNT === "function") {
            remoteAcc = await window.REDMAS_FIRESTORE_FETCH_ACCOUNT(key, nomComplet).catch(() => null);
          }
          if (remoteAcc && remoteAcc.password) {
            acc = Object.assign({}, acc || {}, remoteAcc, { key: acc?.key || key });
            saveAccount(acc);
          } else if (!acc && remoteAcc) {
            acc = remoteAcc;
            saveAccount(acc);
          }
          if (!acc) {
            renderAuth(host, "register", "Aucun compte trouvé à ce nom. Créez d'abord votre compte.", true);
            return;
          }
                  if (remoteAcc && remoteAcc.password) {
          if (String(remoteAcc.password).trim() !== String(password).trim()) {
            renderAuth(host, "login", remoteAcc.forcePasswordSync === true
              ? "Votre mot de passe a été réinitialisé par l'admin. Utilisez le nouveau mot de passe."
              : "Mot de passe incorrect. Vérifiez avec l'admin.", true);
            return;
          }
        } else if (String(acc.password || "").trim() !== String(password || "").trim()) {
          renderAuth(host, "login", "Mot de passe incorrect. Vérifiez avec l'admin.", true);
          return;
        }

          setSession(acc.key);
          renderDashboard(host, acc.key);
        }
    });
  }

  function renderDashboard(host, accountKey, feedbackMsg = "", isError = false, remoteSyncDone = false) {
    let acc = null;
    try {
      const raw = localStorage.getItem(ACCOUNTS_PREFIX + accountKey);
      acc = raw ? JSON.parse(raw) : null;
    } catch (_) {}

    if (!acc) {
      setSession("");
      renderAuth(host, "login");
      return;
    }

    const d = getDossier(accountKey, acc.nomComplet.toUpperCase());
    const isUnlocked = Boolean(d.matriculeDebloque);
    const baseCountdown = d.dateActivation || d.dateConfirmationBenefice;
    const dateJ90 = addDaysISO(baseCountdown, 90);
    const dateJ365 = d.echeanceJ365 || addDaysISO(baseCountdown, 365);

    const capitalIsConfirmed = Boolean(d.depotConfirme) || Number(d.capitalRecu) > 0;
    const capitalCardBg = capitalIsConfirmed ? "#ecfdf5" : "#ffffff";
    const capitalCardBorder = capitalIsConfirmed ? "#10b981" : "#e2e8f0";
    const capitalTextColor = capitalIsConfirmed ? "#047857" : "#0f172a";

    const capitalEngageAffichage = capitalIsConfirmed && Number(d.capitalRecu) > 0
      ? Number(d.capitalRecu)
      : Number(d.capitalEngage || 1000000);

    const signalText = buildSignalText(d);
    const waUrl = `https://wa.me/${encodeURIComponent(REDMAS_CONFIG.contacts.whatsappDigits)}?text=${encodeURIComponent(signalText)}`;
    const mailUrl = `mailto:${encodeURIComponent(REDMAS_CONFIG.contacts.email)}?subject=${encodeURIComponent("Preuve de virement REDMAS — " + (d.matriculeDebloque || d.candidat))}&body=${encodeURIComponent(signalText)}`;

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
            <h3 style="margin:4px 0 0;">${escapeHTML(d.candidat)} • <span style="color:#0f766e;">${isUnlocked ? escapeHTML(d.matriculeDebloque) : "CODE NON DÉBLOQUÉ"}</span></h3>
            <div style="font-size:12px;color:#475569;">Statut : <strong>${escapeHTML(d.statutActuel)}</strong></div>
          </div>
          <button type="button" id="rmLogoutBtn" style="padding:8px 12px;border-radius:8px;border:1px solid #dc2626;background:#fef2f2;color:#b91c1c;font-weight:600;cursor:pointer;font-size:12px;">Déconnexion</button>
        </div>

        ${feedbackMsg ? `<div style="margin:12px 0;padding:10px 12px;border-radius:10px;background:${isError ? "#fef2f2" : "#ecfdf5"};border:1px solid ${isError ? "#fecaca" : "#a7f3d0"};color:${isError ? "#991b1b" : "#065f46"};font-size:13px;">${escapeHTML(feedbackMsg)}</div>` : ""}

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin:14px 0;">
          <div style="border:1px solid #e2e8f0;border-radius:12px;padding:12px;background:#f8fafc;">
            <div style="font-size:12px;color:#475569;">Capital engagé</div>
            <div style="font-size:18px;font-weight:700;margin-top:4px;">${fmtFCFA(capitalEngageAffichage)}</div>
          </div>

          <div style="border:1px solid ${capitalCardBorder};border-radius:12px;padding:12px;background:${capitalCardBg};">
            <div style="font-size:12px;color:#475569;">Capital reçu (validé • 1 an)</div>
            <div style="font-size:18px;font-weight:700;color:${capitalTextColor};margin-top:4px;">${fmtFCFA(d.capitalRecu)}</div>
            <div style="font-size:12px;color:#0f766e;margin-top:4px;">Échéance 1 an : <strong>${escapeHTML(dateJ365)}</strong></div>
            <div id="rmCountdown365" style="font-size:12px;font-weight:700;color:#0f766e;margin-top:4px;">Décompte 1 an (J+365) actif après confirmation admin</div>
          </div>

          <div style="border:1px solid #e2e8f0;border-radius:12px;padding:12px;background:#ffffff;">
            <div style="font-size:12px;color:#475569;">Bénéfice unique (J+90)</div>
            <div style="font-size:18px;font-weight:700;margin-top:4px;">${fmtFCFA(d.beneficeValide)}</div>
            <div style="font-size:12px;color:#475569;margin-top:4px;">Échéance J+90 : <strong>${escapeHTML(dateJ90)}</strong></div>
            <div id="rmCountdown90" style="font-size:12px;font-weight:700;color:#0284c7;margin-top:4px;">Décompte J+90 actif après confirmation admin</div>
          </div>

          <div style="border:1px solid #e2e8f0;border-radius:12px;padding:12px;background:#ffffff;">
            <div style="font-size:12px;color:#475569;">Preuve dépôt</div>
            <div style="font-size:14px;font-weight:700;color:#047857;margin-top:6px;">${escapeHTML(d.preuveStatut)}</div>
            <div style="font-size:12px;color:#64748b;margin-top:4px;">Départ : ${escapeHTML(baseCountdown || "En attente")}</div>
          </div>
        </div>

        <form id="rmPayoutForm" style="margin-bottom:14px;border:1px solid #0284c7;background:#f0f9ff;border-radius:12px;padding:14px;display:grid;gap:10px;">
          <div style="font-size:14px;font-weight:700;color:#0f294a;">Mon moyen de paiement pour recevoir mes virements (J+90 et 1 an)</div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;">
            <select id="rmPayoutMethod" style="padding:8px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;">
              <option value="mobile_money" ${d.payoutMethod === "mobile_money" ? "selected" : ""}>Mobile Money</option>
              <option value="virement_bancaire" ${d.payoutMethod === "virement_bancaire" ? "selected" : ""}>Virement bancaire (RIB)</option>
              <option value="usdt_bep20" ${d.payoutMethod === "usdt_bep20" ? "selected" : ""}>USDT BEP20</option>
              <option value="usdt_tron" ${d.payoutMethod === "usdt_tron" ? "selected" : ""}>USDT TRON</option>
            </select>
            <input id="rmPayoutTitulaire" type="text" required value="${escapeHTML(d.payoutTitulaire || d.candidat)}" placeholder="Titulaire" style="padding:8px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;">
            <input id="rmPayoutDetails" type="text" required value="${escapeHTML(d.payoutDetails)}" placeholder="Numéro / RIB / Adresse wallet" style="padding:8px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;">
          </div>
          <button type="submit" style="padding:9px 14px;border:0;border-radius:8px;background:#0284c7;color:#fff;font-weight:700;cursor:pointer;font-size:12px;width:fit-content;">Enregistrer mon moyen de réception</button>
        </form>

        ${!isUnlocked ? `
          <form id="rmUnlockForm" style="border:1px solid #f59e0b;background:#fffbeb;border-radius:12px;padding:14px;display:grid;gap:10px;">
            <div style="font-size:14px;font-weight:700;color:#92400e;">Déverrouiller mes coordonnées de dépôt</div>
            <input id="rmCodeInput" type="text" required placeholder="Ex. RDM-PART-2026-001" style="padding:10px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;">
            <button type="submit" style="padding:10px 14px;border:0;border-radius:8px;background:#d97706;color:#fff;font-weight:700;cursor:pointer;width:fit-content;">Valider mon code matricule</button>
          </form>
        ` : `
          <div style="display:grid;gap:14px;">
            <div>
              <div style="font-size:14px;font-weight:700;margin-bottom:8px;">1. Coordonnées de dépôt & Calculateur</div>
              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;margin-bottom:10px;">
                <select id="rmPayMethod" style="padding:9px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;">
                  <option value="mobile_money" ${d.moyenChoisi === "mobile_money" ? "selected" : ""}>Mobile Money</option>
                  <option value="virement_bancaire" ${d.moyenChoisi === "virement_bancaire" ? "selected" : ""}>Virement bancaire</option>
                  <option value="crypto" ${d.moyenChoisi === "crypto" ? "selected" : ""}>Crypto USDT</option>
                  <option value="autre_moyen" ${d.moyenChoisi === "autre_moyen" ? "selected" : ""}>Autres moyens</option>
                </select>
                ${d.moyenChoisi === "crypto" ? `
                  <select id="rmCryptoNet" style="padding:9px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;">
                    <option value="BEP20" ${d.reseauCrypto === "BEP20" ? "selected" : ""}>BEP20 / BSC</option>
                    <option value="TRON" ${d.reseauCrypto === "TRON" ? "selected" : ""}>TRON / TRC-20</option>
                  </select>
                ` : ""}
              </div>
              ${paymentDetailsHTML[d.moyenChoisi] || paymentDetailsHTML.mobile_money}

              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;margin-top:10px;">
                <label style="font-size:12px;color:#334155;">Montant en FCFA
                  <input id="rmCalcFcfa" type="number" value="${escapeHTML(d.montantFcfa)}" style="width:100%;box-sizing:border-box;margin-top:4px;padding:8px;border-radius:8px;border:1px solid #cbd5e1;">
                </label>
                <label style="font-size:12px;color:#334155;">Équivalent USDT (1 USDT = ${REDMAS_CONFIG.tauxUsdtFcfa} FCFA)
                  <input id="rmCalcUsdt" type="number" step="0.01" value="${escapeHTML(d.montantUsdt)}" style="width:100%;box-sizing:border-box;margin-top:4px;padding:8px;border-radius:8px;border:1px solid #cbd5e1;">
                </label>
              </div>
              <div id="rmCalcSummary" style="margin-top:6px;font-size:12px;color:#475569;">${fmtFCFA(d.montantFcfa)} ≈ <strong>${fmtUSDT(d.montantUsdt)}</strong></div>
            </div>

            <form id="rmProofForm" style="border:1px solid #cbd5e1;border-radius:12px;padding:14px;background:#f8fafc;display:grid;gap:10px;">
              <div style="font-size:14px;font-weight:700;">2. Signaler mon virement / dépôt</div>
              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;">
                <input id="rmExpediteur" type="text" required value="${escapeHTML(d.expediteur)}" placeholder="Titulaire / Numéro expéditeur" style="padding:8px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;">
                <input id="rmDateHeure" type="datetime-local" required value="${escapeHTML(d.dateHeureVirement)}" style="padding:8px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;">
                <input id="rmRef" type="text" value="${escapeHTML(d.referencePaiement)}" placeholder="Référence / ID reçu" style="padding:8px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;">
                <input id="rmTxHash" type="text" value="${escapeHTML(d.txHash)}" placeholder="TxHash crypto (si USDT)" style="padding:8px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;">
              </div>
              <input id="rmProofFile" type="file" accept="image/*" style="font-size:12px;">
              <input id="rmNote" type="text" value="${escapeHTML(d.noteSignalement)}" placeholder="Message / précision pour REDMAS" style="padding:8px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;">
              <button type="submit" style="padding:10px 14px;border:0;border-radius:8px;background:#047857;color:#fff;font-weight:700;cursor:pointer;width:fit-content;">Enregistrer la preuve</button>
            </form>
          </div>
        `}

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

    startCountdown(host, d);
    bindCopyButtons(host);

    if (!remoteSyncDone && typeof window.REDMAS_FIRESTORE_GET_PARTNER_STATUS === "function") {
      window.REDMAS_FIRESTORE_GET_PARTNER_STATUS(d.matriculeDebloque, d.candidat)
        .then((remote) => {
          if (!remote) return;
                  const remoteVersion = remote.passwordVersion || remote.passwordUpdatedAt || "";
        const localVersion = d.passwordVersion || d.passwordUpdatedAt || "";
        if (remoteVersion && localVersion && String(remoteVersion) !== String(localVersion)) {
          setSession("");
          renderAuth(host, "login", "Mot de passe réinitialisé. Reconnectez-vous.", true);
          return;
        }
        
          const changed =
            Boolean(remote.depotConfirme) !== Boolean(d.depotConfirme) ||
            Number(remote.capitalRecu || 0) !== Number(d.capitalRecu || 0) ||
            Number(remote.beneficeNetValide || 0) !== Number(d.beneficeValide || 0) ||
            String(remote.dateActivation || remote.dateConfirmationBenefice || "") !== String(d.dateActivation || "");

          if (!changed) return;

          d.depotConfirme = Boolean(remote.depotConfirme);
          d.capitalRecu = Number(remote.capitalRecu || d.capitalRecu || 0);
          if (Number(remote.capitalEngage || 0) > 0) d.capitalEngage = Number(remote.capitalEngage);
          d.dateActivation = remote.dateActivation || remote.dateConfirmationBenefice || d.dateActivation;
          d.dateConfirmationBenefice = remote.dateConfirmationBenefice || d.dateConfirmationBenefice;
          d.echeanceJ365 = remote.echeanceJ365 || d.echeanceJ365;
          d.beneficeValide = Number(remote.beneficeNetValide || d.beneficeValide || 0);
          d.beneficeConfirme = Boolean(remote.beneficeConfirme);
          d.beneficeVerse = Boolean(remote.beneficeVerse);
          d.capitalRestitue = Boolean(remote.capitalRestitue);
          if (d.depotConfirme) {
            d.preuveStatut = "Dépôt réussi";
            d.statutActuel = "Dépôt confirmé — Contrat actif";
          }
          saveDossier(d);
          renderDashboard(host, accountKey, "Statut et décomptes synchronisés avec REDMAS.", false, true);
        })
        .catch(() => {});
    }

    host.querySelector("#rmLogoutBtn")?.addEventListener("click", () => {
      setSession("");
      renderAuth(host, "login", "Vous êtes déconnecté.", false);
    });

    host.querySelector("#rmPayoutForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const cur = getDossier(accountKey, acc.nomComplet.toUpperCase());
      cur.payoutMethod = host.querySelector("#rmPayoutMethod").value;
      cur.payoutTitulaire = host.querySelector("#rmPayoutTitulaire").value.trim();
      cur.payoutDetails = host.querySelector("#rmPayoutDetails").value.trim();
      saveDossier(cur);
      renderDashboard(host, accountKey, "Moyen de réception enregistré pour J+90 et 1 an.");
    });

    host.querySelector("#rmUnlockForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const code = normCode(host.querySelector("#rmCodeInput").value);
      if (!code) {
        renderDashboard(host, accountKey, "Veuillez saisir votre code matricule.", true);
        return;
      }
      if (Array.isArray(REDMAS_CONFIG.codesAutorises) && REDMAS_CONFIG.codesAutorises.length > 0) {
        const allowed = REDMAS_CONFIG.codesAutorises.map(normCode);
        if (!allowed.includes(code)) {
          renderDashboard(host, accountKey, "Code matricule non reconnu. Contactez REDMAS.", true);
          return;
        }
      }
      const user = typeof auth !== "undefined" ? auth.currentUser : null;
      const safeKey = user ? user.uid : accountKey;
      const cur = getDossier(safeKey, acc.nomComplet.toUpperCase());
      cur.ownerUid = user ? user.uid : "";
      cur.matriculeDebloque = code;
      cur.statutActuel = "Partenariat actif — Dépôts déverrouillés";
      cur.preuveStatut = cur.depotConfirme ? "Dépôt réussi" : "En attente de dépôt";
      saveDossier(cur);
      renderDashboard(host, safeKey, `Code ${code} validé. Les coordonnées de dépôt sont maintenant affichées.`);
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
      const cur = getDossier(accountKey, acc.nomComplet.toUpperCase());
      cur.moyenChoisi = e.target.value;
      cur.reseauCrypto = host.querySelector("#rmCryptoNet")?.value || cur.reseauCrypto;
      cur.montantFcfa = Number(fcfaIn?.value) || cur.montantFcfa;
      cur.montantUsdt = Number(usdtIn?.value) || cur.montantUsdt;
      saveDossier(cur);
      renderDashboard(host, accountKey);
    });

    host.querySelector("#rmCryptoNet")?.addEventListener("change", (e) => {
      const cur = getDossier(accountKey, acc.nomComplet.toUpperCase());
      cur.reseauCrypto = e.target.value;
      saveDossier(cur);
      renderDashboard(host, accountKey);
    });

    host.querySelector("#rmProofForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const cur = getDossier(accountKey, acc.nomComplet.toUpperCase());
      if (!cur.matriculeDebloque) {
        renderDashboard(host, accountKey, "Validez d'abord votre code matricule.", true);
        return;
      }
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
        renderDashboard(host, accountKey, "Pour un virement crypto USDT, veuillez renseigner le TxHash.", true);
        return;
      }
      if (cur.moyenChoisi !== "crypto" && !cur.referencePaiement && !cur.txHash) {
        renderDashboard(host, accountKey, "Veuillez indiquer la référence / ID du reçu de virement.", true);
        return;
      }

      const fileInput = host.querySelector("#rmProofFile");
      const file = fileInput?.files?.[0];

      const commitEntry = (previewUrl) => {
        const refVal = cur.txHash || cur.referencePaiement;
        const moyenLabel = cur.moyenChoisi === "crypto" ? `crypto (${cur.reseauCrypto})` : cur.moyenChoisi;
        cur.preuveStatut = "Preuve envoyée — En attente de confirmation";
        cur.historique.unshift({
          date: new Date().toISOString().slice(0, 10),
          moyen: moyenLabel,
          montant: `${fmtFCFA(cur.montantFcfa)} / ${fmtUSDT(cur.montantUsdt)}`,
          expediteur: cur.expediteur,
          dateHeureVirement: cur.dateHeureVirement,
          ref: refVal,
          fichierNom: file ? file.name : "",
          previewUrl: previewUrl || "",
          statut: cur.preuveStatut
        });
        saveDossier(cur);

        if (typeof window.REDMAS_FIRESTORE_ADD_PROOF === "function") {
          window.REDMAS_FIRESTORE_ADD_PROOF({
            dossierRef: cur.matriculeDebloque || "",
            candidat: cur.candidat,
            moyen: moyenLabel,
            montantFcfa: cur.montantFcfa,
            montantUsdt: cur.montantUsdt,
            expediteur: cur.expediteur,
            dateHeureVirement: cur.dateHeureVirement,
            ref: refVal,
            fichierNom: file ? file.name : "",
            previewUrl: previewUrl && previewUrl.length < 250000 ? previewUrl : "",
            statut: cur.preuveStatut,
            dateCreationISO: new Date().toISOString()
          }).catch(() => {});
        }

        renderDashboard(host, accountKey, "Preuve enregistrée et envoyée à l'administration REDMAS.");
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

  window.redmasAdminConfirmPartner = function ({
    codeMatricule,
    montantDepose,
    capitalEngage,
    beneficeJ90,
    dateConfirmationISO,
    echeanceJ365ISO,
    beneficeVerse = false,
    capitalRestitue = false
  }) {
    const key = findAccountKeyByCode(codeMatricule);
    if (!key) return false;
    const cur = getDossier(key);
    const activationDate = dateConfirmationISO || new Date().toISOString().slice(0, 10);

    cur.depotConfirme = true;
    cur.capitalRecu = Number(montantDepose) || cur.capitalRecu;
    if (Number(capitalEngage) > 0) {
      cur.capitalEngage = Number(capitalEngage);
    } else if (Number(montantDepose) > 0) {
      cur.capitalEngage = Number(montantDepose);
    }
    cur.dateActivation = activationDate;
    cur.echeanceJ365 = echeanceJ365ISO || addDaysISO(activationDate, 365);
    cur.preuveStatut = "Dépôt réussi";
    cur.statutActuel = "Dépôt confirmé — Contrat actif";

    if (Number(beneficeJ90) > 0) {
      cur.beneficeValide = Number(beneficeJ90);
      cur.beneficeConfirme = true;
      cur.dateConfirmationBenefice = activationDate;
    }
    cur.beneficeVerse = Boolean(beneficeVerse);
    cur.capitalRestitue = Boolean(capitalRestitue);

    if (cur.historique.length) {
      cur.historique[0].statut = "Dépôt réussi (confirmé REDMAS)";
    }
    saveDossier(cur);
    const host = document.getElementById("redmasPartnerRemoteSpace") || document.querySelector("main");
    if (host && getSession() === key) {
      renderDashboard(host, key, "Dépôt, échéances J+90 / 1 an et bénéfice confirmés par REDMAS.", false, true);
    }
    return true;
  };

  function init() {
    const host = document.getElementById("redmasPartnerRemoteSpace") || document.querySelector("main");
    if (!host) return;
    const sessionKey = getSession();
    if (sessionKey) {
      renderDashboard(host, sessionKey);
    } else {
      renderAuth(host, "register");
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
