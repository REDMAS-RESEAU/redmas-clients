import {
  doc,
  getDoc,
  setDoc,
  collection,
  query,
  orderBy,
  limit,
  getDocs,
  increment,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

function getDateClé(offsetJours = 0) {
  const d = new Date();
  d.setDate(d.getDate() - offsetJours);
  const année = d.getFullYear();
  const mois = String(d.getMonth() + 1).padStart(2, "0");
  const jour = String(d.getDate()).padStart(2, "0");
  return `${année}-${mois}-${jour}`;
}

export async function enregistrerVisiteJour(db) {
  const aujourdHui = getDateClé(0);
  const cleSession = `redmas_visite_${aujourdHui}`;

  if (sessionStorage.getItem(cleSession)) {
    return;
  }

  const ref = doc(db, "stats_visites", aujourdHui);
  await setDoc(
    ref,
    {
      date: aujourdHui,
      visites: increment(1),
      derniereMaj: serverTimestamp()
    },
    { merge: true }
  );

  sessionStorage.setItem(cleSession, "1");
}

export async function chargerApercuVisites(db) {
  const aujourdHui = getDateClé(0);
  const snapJour = await getDoc(doc(db, "stats_visites", aujourdHui));
  const visitesJour = snapJour.exists() ? snapJour.data().visites || 0 : 0;

  const q = query(
    collection(db, "stats_visites"),
    orderBy("date", "desc"),
    limit(7)
  );
  const snapSemaine = await getDocs(q);

  let total7Jours = 0;
  const historique = [];
  snapSemaine.forEach((docSnap) => {
    const data = docSnap.data();
    const v = data.visites || 0;
    total7Jours += v;
    historique.push({ date: data.date || docSnap.id, visites: v });
  });

  return { aujourdHui, visitesJour, total7Jours, historique };
}
