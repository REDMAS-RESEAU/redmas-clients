import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";

import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  getDocs,
  addDoc,
  arrayUnion,
  serverTimestamp,
  increment
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyCc55xmBR48bA_BPLZDQMtK21K_rTDoeB8",
  authDomain: "le-client.firebaseapp.com",
  projectId: "le-client",
  storageBucket: "le-client.firebasestorage.app",
  messagingSenderId: "1075520004944",
  appId: "1:1075520004944:web:46f84532b6860255d88255",
  measurementId: "G-WCDPBZM3VD"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);

export {
  app,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  getDocs,
  addDoc,
  arrayUnion,
  serverTimestamp,
  increment
};

if (typeof window !== "undefined") {
  window.REDMAS_FIREBASE_DB = db;

  // Envoi d'une preuve de virement vers Firestore
  window.REDMAS_FIRESTORE_ADD_PROOF = async (payload) => {
    const ref = await addDoc(collection(db, "partnerProofs"), {
      ...(payload || {}),
      confirmeAdmin: false,
      dateCreation: serverTimestamp()
    });
    return ref.id;
  };

  // Enregistrer un compte partenaire créé dans Firestore (visible côté Admin)
  window.REDMAS_FIRESTORE_SAVE_ACCOUNT = async (account) => {
    if (!account?.key) return false;
    await setDoc(
      doc(db, "partnerAccounts", account.key),
      {
        nomComplet: account.nomComplet || "",
        dossierRef: account.dossierRef || "",
        actif: false,
        dateCreation: serverTimestamp(),
        dateMiseAJour: serverTimestamp()
      },
      { merge: true }
    );
    return true;
  };

  // Lire le statut confirmé depuis Firestore (pour lancer le décompte sur TOUS les téléphones)
  window.REDMAS_FIRESTORE_GET_PARTNER_STATUS = async (dossierRef, nomComplet) => {
    const snap = await getDocs(collection(db, "partnerPublicStatus"));
    const refCible = String(dossierRef || "").trim().toUpperCase();
    const nomCible = String(nomComplet || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();

    let trouve = null;
    snap.forEach((docSnap) => {
      if (trouve) return;
      const data = docSnap.data() || {};
      const matchRef = refCible && String(data.dossierRef || "").trim().toUpperCase() === refCible;
      const dataNom = String(data.nom || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
      const matchNom = nomCible && dataNom === nomCible;
      if (matchRef || matchNom) {
        trouve = { id: docSnap.id, ...data };
      }
    });
    return trouve;
  };
}
