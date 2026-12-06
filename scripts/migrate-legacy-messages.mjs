import { applicationDefault, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

if (!globalThis.process.env.GOOGLE_APPLICATION_CREDENTIALS && !globalThis.process.env.FIREBASE_CONFIG) {
  throw new Error(
    "Set GOOGLE_APPLICATION_CREDENTIALS or FIREBASE_CONFIG. Never embed service-account credentials."
  );
}

initializeApp({ credential: applicationDefault(), projectId: globalThis.process.env.GCLOUD_PROJECT });

const db = getFirestore();
const legacyUsers = await db.collection("users").get();

for (const userDoc of legacyUsers.docs) {
  const data = userDoc.data();
  const uid = userDoc.id;
  const batch = db.batch();
  if (typeof data.username === "string") {
    batch.set(db.collection("usernameReservations").doc(data.username.toLowerCase()), {
      uid,
      username: data.username.toLowerCase(),
      status: "active",
      migratedAt: new Date(),
    });
  }
  batch.set(db.collection("publicProfiles").doc(uid), {
    id: uid,
    username: data.username || "",
    name: data.name || "",
    avatar: data.avatar || "",
    bio: data.bio || "",
    lastSeen: typeof data.lastSeen === "number" ? data.lastSeen : Date.now(),
  });
  batch.set(db.collection("privateProfiles").doc(uid), {
    id: uid,
    email: data.email || "",
  });
  await batch.commit();
}

const legacyThreads = await db.collection("messages").get();
let migratedCount = 0;
for (const threadDoc of legacyThreads.docs) {
  const data = threadDoc.data();
  if (!Array.isArray(data.messages)) continue;
  for (const [index, message] of data.messages.entries()) {
    if (!message || typeof message !== "object") continue;
    const entryRef = db
      .collection("messages")
      .doc(threadDoc.id)
      .collection("entries")
      .doc(`legacy-${index}`);
    const existing = await entryRef.get();
    if (existing.exists) continue;
    await entryRef.set({
      sId: typeof message.sId === "string" ? message.sId : "",
      ...(typeof message.text === "string" ? { text: message.text.slice(0, 2000) } : {}),
      ...(typeof message.image === "string" ? { image: message.image.slice(0, 2048) } : {}),
      createdAt: message.createdAt || new Date(),
    });
    migratedCount += 1;
  }
}

globalThis.console.log(`Migrated ${legacyUsers.size} profiles and ${migratedCount} legacy messages.`);
