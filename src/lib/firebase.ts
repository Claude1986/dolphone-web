import { initializeApp, getApps, FirebaseApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  OAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
  onAuthStateChanged as firebaseOnAuthStateChanged,
  User,
  Auth,
  NextOrObserver,
  Unsubscribe,
} from "firebase/auth";

// Firebase configuration - replace with your actual config
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

// Check if Firebase config is valid
const isConfigValid = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);

// Initialize Firebase lazily
let app: FirebaseApp | null = null;
let auth: Auth | null = null;

function getFirebaseAuth(): Auth | null {
  if (typeof window === "undefined") return null;

  if (!isConfigValid) {
    console.warn("Firebase config is not valid. Auth features will not work.");
    return null;
  }

  if (!app) {
    app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
  }

  if (!auth) {
    auth = getAuth(app);
  }

  return auth;
}

// Providers (lazy initialized)
let googleProvider: GoogleAuthProvider | null = null;
let appleProvider: OAuthProvider | null = null;

function getGoogleProvider(): GoogleAuthProvider {
  if (!googleProvider) {
    googleProvider = new GoogleAuthProvider();
  }
  return googleProvider;
}

function getAppleProvider(): OAuthProvider {
  if (!appleProvider) {
    appleProvider = new OAuthProvider("apple.com");
    appleProvider.addScope("email");
    appleProvider.addScope("name");
  }
  return appleProvider;
}

// Auth functions
export async function signInWithGoogle(): Promise<User> {
  const authInstance = getFirebaseAuth();
  if (!authInstance) {
    throw new Error("Firebase is not initialized");
  }
  const result = await signInWithPopup(authInstance, getGoogleProvider());
  return result.user;
}

export async function signInWithApple(): Promise<User> {
  const authInstance = getFirebaseAuth();
  if (!authInstance) {
    throw new Error("Firebase is not initialized");
  }
  const result = await signInWithPopup(authInstance, getAppleProvider());
  return result.user;
}

export async function signOut(): Promise<void> {
  const authInstance = getFirebaseAuth();
  if (!authInstance) return;
  await firebaseSignOut(authInstance);
}

export async function getIdToken(): Promise<string | null> {
  const authInstance = getFirebaseAuth();
  if (!authInstance) return null;
  const user = authInstance.currentUser;
  if (!user) return null;
  return user.getIdToken();
}

export async function refreshIdToken(): Promise<string | null> {
  const authInstance = getFirebaseAuth();
  if (!authInstance) return null;
  const user = authInstance.currentUser;
  if (!user) return null;
  return user.getIdToken(true);
}

export function onAuthStateChanged(callback: NextOrObserver<User | null>): Unsubscribe {
  const authInstance = getFirebaseAuth();
  if (!authInstance) {
    // Return a no-op unsubscribe function
    if (typeof callback === "function") {
      // Call with null immediately to indicate no user
      callback(null);
    }
    return () => {};
  }
  return firebaseOnAuthStateChanged(authInstance, callback);
}

export { getFirebaseAuth as auth };
export type { User };
