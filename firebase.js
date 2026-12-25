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
  window.REDMAS_FIRESTORE_ADD_PROOF = async (payload) => {
    const ref = await addDoc(collection(db, "partnerProofs"), {
      ...(payload || {}),
      confirmeAdmin: false,
      dateCreation: serverTimestamp()
    });
    return ref.id;
  };
}
