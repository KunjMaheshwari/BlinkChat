import { initializeApp } from "firebase/app";
import {
  connectAuthEmulator,
  getAuth,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  signInWithCustomToken,
} from "firebase/auth";
import {
  connectFirestoreEmulator,
  getFirestore,
} from "firebase/firestore";
import { connectStorageEmulator, getStorage } from "firebase/storage";
import {
  connectFunctionsEmulator,
  getFunctions,
  httpsCallable,
} from "firebase/functions";
import { toast } from "react-toastify";
import {
  formatFirebaseError,
  validateEmail,
  validatePassword,
  validateUsername,
} from "../lib/validation";

const requiredFirebaseEnv = [
  "VITE_FIREBASE_API_KEY",
  "VITE_FIREBASE_AUTH_DOMAIN",
  "VITE_FIREBASE_PROJECT_ID",
  "VITE_FIREBASE_STORAGE_BUCKET",
  "VITE_FIREBASE_MESSAGING_SENDER_ID",
  "VITE_FIREBASE_APP_ID",
];

const missingFirebaseEnv = requiredFirebaseEnv.filter(
  (name) => !import.meta.env[name]
);

if (missingFirebaseEnv.length > 0) {
  throw new Error(
    `Missing Firebase environment variables: ${missingFirebaseEnv.join(", ")}`
  );
}

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);
const functions = getFunctions(app, "us-central1");

if (import.meta.env.VITE_USE_FIREBASE_EMULATOR === "true") {
  connectAuthEmulator(
    auth,
    `http://127.0.0.1:${import.meta.env.VITE_FIREBASE_AUTH_EMULATOR_PORT || "18099"}`,
    { disableWarnings: true }
  );
  connectFirestoreEmulator(
    db,
    "127.0.0.1",
    Number(import.meta.env.VITE_FIREBASE_FIRESTORE_EMULATOR_PORT || "18080")
  );
  connectStorageEmulator(
    storage,
    "127.0.0.1",
    Number(import.meta.env.VITE_FIREBASE_STORAGE_EMULATOR_PORT || "19199")
  );
  connectFunctionsEmulator(
    functions,
    "127.0.0.1",
    Number(import.meta.env.VITE_FIREBASE_FUNCTIONS_EMULATOR_PORT || "15001")
  );
}

const signup = async (username, email, password) => {
  const usernameCheck = validateUsername(username);
  if (!usernameCheck.valid) {
    toast.error(usernameCheck.error);
    return false;
  }

  const emailCheck = validateEmail(email);
  if (!emailCheck.valid) {
    toast.error(emailCheck.error);
    return false;
  }

  const passwordCheck = validatePassword(password);
  if (!passwordCheck.valid) {
    toast.error(passwordCheck.error);
    return false;
  }

  try {
    const registerAccount = httpsCallable(functions, "registerAccount");
    const result = await registerAccount({
      username: usernameCheck.value,
      email: emailCheck.value,
      password,
    });
    const customToken = result.data?.customToken;
    if (!customToken) {
      throw new Error("Registration did not return a valid session");
    }
    await signInWithCustomToken(auth, customToken);

    return true;
  } catch (error) {
    toast.error(formatFirebaseError(error));
    return false;
  }
};

const login = async (email, password) => {
  const emailCheck = validateEmail(email);
  if (!emailCheck.valid) {
    toast.error(emailCheck.error);
    return false;
  }
  if (typeof password !== "string" || !password) {
    toast.error("Password is required");
    return false;
  }

  try {
    await signInWithEmailAndPassword(auth, emailCheck.value, password);
    return true;
  } catch (error) {
    toast.error(formatFirebaseError(error));
    return false;
  }
};

const logout = async () => {
  try {
    await signOut(auth);
    return true;
  } catch (error) {
    toast.error(formatFirebaseError(error));
    return false;
  }
};

const resetPass = async (email) => {
  const emailCheck = validateEmail(email);
  if (!emailCheck.valid) {
    toast.error(emailCheck.error);
    return false;
  }

  try {
    await sendPasswordResetEmail(auth, emailCheck.value);
    toast.success("If an account exists for this email, a password reset link has been sent.");
    return true;
  } catch (error) {
    if (error?.code === "auth/user-not-found") {
      // Prevent account/email enumeration by returning the same generic message.
      toast.success("If an account exists for this email, a password reset link has been sent.");
      return true;
    }
    toast.error(formatFirebaseError(error));
    return false;
  }
};

export { auth, db, storage, login, signup, logout, resetPass };
