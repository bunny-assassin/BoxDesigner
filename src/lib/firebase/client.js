// Firebase Web SDK initialization (client-side, browser only).
// Firestore replaces the SQLite/SQLAlchemy backend from the original spec.

import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

/** True when a real Firebase project is configured. */
export function isFirebaseConfigured() {
  return (
    process.env.NEXT_PUBLIC_USE_SEED_ONLY !== 'true' &&
    Boolean(firebaseConfig.apiKey && firebaseConfig.projectId)
  );
}

let dbInstance = null;

/** Lazily create (or reuse) the Firestore instance. Returns null if unconfigured. */
export function getDb() {
  if (!isFirebaseConfigured()) return null;
  if (dbInstance) return dbInstance;
  const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  dbInstance = getFirestore(app);
  return dbInstance;
}
