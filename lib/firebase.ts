import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Firebase web config is not secret. It identifies your project; Firebase rules protect the data.
const cfg = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const firebaseReady = Boolean(cfg.apiKey && cfg.projectId && cfg.appId);
export const firestoreEnabled =
  firebaseReady &&
  (process.env.NODE_ENV === "production" ||
    process.env.NEXT_PUBLIC_FIRESTORE_ENABLED !== "false");

const app =
  firebaseReady && typeof window !== "undefined"
    ? getApps().length
      ? getApp()
      : initializeApp(cfg)
    : null;

export const auth = app ? getAuth(app) : null;

export const db = app && firestoreEnabled ? getFirestore(app) : null;
