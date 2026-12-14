/**
 * Firebase Connection (src/firebase.js)
 * -------------------------------------
 * Connects DayBuddy to Google Firebase in the cloud:
 * - auth: handles user accounts (Sign in, Create account, Sign out)
 * - db:   the Firestore cloud database that stores activities, links, and roles
 * - withSecondaryFirebase: helper that lets a parent create a child login
 *   without signing the parent out of their own account
 */

import { deleteApp, getApps, initializeApp } from "firebase/app";
import { getAuth, initializeAuth, inMemoryPersistence } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getAnalytics, isSupported } from "firebase/analytics";

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
export const firebaseConfig = {
  apiKey: "AIzaSyDU2SMUCNRsZKRRJcxS8SpYN4P0bd-zKyc",
  authDomain: "daybuddy-edb0c.firebaseapp.com",
  projectId: "daybuddy-edb0c",
  storageBucket: "daybuddy-edb0c.firebasestorage.app",
  messagingSenderId: "145611191533",
  appId: "1:145611191533:web:76300284e0350d8ce048e4",
  measurementId: "G-KW2KGV5V7X"
};

// Initialize primary Firebase app
export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

isSupported().then((supported) => {
  if (supported) getAnalytics(app);
});

/**
 * Creates a short-lived secondary Firebase app with in-memory auth persistence.
 * Allows a signed-in parent to create & link a child account without signing out.
 */
export async function withSecondaryFirebase(task) {
  const name = `daybuddy-child-creator-${Date.now()}`;
  const existing = getApps().find((a) => a.name === name);
  const secondaryApp = existing || initializeApp(firebaseConfig, name);
  const secondaryAuth = initializeAuth(secondaryApp, {
    persistence: inMemoryPersistence
  });
  const secondaryDb = getFirestore(secondaryApp);
  try {
    return await task({ auth: secondaryAuth, db: secondaryDb });
  } finally {
    await deleteApp(secondaryApp).catch(() => {});
  }
}