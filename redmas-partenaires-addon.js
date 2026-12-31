import { auth, db } from "./firebase.js";
import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";
import {
  collection,
  query,
  where,
  getDocs,
  doc,
  getDoc
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const STATUTS_LIBELLES = {
  "En attente": "Reçue — en attente d'examen",
  "recue": "Reçue",
  "a_examiner": "À examiner",
  "en_cours": "En cours d'examen",
  "infos_requises": "Informations requises",
  "acceptee_principe": "Acceptée — principe (hors activation financière)",
  "non_retenue": "Non retenue",
  "en_formalisation": "En formalisation",
  "actif": "Partenariat actif",
  "suspendu_cloture": "Suspendu / clôturé"
};

function formaterMontant(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return "—";
  return `${Math.round(n).toLocaleString("fr-FR")} FCFA`;
}

function creerBlocSuiviDiscret() {
  const ctaBox = document.querySelector(".cta-box");
  if (!ctaBox || document.getElementById("redmasPartenaireSuiviAddon")) return null;

  const box = document.createElement("section");
  box.id = "redmasPartenaireSuiviAddon";
  box.className = "card";
  box.style.marginTop = "16px";
  box.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;">
      <div>
        <h3 style="margin:0 0 4px;">Suivi de dossier &amp; redevance (optionnel)</h3>
        <p style="margin:0;font-size:13.5px;color:#64748b;">
          Consultez l'état de votre candidature par e-mail ou référence sans créer de compte Auth obligatoire.
        </p>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
        <input
          type="text"
          id="suiviDossierRef"
          placeholder="N° dossier ou e-mail"
          style="padding:9px 12px;border:1px solid #cbd5e1;border-radius:9px;font-size:13.5px;min-width:200px;"
        />
        <button type="button" id="btnVerifierSuivi" class="btn-secondary">Vérifier</button>
      </div>
    </div>
    <div id="suiviResultatAddon" style="margin-top:14px;display:none;"></div>
  `;

  ctaBox.insertAdjacentElement("afterend", box);
  return box;
}

function rendreResultatPublic(container, data, messageErreur = "") {
  if (!container) return;
  container.style.display = "block";

  if (messageErreur) {
    container.innerHTML = `<div class="info-note">${messageErreur}</div>`;
    return;
  }

  if (!data) {
    container.innerHTML = `
      <div class="info-note">
        Aucun dossier trouvé pour ce critère. Vérifiez l'e-mail ou la référence transmise par le Bureau d'Ifangni.
      </div>
    `;
    return;
  }

  const statutLabel = STATUTS_LIBELLES[data.statut] || data.statut || "En attente";
  const ratio = data.repartitionResume || "40 % / 60 % sur bénéfice net validé (hors capital)";

  container.innerHTML = `
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;">
      <div class="ratio-box">
        <strong>Mon dossier</strong><br/>
        Référence : <strong>${data.dossierRef || data.id || "—"}</strong><br/>
        Candidat : <strong>${data.nom || "—"}</strong><br/>
        Statut : <strong>${statutLabel}</strong><br/>
        Observation : ${data.observation || "Aucune observation particulière."}
      </div>
      <div class="ratio-box">
        <strong>Cadre de redevance</strong><br/>
        Règle : <strong>${ratio}</strong><br/>
        Contrat : ${data.contratResume || "En préparation / validation"}<br/>
        Détails financiers complets : disponibles via l'administration REDMAS.
      </div>
    </div>
  `;
}

function rendreResultatComplet(container, data) {
  if (!container) return;
  container.style.display = "block";

  const statutLabel = STATUTS_LIBELLES[data.statut] || data.statut || "En attente";
  const invest = data.investissement || {};
  const finances = data.finances || {};
  const messages = Array.isArray(data.messages) ? data.messages : [];
  const documents = Array.isArray(data.documents) ? data.documents : [];

  const msgHtml = messages.length
    ? `<ul style="margin:6px 0 0;padding-left:18px;font-size:13.5px;">${messages
        .slice(0, 5)
        .map((m) => `<li><strong>${m.date || ""}</strong> — ${m.texte || ""}</li>`)
        .join("")}</ul>`
    : `<p style="margin:6px 0 0;font-size:13.5px;color:#64748b;">Aucune notification enregistrée.</p>`;

  const docHtml = documents.length
    ? `<ul style="margin:6px 0 0;padding-left:18px;font-size:13.5px;">${documents
        .map((d) => `<li>${d.titre || "Document"} (v${d.version || "1"} — ${d.statut || "disponible"})</li>`)
        .join("")}</ul>`
    : `<p style="margin:6px 0 0;font-size:13.5px;color:#64748b;">Aucun document contractuel publié pour l'instant.</p>`;

  container.innerHTML = `
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;">
      <div class="ratio-box">
        <strong>Mon dossier</strong><br/>
        Référence : <strong>${data.reference || data.id || "—"}</strong><br/>
        Statut : <strong>${statutLabel}</strong><br/>
        Observation : ${data.observation || "Aucune observation particulière."}
      </div>
      <div class="ratio-box">
        <strong>Mon partenariat &amp; capital</strong><br/>
        Capital engagé : <strong>${formaterMontant(invest.capitalEngage)}</strong><br/>
        Montant reçu : <strong>${formaterMontant(invest.montantRecu)}</strong><br/>
        Équipement / affectation : ${invest.affectation || "Non précisé"}
      </div>
      <div class="ratio-box">
        <strong>Suivi financier (validé)</strong><br/>
        Bénéfice net validé : <strong>${formaterMontant(finances.beneficeNetValide)}</strong><br/>
        Part 40 % / 60 % : ${formaterMontant(finances.part40)} / ${formaterMontant(finances.part60)}<br/>
        Payé / Reste à payer : ${formaterMontant(finances.paye)} / ${formaterMontant(finances.resteAPayer)}
      </div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;margin-top:12px;">
      <div class="card" style="margin:0;padding:14px;">
        <h4 style="margin:0 0 4px;color:#0f294a;">Notifications</h4>
        ${msgHtml}
      </div>
      <div class="card" style="margin:0;padding:14px;">
        <h4 style="margin:0 0 4px;color:#0f294a;">Mes documents &amp; contrat</h4>
        ${docHtml}
      </div>
    </div>
  `;
}

async function rechercherStatutPublic(valeur) {
  const propre = (valeur || "").trim();
  if (!propre) return { data: null, erreur: "Saisissez un numéro de dossier ou un e-mail." };

  const pubRef = collection(db, "partnerPublicStatus");

  const parRef = await getDocs(query(pubRef, where("dossierRef", "==", propre)));
  if (!parRef.empty) {
    const d = parRef.docs[0];
    return { data: { id: d.id, ...d.data() }, erreur: "" };
  }

  const emailNorm = propre.toLowerCase();
  const parEmail = await getDocs(query(pubRef, where("emailLower", "==", emailNorm)));
  if (!parEmail.empty) {
    const d = parEmail.docs[0];
    return { data: { id: d.id, ...d.data() }, erreur: "" };
  }

  return { data: null, erreur: "" };
}

async function chargerCompteConnecte(user) {
  const container = document.getElementById("suiviResultatAddon");
  if (!user || !container) return;

  try {
    const accSnap = await getDoc(doc(db, "partnerAccounts", user.uid));
    if (!accSnap.exists()) return;
    const acc = accSnap.data();
    const dossierId = acc.applicationId || acc.dossierId;
    if (!dossierId) return;

    const appSnap = await getDoc(doc(db, "partnerApplications", dossierId));
    if (!appSnap.exists()) return;

    const appData = appSnap.data();
    const msgSnap = await getDocs(
      query(collection(db, "partnerMessages"), where("partnerUid", "==", user.uid))
    );
    const docSnap = await getDocs(
      query(collection(db, "partnerDocuments"), where("partnerUid", "==", user.uid))
    );

    rendreResultatComplet(container, {
      id: dossierId,
      reference: appData.dossierRef || dossierId,
      ...appData,
      messages: msgSnap.docs.map((x) => x.data()),
      documents: docSnap.docs.map((x) => x.data())
    });
  } catch (e) {
    console.warn("Addon suivi partenaire (lecture différée) :", e);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  creerBlocSuiviDiscret();

  const btn = document.getElementById("btnVerifierSuivi");
  const input = document.getElementById("suiviDossierRef");
  const container = document.getElementById("suiviResultatAddon");

  btn?.addEventListener("click", async () => {
    if (!container) return;
    container.style.display = "block";
    container.innerHTML = `<div class="info-note">Recherche en cours...</div>`;
    try {
      const { data, erreur } = await rechercherStatutPublic(input?.value || "");
      rendreResultatPublic(container, data, erreur);
    } catch (e) {
      rendreResultatPublic(
        container,
        null,
        `Consultation indisponible (${e?.code || e?.message || "erreur"}).`
      );
    }
  });

  onAuthStateChanged(auth, (user) => {
    if (user) chargerCompteConnecte(user);
  });
});
window.REDMAS_FIRESTORE_CHECK_CANDIDATURE = async function (key, nomComplet) {
  const cibleKey = String(key || "").trim().toUpperCase();
  const cibleNom = String(nomComplet || "").trim().toLowerCase();

  for (const nomCol of ["partenaires", "partnerApplications"]) {
    try {
      const snap = await getDocs(collection(db, nomCol));
      for (const docSnap of snap.docs) {
        const data = docSnap.data() || {};
        const nomDoc = String(data.nom || data.nomComplet || data.candidat || "").trim().toLowerCase();
        const keyDoc = String(data.cle || data.key || nomDoc)
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/[^A-Z0-9]+/gi, "_")
          .replace(/^_+|_+$/g, "")
          .toUpperCase();

        if ((cibleKey && keyDoc === cibleKey) || (cibleNom && nomDoc === cibleNom)) {
          return {
            id: docSnap.id,
            collection: nomCol,
            dossierRef: data.dossierRef || docSnap.id
          };
        }
      }
    } catch (err) {
      console.warn("Vérification candidature ignorée sur", nomCol, ":", err?.code || err);
    }
  }
  return null;
};

