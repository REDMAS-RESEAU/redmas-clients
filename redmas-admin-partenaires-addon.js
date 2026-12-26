import { auth, db } from "./firebase.js";
import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const STATUTS_DOSSIER = [
  "recue",
  "a_examiner",
  "en_cours",
  "infos_requises",
  "acceptee_principe",
  "non_retenue",
  "en_formalisation",
  "actif",
  "suspendu_cloture"
];

const LABELS_STATUTS = {
  recue: "Reçue",
  a_examiner: "À examiner",
  en_cours: "En cours d'examen",
  infos_requises: "Informations requises",
  acceptee_principe: "Acceptée - principe",
  non_retenue: "Non retenue",
  en_formalisation: "En formalisation",
  actif: "Partenariat actif",
  suspendu_cloture: "Suspendu / clôturé"
};

const LOCAL_DOS_PREFIX = "redmas_partner_dos_v4_";
const LOCAL_ACC_PREFIX = "redmas_partner_acc_v4_";

let cacheDossiers = [];
let cacheComptes = [];

function genererReferenceDossier(id = "") {
  const annee = new Date().getFullYear();
  const suffixe = (id || "").slice(-4).toUpperCase() || String(Math.floor(1000 + Math.random() * 9000));
  return `RDM-PART-${annee}-${suffixe}`;
}

function nettoyerMontant(val) {
  const n = Number(String(val ?? "").replace(/\s+/g, "").replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
}

function ajouterJoursISO(dateISO, jours) {
  if (!dateISO) return "";
  const parts = String(dateISO).slice(0, 10).split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return "";
  const dt = new Date(parts[0], parts[1] - 1, parts[2] + Number(jours || 0));
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const day = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function normNom(val) {
  return String(val || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function synchroniserLocalStoragePartenaire(dossier, payload) {
  try {
    const codeCible = String(dossier.dossierRef || "").trim().toUpperCase();
    const nomCible = normNom(dossier.nom);

    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith(LOCAL_DOS_PREFIX)) continue;
      const cur = JSON.parse(localStorage.getItem(k) || "null");
      if (!cur) continue;

      const matchCode = codeCible && String(cur.matriculeDebloque || "").trim().toUpperCase() === codeCible;
      const matchNom = nomCible && normNom(cur.candidat) === nomCible;
      if (!matchCode && !matchNom) continue;

      cur.depotConfirme = payload.depotConfirme;
      cur.capitalEngage = payload.capitalEngage || payload.montantRecu || cur.capitalEngage;
      cur.capitalRecu = payload.montantRecu;
      cur.preuveStatut = payload.depotConfirme ? "Dépôt réussi" : cur.preuveStatut;
      cur.statutActuel = payload.statut === "actif" ? "Dépôt confirmé — Contrat actif" : (LABELS_STATUTS[payload.statut] || cur.statutActuel);
      cur.beneficeValide = payload.beneficeNetValide;
      cur.beneficeConfirme = payload.beneficeConfirme;
      cur.dateConfirmationBenefice = payload.dateConfirmationBenefice;
      cur.beneficeVerse = payload.beneficeVerse;
      cur.dateActivation = payload.dateConfirmationBenefice;
      cur.echeanceJ365 = ajouterJoursISO(payload.dateConfirmationBenefice, 365);
      cur.capitalRestitue = Boolean(payload.capitalRestitue);
      if (Array.isArray(cur.historique) && cur.historique.length && payload.depotConfirme) {
        cur.historique[0].statut = "Dépôt réussi (confirmé REDMAS)";
      }
      localStorage.setItem(k, JSON.stringify(cur));
    }
  } catch (_) {}
}

function nettoyerLocalStorageParNom(nom, dossierRef = "") {
  try {
    const cibleNom = normNom(nom);
    const cibleRef = String(dossierRef || "").trim().toUpperCase();
    const clesASupprimer = [];

    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (k.startsWith(LOCAL_ACC_PREFIX)) {
        const obj = JSON.parse(localStorage.getItem(k) || "null");
        if (obj && cibleNom && normNom(obj.nomComplet) === cibleNom) {
          clesASupprimer.push(k);
        }
      } else if (k.startsWith(LOCAL_DOS_PREFIX)) {
        const obj = JSON.parse(localStorage.getItem(k) || "null");
        if (obj && (
          (cibleNom && normNom(obj.candidat) === cibleNom) ||
          (cibleRef && String(obj.matriculeDebloque || "").trim().toUpperCase() === cibleRef)
        )) {
          clesASupprimer.push(k);
        }
      }
    }
    clesASupprimer.forEach((k) => localStorage.removeItem(k));
  } catch (_) {}
}

function setEtatAdmin(message, estErreur = false) {
  const el = document.getElementById("etatAdminPartenairesV1");
  if (!el) return;
  el.style.display = "block";
  el.style.background = estErreur ? "#fef2f2" : "#f8fafc";
  el.style.color = estErreur ? "#991b1b" : "#0f294a";
  el.style.border = estErreur ? "1px solid #fecaca" : "1px solid #cbd5e1";
  el.textContent = message;
}

function creerSectionAdmin() {
  if (document.getElementById("redmasAdminPartenairesAddon")) {
    return document.getElementById("redmasAdminPartenairesAddon");
  }

  const main = document.querySelector("main") || document.body;
  const section = document.createElement("section");
  section.id = "redmasAdminPartenairesAddon";
  section.style.cssText =
    "margin:24px auto;max-width:1120px;background:#fff;border:1px solid #cbd5e1;border-radius:14px;padding:20px;font-family:system-ui,sans-serif;";

  section.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;border-bottom:2px solid #e86a17;padding-bottom:10px;margin-bottom:16px;">
      <div>
        <h2 style="margin:0;color:#0f294a;font-size:19px;">REDMAS Partenaires V1 — Instruction, preuves &amp; comptes</h2>
        <p style="margin:4px 0 0;color:#64748b;font-size:13px;">
          Lit <code>partenaires</code>, les preuves (<code>partnerProofs</code>) et permet de confirmer les décomptes J+90 / J+365 ou supprimer un compte partenaire.
        </p>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;">
        <input id="filtrePartenaireRef" type="text" placeholder="Filtrer nom, réf. ou statut" style="padding:8px 12px;border:1px solid #cbd5e1;border-radius:8px;" />
        <button id="btnChargerPartenairesV1" type="button" style="padding:8px 14px;border:none;border-radius:8px;background:#0f294a;color:#fff;font-weight:600;cursor:pointer;">Actualiser</button>
      </div>
    </div>

    <div id="etatAdminPartenairesV1" style="display:none;padding:10px 12px;border-radius:8px;margin-bottom:12px;font-size:13px;"></div>
    <div id="kpisPartenairesV1" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:16px;"></div>
    <div id="listePartenairesV1" style="display:grid;gap:12px;"></div>

    <div style="margin-top:26px;border-top:1px solid #cbd5e1;padding-top:16px;">
      <h3 style="margin:0 0 8px;color:#0f294a;font-size:16px;">Comptes partenaires créés (gestion &amp; suppression)</h3>
      <div id="listeComptesPartenairesV1" style="display:grid;gap:8px;"></div>
    </div>
  `;

  main.appendChild(section);
  return section;
}

async function journaliserAudit(auteurUid, action, cibleId, details) {
  await addDoc(collection(db, "adminAuditLogs"), {
    auteurUid: auteurUid || "admin",
    action,
    cibleId,
    details,
    dateCreation: serverTimestamp()
  });
}

async function enregistrerNotification(dossierId, partnerUid, type, texte, canal = "espace_suivi") {
  const notifRef = await addDoc(collection(db, "partnerMessages"), {
    dossierId,
    partnerUid: partnerUid || null,
    type,
    texte,
    canal,
    etatEnvoi: "enregistre",
    dateCreation: serverTimestamp()
  });
  return notifRef.id;
}

async function chargerPreuvesParPartenaire() {
  const mapPreuves = new Map();
  try {
    const snapProofs = await getDocs(collection(db, "partnerProofs"));
    const items = [];
    snapProofs.forEach((docSnap) => {
      items.push({ id: docSnap.id, ...docSnap.data() });
    });
    items.sort((a, b) => String(b.dateCreationISO || "").localeCompare(String(a.dateCreationISO || "")));

    for (const p of items) {
      const cleRef = String(p.dossierRef || "").trim().toUpperCase();
      const cleNom = normNom(p.candidat);
      if (cleRef && !mapPreuves.has(cleRef)) mapPreuves.set(cleRef, p);
      if (cleNom && !mapPreuves.has(cleNom)) mapPreuves.set(cleNom, p);
    }
  } catch (err) {
    console.warn("Lecture partnerProofs ignorée :", err?.code || err);
  }
  return mapPreuves;
}

async function chargerComptesPartenaires() {
  const comptes = [];
  try {
    const snapAcc = await getDocs(collection(db, "partnerAccounts"));
    snapAcc.forEach((d) => {
      comptes.push({ id: d.id, ...d.data() });
    });
  } catch (err) {
    console.warn("Lecture partnerAccounts ignorée :", err?.code || err);
  }
  return comptes;
}

async function chargerDossiersCombines() {
  const snapAnciens = await getDocs(collection(db, "partenaires"));
  const mapPreuves = await chargerPreuvesParPartenaire();

  let snapApps = null;
  try {
    snapApps = await getDocs(collection(db, "partnerApplications"));
  } catch (err) {
    console.warn("Lecture partnerApplications ignorée :", err?.code || err);
  }

  const mapApps = new Map();
  if (snapApps) {
    snapApps.forEach((d) => {
      mapApps.set(d.id, { id: d.id, ...d.data() });
    });
  }

  const resultats = [];
  snapAnciens.forEach((d) => {
    const legacy = d.data();
    const linked = mapApps.get(d.id);
    const dossierRef = linked?.dossierRef || legacy.dossierRef || genererReferenceDossier(d.id);
    const nom = legacy.nom || linked?.nom || "Sans nom";
    const preuve = mapPreuves.get(String(dossierRef).toUpperCase()) || mapPreuves.get(normNom(nom)) || null;

    resultats.push({
      id: d.id,
      dossierRef,
      nom,
      telephone: legacy.telephone || "",
      email: legacy.email || "",
      type: legacy.type || "",
      duree: legacy.duree || "1 an",
      montantEstime: nettoyerMontant(legacy.montantEstime),
      statut: linked?.statut || "a_examiner",
      observation: linked?.observation || "",
      partnerUid: linked?.partnerUid || "",
      preuveRecente: preuve,
      investissement: linked?.investissement || {
        capitalEngage: 0,
        montantRecu: 0,
        depotConfirme: false,
        capitalRestitue: false,
        affectation: ""
      },
      finances: linked?.finances || {
        beneficeNetValide: 0,
        beneficeConfirme: false,
        dateConfirmationBenefice: "",
        beneficeVerse: false,
        echeanceJ90: "",
        echeanceJ365: "",
        part40: 0,
        part60: 0,
        paye: 0,
        resteAPayer: 0
      },
      contrat: linked?.contrat || {
        version: "v1.0",
        statut: "non_depose",
        resume: "v1.0 | non_depose"
      }
    });
  });

  return resultats;
}

function rendreKpis(dossiers) {
  const kpiBox = document.getElementById("kpisPartenairesV1");
  if (!kpiBox) return;

  const total = dossiers.length;
  const principe = dossiers.filter((x) => x.statut === "acceptee_principe").length;
  const formalisation = dossiers.filter((x) => x.statut === "en_formalisation").length;
  const actifs = dossiers.filter((x) => x.statut === "actif").length;

  kpiBox.innerHTML = `
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:12px;"><strong>Total</strong><br/><span style="font-size:20px;">${total}</span></div>
    <div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:10px;padding:12px;"><strong>Accord de principe</strong><br/><span style="font-size:20px;">${principe}</span></div>
    <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;padding:12px;"><strong>En formalisation</strong><br/><span style="font-size:20px;">${formalisation}</span></div>
    <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;padding:12px;"><strong>Actifs</strong><br/><span style="font-size:20px;">${actifs}</span></div>
  `;
}

async function sauvegarderDossierEtDeclencher(carte, initial, fb, options = {}) {
  const statut = options.forcerActif ? "actif" : carte.querySelector(".champ-statut").value;
  const partnerUid = carte.querySelector(".champ-uid").value.trim();
  const montantPreuve = nettoyerMontant(initial.preuveRecente?.montantFcfa);
  const capitalEngageInput = nettoyerMontant(carte.querySelector(".champ-capital").value);
  const recuInput = nettoyerMontant(carte.querySelector(".champ-recu").value);

  const montantRecu = options.preuve ? (montantPreuve || recuInput) : recuInput;
  const capitalEngage = capitalEngageInput || montantRecu;
  const beneficeNetValide = nettoyerMontant(carte.querySelector(".champ-benefice").value);
  const dateConfirmationBenefice = carte.querySelector(".champ-date-j90").value || new Date().toISOString().slice(0, 10);
  const paye = nettoyerMontant(carte.querySelector(".champ-paye").value);
  const depotConfirme = Boolean(options.preuve) || Boolean(carte.querySelector(".champ-depot-ok")?.checked) || montantRecu > 0;
  const beneficeVerse = Boolean(carte.querySelector(".champ-benef-verse")?.checked);
  const capitalRestitue = Boolean(carte.querySelector(".champ-capital-restitue")?.checked);
  const beneficeConfirme = beneficeNetValide > 0;
  const echeanceJ90 = beneficeConfirme ? ajouterJoursISO(dateConfirmationBenefice, 90) : "";
  const echeanceJ365 = depotConfirme ? ajouterJoursISO(dateConfirmationBenefice, 365) : "";
  const observation = carte.querySelector(".champ-obs").value.trim();
  const contratBrut = carte.querySelector(".champ-contrat").value.trim();

  const part40 = Math.round(beneficeNetValide * 0.4);
  const part60 = Math.round(beneficeNetValide * 0.6);
  const resteAPayer = Math.max(0, part40 - paye);

  await setDoc(
    doc(db, "partnerApplications", initial.id),
    {
      dossierRef: initial.dossierRef,
      nom: initial.nom,
      email: initial.email,
      partnerUid,
      statut,
      observation,
      investissement: {
        capitalEngage,
        montantRecu,
        depotConfirme,
        capitalRestitue,
        affectation: initial.investissement.affectation || ""
      },
      finances: {
        baseRepartition: "benefice_net_uniquement",
        beneficeNetValide,
        beneficeConfirme,
        dateConfirmationBenefice,
        beneficeVerse,
        echeanceJ90,
        echeanceJ365,
        part40,
        part60,
        paye,
        resteAPayer
      },
      contrat: {
        resume: contratBrut || "v1.0 | en_preparation",
        dateMiseAJour: serverTimestamp()
      },
      dateMiseAJour: serverTimestamp()
    },
    { merge: true }
  );

  await setDoc(
    doc(db, "partnerPublicStatus", initial.id),
    {
      dossierRef: initial.dossierRef,
      nom: initial.nom,
      emailLower: (initial.email || "").trim().toLowerCase(),
      statut,
      depotConfirme,
      capitalEngage,
      capitalRecu: montantRecu,
      capitalRestitue,
      dateActivation: dateConfirmationBenefice,
      beneficeNetValide,
      beneficeConfirme,
      dateConfirmationBenefice,
      beneficeVerse,
      echeanceJ90,
      echeanceJ365,
      observation,
      contratResume: contratBrut || "v1.0 | en_preparation",
      repartitionResume: "40 % / 60 % sur bénéfice net validé (hors capital)",
      dateMiseAJour: serverTimestamp()
    },
    { merge: true }
  );

  if (partnerUid) {
    await setDoc(
      doc(db, "partnerAccounts", partnerUid),
      {
        applicationId: initial.id,
        dossierRef: initial.dossierRef,
        actif: statut === "actif" || depotConfirme,
        dateMiseAJour: serverTimestamp()
      },
      { merge: true }
    );
  }

  if (options.preuve?.id) {
    await updateDoc(doc(db, "partnerProofs", options.preuve.id), {
      confirmeAdmin: true,
      statut: "Dépôt confirmé par REDMAS",
      dateConfirmationISO: dateConfirmationBenefice,
      echeanceJ90,
      echeanceJ365
    }).catch(() => {});
  }

  synchroniserLocalStoragePartenaire(initial, {
    statut,
    depotConfirme,
    capitalEngage,
    montantRecu,
    capitalRestitue,
    beneficeNetValide,
    beneficeConfirme,
    dateConfirmationBenefice,
    beneficeVerse
  });

  if (typeof window.redmasAdminConfirmPartner === "function") {
    window.redmasAdminConfirmPartner({
      codeMatricule: initial.dossierRef,
      montantDepose: montantRecu,
      capitalEngage,
      beneficeJ90: beneficeNetValide,
      dateConfirmationISO: dateConfirmationBenefice,
      echeanceJ365ISO: echeanceJ365,
      beneficeVerse,
      capitalRestitue
    });
  }

  await enregistrerNotification(
    initial.id,
    partnerUid,
    depotConfirme ? "depot_confirme" : `statut_${statut}`,
    `Mise à jour dossier ${initial.dossierRef} : ${LABELS_STATUTS[statut] || statut}${depotConfirme ? ` • Dépôt confirmé (${montantRecu.toLocaleString("fr-FR")} FCFA)` : ""}${beneficeConfirme ? ` • Décompte J+90 activé (${echeanceJ90})` : ""}${echeanceJ365 ? ` • 1 an (${echeanceJ365})` : ""}. ${observation}`
  );

  await journaliserAudit(auth.currentUser?.uid, "update_partner_application", initial.id, {
    ancienStatut: initial.statut,
    nouveauStatut: statut,
    depotConfirme,
    capitalEngage,
    montantRecu,
    capitalRestitue,
    beneficeNetValide,
    dateConfirmationBenefice,
    beneficeVerse,
    paye,
    preuveId: options.preuve?.id || null
  });

  initial.statut = statut;
  initial.observation = observation;
  initial.partnerUid = partnerUid;
  initial.investissement = { ...initial.investissement, capitalEngage, montantRecu, depotConfirme, capitalRestitue };
  initial.finances = { ...initial.finances, beneficeNetValide, beneficeConfirme, dateConfirmationBenefice, beneficeVerse, echeanceJ90, echeanceJ365, part40, part60, paye, resteAPayer };
  initial.contrat = { ...initial.contrat, resume: contratBrut || "v1.0 | en_preparation" };
  if (options.preuve) {
    initial.preuveRecente = { ...options.preuve, confirmeAdmin: true, statut: "Dépôt confirmé par REDMAS" };
  }

  if (fb) {
    fb.style.color = "#15803d";
    fb.textContent = `Confirmé & synchronisé • Départs J+90 (${echeanceJ90 || "—"}) & 1 an (${echeanceJ365 || "—"}) déclenchés.`;
  }
}

function rendreComptes(comptes) {
  const box = document.getElementById("listeComptesPartenairesV1");
  if (!box) return;

  if (!comptes.length) {
    box.innerHTML = `<p style="color:#64748b;font-size:13px;">Aucun compte partenaire trouvé dans <code>partnerAccounts</code>.</p>`;
    return;
  }

  box.innerHTML = comptes
    .map(
      (c) => `
      <div data-compte-id="${c.id}" style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid #e5e7eb;">
        <div>
          <strong>UID / Compte :</strong> <code>${c.id}</code>
          • Réf. : <code>${c.dossierRef || "-"}</code>
          • État : <strong>${c.actif ? "Actif" : "Inactif"}</strong>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn-reset-mdp" style="padding:6px 11px;background:#0f172a;color:#fff;border:none;border-radius:6px;cursor:pointer;">
            Réinitialiser mot de passe
          </button>
          <button type="button" class="btn-supprimer-compte" style="padding:6px 11px;">
            Supprimer le compte
          </button>
        </div>
      </div>
    `
    )
    .join("");

  box.querySelectorAll("[data-compte-id]").forEach((row) => {
    const compteId = row.getAttribute("data-compte-id");
    const compte = comptes.find((x) => x.id === compteId);

    row.querySelector(".btn-reset-mdp")?.addEventListener("click", async () => {
      const autoPass = "RDM-" + Math.floor(1000 + Math.random() * 9000);
      const nouveauMdp = window.prompt(
        `Nouveau mot de passe pour ${compte?.nomComplet || compteId} :`,
        autoPass
      );
      if (!nouveauMdp || !nouveauMdp.trim()) return;
      const mdpFinal = nouveauMdp.trim();

      try {
                await setDoc(
          doc(db, "partnerAccounts", compteId),
          {
            password: mdpFinal,
            passwordResetAt: serverTimestamp(),
            passwordUpdatedAt: serverTimestamp(),
            passwordResetBy: auth.currentUser?.email || "",
            forcePasswordSync: true,
            passwordVersion: Date.now()
          },
          { merge: true }
        );
        await setDoc(
          doc(db, "partenaires_comptes", compteId),
          {
            key: compteId,
            nomComplet: compte?.nomComplet || "",
            password: mdpFinal,
            dossierRef: compte?.dossierRef || "",
            updatedAt: serverTimestamp(),
            passwordUpdatedAt: serverTimestamp(),
            forcePasswordSync: true,
            passwordVersion: Date.now()
          },
          { merge: true }
        );

        await journaliserAudit(auth.currentUser?.uid, "reset_partner_password", compteId, {
          dossierRef: compte?.dossierRef || ""
        });
        window.alert(`Nouveau mot de passe enregistré : ${mdpFinal}\nTransmets-le au partenaire.`);
        await rafraichirAdmin(true);
      } catch (err) {
        setEtatAdmin(`Erreur réinitialisation MDP : ${err?.code || err?.message || String(err)}`, true);
      }
    });

    row.querySelector(".btn-supprimer-compte")?.addEventListener("click", async () => {
      if (!window.confirm(`Supprimer définitivement le compte partenaire ${compteId} ?`)) return;
      try {
        await deleteDoc(doc(db, "partnerAccounts", compteId));
        nettoyerLocalStorageParNom(compte?.nomComplet || "", compte?.dossierRef || "");
        await journaliserAudit(auth.currentUser?.uid, "delete_partner_account", compteId, {
          dossierRef: compte?.dossierRef || ""
        });
        await rafraichirAdmin(true);
      } catch (err) {
        setEtatAdmin(`Erreur suppression compte : ${err?.code || err?.message || String(err)}`, true);
      }
    });
  });
}

function rendreListe(dossiers, filtreTexte = "") {
  const liste = document.getElementById("listePartenairesV1");
  if (!liste) return;

  const q = filtreTexte.trim().toLowerCase();
  const filtres = q
    ? dossiers.filter(
        (d) =>
          (d.nom || "").toLowerCase().includes(q) ||
          (d.email || "").toLowerCase().includes(q) ||
          (d.dossierRef || "").toLowerCase().includes(q) ||
          (LABELS_STATUTS[d.statut] || d.statut || "").toLowerCase().includes(q)
      )
    : dossiers;

  if (!filtres.length) {
    liste.innerHTML = `<p style="color:#64748b;">Aucun dossier partenaire correspondant à "${filtreTexte}".</p>`;
    return;
  }

  liste.innerHTML = filtres
    .map((d) => {
      const depotOk = Boolean(d.investissement?.depotConfirme) || Number(d.investissement?.montantRecu || 0) > 0;
      const dateJ90Default = d.finances?.dateConfirmationBenefice || new Date().toISOString().slice(0, 10);
      const pr = d.preuveRecente;

      return `
      <div data-dossier-id="${d.id}" style="border:1px solid ${depotOk ? "#10b981" : "#cbd5e1"};border-radius:12px;padding:14px;background:${depotOk ? "#f0fdf4" : "#f8fafc"};">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;margin-bottom:10px;">
          <div>
            <strong>${d.nom}</strong> — <code>${d.dossierRef}</code><br/>
            <span style="font-size:13px;color:#475569;">${d.type || "Partenariat"} • Durée : ${d.duree} • Tél : ${d.telephone || "—"}</span>
          </div>
          <span style="background:${depotOk ? "#047857" : "#0f294a"};color:#fff;padding:4px 10px;border-radius:999px;font-size:12px;align-self:flex-start;">
            ${depotOk ? "Dépôt confirmé • " : ""}${LABELS_STATUTS[d.statut] || d.statut}
          </span>
        </div>

        ${pr ? `
          <div style="margin-bottom:10px;padding:10px 12px;border-radius:10px;border:1px solid ${pr.confirmeAdmin ? "#86efac" : "#f59e0b"};background:${pr.confirmeAdmin ? "#ecfdf5" : "#fffbeb"};font-size:12.5px;color:#0f172a;">
            <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;">
              <div>
                <strong>Dernière preuve reçue :</strong> ${pr.moyen || "—"} • <strong>${Number(pr.montantFcfa || 0).toLocaleString("fr-FR")} FCFA</strong>
                • Réf. : <code>${pr.ref || "—"}</code> • Expéditeur : <strong>${pr.expediteur || "—"}</strong>
                • <em>${pr.confirmeAdmin ? "Confirmée" : "En attente"}</em>
              </div>
              ${!pr.confirmeAdmin ? `
                <button type="button" class="btn-confirmer-preuve" style="padding:6px 11px;border:none;border-radius:7px;background:#047857;color:#fff;font-weight:700;cursor:pointer;font-size:12px;">
                  Confirmer cette preuve &amp; lancer J+90 / J+365
                </button>
              ` : ""}
            </div>
            ${pr.previewUrl ? `<img src="${pr.previewUrl}" alt="Preuve" style="margin-top:8px;max-width:200px;border-radius:8px;border:1px solid #cbd5e1;" />` : ""}
          </div>
        ` : ""}

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:8px;margin-bottom:10px;">
          <label style="font-size:12px;">Statut dossier
            <select class="champ-statut" style="width:100%;padding:6px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;">
              ${STATUTS_DOSSIER.map(
                (st) => `<option value="${st}" ${st === d.statut ? "selected" : ""}>${LABELS_STATUTS[st]}</option>`
              ).join("")}
            </select>
          </label>
          <label style="font-size:12px;">UID compte lié (optionnel)
            <input class="champ-uid" type="text" value="${d.partnerUid}" placeholder="Firebase Auth UID" style="width:100%;padding:6px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;" />
          </label>
          <label style="font-size:12px;">Capital engagé (FCFA)
            <input class="champ-capital" type="number" value="${d.investissement.capitalEngage}" style="width:100%;padding:6px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;" />
          </label>
          <label style="font-size:12px;">Montant reçu / dépôt (FCFA)
            <input class="champ-recu" type="number" value="${d.investissement.montantRecu}" style="width:100%;padding:6px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;" />
          </label>
          <label style="font-size:12px;">Bénéfice net validé J+90 (FCFA)
            <input class="champ-benefice" type="number" value="${d.finances.beneficeNetValide}" style="width:100%;padding:6px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;" />
          </label>
          <label style="font-size:12px;">Départ décompte J+90 / J+365
            <input class="champ-date-j90" type="date" value="${dateJ90Default}" style="width:100%;padding:6px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;" />
          </label>
          <label style="font-size:12px;">Déjà payé (FCFA)
            <input class="champ-paye" type="number" value="${d.finances.paye}" style="width:100%;padding:6px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;" />
          </label>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:14px;margin-bottom:10px;font-size:12.5px;color:#0f294a;">
          <label style="display:flex;align-items:center;gap:6px;cursor:pointer;">
            <input type="checkbox" class="champ-depot-ok" ${depotOk ? "checked" : ""} />
            Confirmer dépôt (capital en vert)
          </label>
          <label style="display:flex;align-items:center;gap:6px;cursor:pointer;">
            <input type="checkbox" class="champ-benef-verse" ${d.finances?.beneficeVerse ? "checked" : ""} />
            Bénéfice J+90 déjà versé
          </label>
          <label style="display:flex;align-items:center;gap:6px;cursor:pointer;">
            <input type="checkbox" class="champ-capital-restitue" ${d.investissement?.capitalRestitue ? "checked" : ""} />
            Capital 1 an (J+365) restitué
          </label>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">
          <input class="champ-obs" type="text" value="${d.observation}" placeholder="Observation / motif de décision" style="padding:7px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;" />
          <input class="champ-contrat" type="text" value="${d.contrat.resume || `${d.contrat.version || "v1.0"} | ${d.contrat.statut || "non_depose"}`}" placeholder="Contrat (ex: v1.0 | signé)" style="padding:7px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;" />
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:8px;">
          <button type="button" class="btn-save-dossier" style="padding:7px 12px;border:none;border-radius:7px;background:#16a34a;color:#fff;font-weight:600;cursor:pointer;">Enregistrer, confirmer &amp; auditer</button>
          <button type="button" class="btn-relance-notif" style="padding:7px 12px;border:1px solid #0f294a;border-radius:7px;background:#fff;color:#0f294a;font-weight:600;cursor:pointer;">Notifier / Relancer</button>
        </div>
        <div class="feedback-ligne" style="margin-top:6px;font-size:12.5px;color:#15803d;"></div>
      </div>
    `;
    })
    .join("");
  liste.querySelectorAll("[data-dossier-id]").forEach((carte) => {
    const id = carte.getAttribute("data-dossier-id");
    const initial = dossiers.find((x) => x.id === id);
    const fb = carte.querySelector(".feedback-ligne");

    carte.querySelector(".btn-confirmer-preuve")?.addEventListener("click", async () => {
      try {
        const montantPreuve = nettoyerMontant(initial.preuveRecente?.montantFcfa);
        if (montantPreuve > 0) {
          carte.querySelector(".champ-recu").value = String(montantPreuve);
          if (!nettoyerMontant(carte.querySelector(".champ-capital").value)) {
            carte.querySelector(".champ-capital").value = String(montantPreuve);
          }
        }
        carte.querySelector(".champ-depot-ok").checked = true;
        carte.querySelector(".champ-statut").value = "actif";

        await sauvegarderDossierEtDeclencher(carte, initial, fb, {
          preuve: initial.preuveRecente,
          forcerActif: true
        });
        await rafraichirAdmin(true);
      } catch (err) {
        if (fb) {
          fb.style.color = "#991b1b";
          fb.textContent = `Erreur confirmation preuve : ${err?.code || err?.message || String(err)}`;
        }
      }
    });

    carte.querySelector(".btn-save-dossier")?.addEventListener("click", async () => {
      try {
        await sauvegarderDossierEtDeclencher(carte, initial, fb, {});
      } catch (err) {
        if (fb) {
          fb.style.color = "#991b1b";
          fb.textContent = `Erreur : ${err?.code || err?.message || String(err)}`;
        }
      }
    });

    carte.querySelector(".btn-relance-notif")?.addEventListener("click", async () => {
      try {
        const statut = carte.querySelector(".champ-statut").value;
        const partnerUid = carte.querySelector(".champ-uid").value.trim();
        const observation = carte.querySelector(".champ-obs").value.trim();

        const notifId = await enregistrerNotification(
          id,
          partnerUid,
          "relance_decision",
          `Relance dossier ${initial.dossierRef} (${LABELS_STATUTS[statut] || statut}) : ${observation || "Suivi en cours."}`
        );

        await journaliserAudit(auth.currentUser?.uid, "retry_partner_notification", id, { notifId });
        if (fb) fb.textContent = `Notification relancée (réf. ${notifId}).`;
      } catch (err) {
        if (fb) {
          fb.style.color = "#991b1b";
          fb.textContent = `Erreur relance : ${err?.code || err?.message || String(err)}`;
        }
      }
    });
  });
}

async function rafraichirAdmin(forcerRecharge = true) {
  if (!auth.currentUser) {
    setEtatAdmin("Connectez-vous à l'espace admin pour charger les dossiers partenaires.", true);
    return;
  }

  try {
    if (forcerRecharge || cacheDossiers.length === 0) {
      setEtatAdmin("Chargement des dossiers partenaires...");
      [cacheDossiers, cacheComptes] = await Promise.all([
        chargerDossiersCombines(),
        chargerComptesPartenaires()
      ]);
    }
    const filtre = document.getElementById("filtrePartenaireRef")?.value || "";
    rendreKpis(cacheDossiers);
    rendreListe(cacheDossiers, filtre);
    rendreComptes(cacheComptes);
    setEtatAdmin(`${cacheDossiers.length} dossier(s) • ${cacheComptes.length} compte(s) chargé(s).`);
  } catch (err) {
    setEtatAdmin(`Accès refusé ou erreur : ${err?.code || err?.message || String(err)}`, true);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  creerSectionAdmin();

  document.getElementById("btnChargerPartenairesV1")?.addEventListener("click", () => rafraichirAdmin(true));
  document.getElementById("filtrePartenaireRef")?.addEventListener("input", () => rafraichirAdmin(false));

  onAuthStateChanged(auth, async (user) => {
    if (!user) {
      setEtatAdmin("En attente de connexion administrateur.", false);
      return;
    }
    await getDoc(doc(db, "admins", user.uid)).catch(() => null);
    rafraichirAdmin(true);
  });
});
