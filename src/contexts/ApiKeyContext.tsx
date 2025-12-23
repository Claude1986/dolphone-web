"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from "react";

const API_KEY_STORAGE_KEY = "dolphone_user_api_key";

interface ApiKeyContextType {
  /** User's own Gemini API key (null if not configured) */
  apiKey: string | null;
  /** Whether user has configured their own API key */
  hasOwnApiKey: boolean;
  /** Whether direct connection mode is enabled (using user's own API key) */
  isDirectMode: boolean;
  /** Set the user's API key */
  setApiKey: (key: string | null) => void;
  /** Clear the user's API key */
  clearApiKey: () => void;
  /** Validate API key format (basic check) */
  validateApiKey: (key: string) => boolean;
  /** Whether the context is still loading */
  isLoading: boolean;
}

const ApiKeyContext = createContext<ApiKeyContextType | undefined>(undefined);

export function ApiKeyProvider({ children }: { children: ReactNode }) {
  const [apiKey, setApiKeyState] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Load API key from localStorage on mount
  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const stored = localStorage.getItem(API_KEY_STORAGE_KEY);
        if (stored) {
          setApiKeyState(stored);
        }
      } catch (error) {
        console.error("Error loading API key from localStorage:", error);
      }
      setIsLoading(false);
    }
  }, []);

  // Set API key and persist to localStorage
  const setApiKey = useCallback((key: string | null) => {
    if (typeof window !== "undefined") {
      try {
        if (key) {
          localStorage.setItem(API_KEY_STORAGE_KEY, key);
        } else {
          localStorage.removeItem(API_KEY_STORAGE_KEY);
        }
        setApiKeyState(key);
      } catch (error) {
        console.error("Error saving API key to localStorage:", error);
      }
    }
  }, []);

  // Clear API key
  const clearApiKey = useCallback(() => {
    setApiKey(null);
  }, [setApiKey]);

  // Basic API key format validation
  // Gemini API keys typically start with "AIza" and are 39 characters
  const validateApiKey = useCallback((key: string): boolean => {
    if (!key || typeof key !== "string") return false;
    // Basic format check: starts with AIza and is reasonable length
    return key.startsWith("AIza") && key.length >= 35 && key.length <= 50;
  }, []);

  const hasOwnApiKey = !!apiKey;
  const isDirectMode = hasOwnApiKey;

  return (
    <ApiKeyContext.Provider
      value={{
        apiKey,
        hasOwnApiKey,
        isDirectMode,
        setApiKey,
        clearApiKey,
        validateApiKey,
        isLoading,
      }}
    >
      {children}
    </ApiKeyContext.Provider>
  );
}

export function useApiKey() {
  const context = useContext(ApiKeyContext);
  if (context === undefined) {
    throw new Error("useApiKey must be used within an ApiKeyProvider");
  }
  return context;
}
