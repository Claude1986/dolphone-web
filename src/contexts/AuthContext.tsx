"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import {
  onAuthStateChanged,
  signInWithGoogle,
  signInWithApple,
  signOut,
  User as FirebaseUser,
} from "@/lib/firebase";
import { verifyAuth } from "@/lib/api";
import type { User, Subscription } from "@/types";

interface AuthContextType {
  firebaseUser: FirebaseUser | null;
  user: User | null;
  subscription: Subscription | null;
  loading: boolean;
  error: string | null;
  signInWithGoogle: () => Promise<void>;
  signInWithApple: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Sync with backend after Firebase auth
  const syncWithBackend = async (fbUser: FirebaseUser | null) => {
    if (!fbUser) {
      setUser(null);
      setSubscription(null);
      return;
    }

    try {
      const { data, error: apiError } = await verifyAuth();
      if (apiError) {
        console.error("Backend sync failed:", apiError);
        setError(apiError);
        return;
      }

      if (data) {
        setUser(data.user as User);
        setSubscription(data.subscription as Subscription | null);
        setError(null);
      }
    } catch (err) {
      console.error("Backend sync error:", err);
      setError("Failed to sync with server");
    }
  };

  // Listen to Firebase auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(async (fbUser) => {
      setFirebaseUser(fbUser);
      await syncWithBackend(fbUser);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleSignInWithGoogle = async () => {
    setLoading(true);
    setError(null);
    try {
      const fbUser = await signInWithGoogle();
      await syncWithBackend(fbUser);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleSignInWithApple = async () => {
    setLoading(true);
    setError(null);
    try {
      const fbUser = await signInWithApple();
      await syncWithBackend(fbUser);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    setLoading(true);
    try {
      await signOut();
      setUser(null);
      setSubscription(null);
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const refreshUser = async () => {
    await syncWithBackend(firebaseUser);
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        user,
        subscription,
        loading,
        error,
        signInWithGoogle: handleSignInWithGoogle,
        signInWithApple: handleSignInWithApple,
        signOut: handleSignOut,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
