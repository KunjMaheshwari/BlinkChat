import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";

initializeApp();

const USERNAME = /^[a-z0-9_.-]{3,24}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeUsername(value) {
  if (typeof value !== "string") return "";
  return Array.from(value)
    .filter((character) => {
      const code = character.charCodeAt(0);
      return code > 31 && code !== 127;
    })
    .join("")
    .trim()
    .toLowerCase()
    .slice(0, 24);
}

export const registerAccount = onCall(async (request) => {
  const username = normalizeUsername(request.data?.username);
  const email =
    typeof request.data?.email === "string"
      ? request.data.email.trim().toLowerCase().slice(0, 254)
      : "";
  const password =
    typeof request.data?.password === "string" ? request.data.password : "";

  if (!USERNAME.test(username)) {
    throw new HttpsError("invalid-argument", "Invalid username");
  }
  if (!EMAIL.test(email) || email.length > 254) {
    throw new HttpsError("invalid-argument", "Invalid email address");
  }
  if (password.length < 8 || password.length > 128 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    throw new HttpsError("invalid-argument", "Invalid password");
  }

  const db = getFirestore();
  const auth = getAuth();
  const reservationRef = db.collection("usernameReservations").doc(username);
  let uid = null;

  try {
    await db.runTransaction(async (transaction) => {
      const current = await transaction.get(reservationRef);
      if (current.exists) {
        throw new HttpsError("already-exists", "Username already taken");
      }

      const temporaryUid = `pending-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      transaction.create(reservationRef, {
        uid: temporaryUid,
        username,
        email,
        status: "pending",
        createdAt: new Date(),
      });
      return temporaryUid;
    });

    const user = await auth.createUser({
      email,
      password,
      emailVerified: false,
      displayName: username,
    });
    uid = user.uid;

    await db.runTransaction(async (transaction) => {
      const current = await transaction.get(reservationRef);
      if (!current.exists || current.data()?.status !== "pending") {
        throw new HttpsError("already-exists", "Username already taken");
      }
      transaction.update(reservationRef, { uid, status: "active" });
    });

    await db.runTransaction(async (transaction) => {
      transaction.set(db.collection("users").doc(uid), {
        id: uid,
        username,
        email,
        name: "",
        avatar: "",
        bio: "Hey, There i am using chat app",
        lastSeen: Date.now(),
      });
      transaction.set(db.collection("privateProfiles").doc(uid), {
        id: uid,
        email,
      });
      transaction.set(db.collection("publicProfiles").doc(uid), {
        id: uid,
        username,
        name: "",
        avatar: "",
        bio: "Hey, There i am using chat app",
        lastSeen: Date.now(),
      });
      transaction.set(db.collection("chats").doc(uid), { chatsData: [] });
    });

    const customToken = await auth.createCustomToken(uid);
    return { uid, customToken, username };
  } catch (error) {
    if (uid) {
      await auth.deleteUser(uid).catch(() => {});
    }
    await reservationRef.delete().catch(() => {});
    if (error instanceof HttpsError) throw error;
    throw new HttpsError("internal", "Registration failed");
  }
});
