"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from "react";
import { Locale, locales, enabledLocales, EnabledLocale, getMessages, getNestedValue, Messages, getLanguageLabel } from "@/i18n";
import { getSettings, updateSettings } from "@/lib/api";
import { useAuth } from "./AuthContext";

interface LanguageContextType {
  locale: Locale;
  /** Human-readable language label for prompt placeholder replacement (e.g., "English", "Chinese (中文)") */
  languageLabel: string;
  setLocale: (locale: Locale) => Promise<void>;
  t: (key: string) => string;
  messages: Messages;
  isLoading: boolean;
}

const LanguageContext = createContext<LanguageContextType | undefined>(
  undefined
);

// Get initial locale from URL param, localStorage, or browser (only enabled locales)
function getInitialLocale(): EnabledLocale {
  if (typeof window === "undefined") {
    return "en";
  }

  // Check URL parameter first (highest priority)
  const urlParams = new URLSearchParams(window.location.search);
  const urlLang = urlParams.get("lang");
  if (urlLang && enabledLocales.includes(urlLang as EnabledLocale)) {
    // Save to localStorage for consistency
    localStorage.setItem("dolphone_locale", urlLang);
    return urlLang as EnabledLocale;
  }

  // Check localStorage (only accept enabled locales)
  const stored = localStorage.getItem("dolphone_locale");
  if (stored && enabledLocales.includes(stored as EnabledLocale)) {
    return stored as EnabledLocale;
  }

  // Check browser language (only accept enabled locales)
  const browserLang = navigator.language.split("-")[0];
  if (enabledLocales.includes(browserLang as EnabledLocale)) {
    return browserLang as EnabledLocale;
  }

  return "en";
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  // Always initialize with 'en' to match server-side rendering and avoid hydration mismatch
  const [locale, setLocaleState] = useState<Locale>("en");
  const [messages, setMessages] = useState<Messages>(() => getMessages("en"));
  const [isLoading, setIsLoading] = useState(true);
  const [initialized, setInitialized] = useState(false);

  // After hydration, update to user's preferred locale from localStorage
  useEffect(() => {
    const initialLocale = getInitialLocale();
    if (initialLocale !== "en") {
      setLocaleState(initialLocale);
      setMessages(getMessages(initialLocale));
    }
    setInitialized(true);
    setIsLoading(false);
  }, []);

  // Listen for URL changes (back/forward navigation with ?lang= param)
  useEffect(() => {
    const handlePopState = () => {
      const urlParams = new URLSearchParams(window.location.search);
      const urlLang = urlParams.get("lang");
      if (urlLang && enabledLocales.includes(urlLang as EnabledLocale) && urlLang !== locale) {
        setLocaleState(urlLang as Locale);
        setMessages(getMessages(urlLang as Locale));
        localStorage.setItem("dolphone_locale", urlLang);
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [locale]);

  // Sync with user settings when logged in
  useEffect(() => {
    if (!user || !initialized) return;

    async function syncWithUserSettings() {
      try {
        const res = await getSettings();
        if (res.data?.language) {
          // Map backend language codes to our locale codes
          const langMap: Record<string, Locale> = {
            en: "en",
            "en-US": "en",
            "en-AU": "en",
            "en-GB": "en",
            "en-IN": "en",
            zh: "zh",
            "zh-CN": "zh",
            "zh-TW": "zh",
            ja: "ja",
            "ja-JP": "ja",
            ko: "ko",
            "ko-KR": "ko",
            es: "es",
            "es-ES": "es",
            "es-419": "es",
            pt: "pt",
            "pt-BR": "pt",
            "pt-PT": "pt",
            de: "de",
            "de-DE": "de",
            fr: "fr",
            "fr-FR": "fr",
            "fr-CA": "fr",
            hi: "hi",
            "hi-IN": "hi",
            ar: "ar",
            "ar-SA": "ar",
            "ar-EG": "ar",
            id: "id",
            "id-ID": "id",
            it: "it",
            "it-IT": "it",
            tr: "tr",
            "tr-TR": "tr",
            vi: "vi",
            "vi-VN": "vi",
            bn: "bn",
            "bn-IN": "bn",
            "bn-BD": "bn",
            gu: "gu",
            "gu-IN": "gu",
            kn: "kn",
            "kn-IN": "kn",
            mr: "mr",
            "mr-IN": "mr",
            ml: "ml",
            "ml-IN": "ml",
            ta: "ta",
            "ta-IN": "ta",
            te: "te",
            "te-IN": "te",
            nl: "nl",
            "nl-NL": "nl",
            "nl-BE": "nl",
            pl: "pl",
            "pl-PL": "pl",
            ru: "ru",
            "ru-RU": "ru",
            th: "th",
            "th-TH": "th",
          };
          const userLocale = langMap[res.data.language] || "en";

          if (userLocale !== locale) {
            setLocaleState(userLocale);
            setMessages(getMessages(userLocale));
            localStorage.setItem("dolphone_locale", userLocale);
          }
        }
      } catch (error) {
        console.error("Failed to sync language settings:", error);
      }
    }

    syncWithUserSettings();
  }, [user, initialized, locale]);

  // Set locale function
  const setLocale = useCallback(
    async (newLocale: Locale) => {
      if (newLocale === locale) return;

      setLocaleState(newLocale);
      setMessages(getMessages(newLocale));
      localStorage.setItem("dolphone_locale", newLocale);

      // Update URL with lang parameter (without page reload)
      const url = new URL(window.location.href);
      url.searchParams.set("lang", newLocale);
      window.history.replaceState({}, "", url.toString());

      // Sync to backend if logged in
      if (user) {
        try {
          // Map our locale codes to backend language codes
          const localeToBackend: Record<Locale, string> = {
            en: "en",
            zh: "zh-CN",
            ja: "ja",
            ko: "ko",
            es: "es",
            pt: "pt-BR",
            de: "de",
            fr: "fr",
            hi: "hi-IN",
            ar: "ar-SA",
            id: "id-ID",
            it: "it-IT",
            tr: "tr-TR",
            vi: "vi-VN",
            bn: "bn-IN",
            gu: "gu-IN",
            kn: "kn-IN",
            mr: "mr-IN",
            ml: "ml-IN",
            ta: "ta-IN",
            te: "te-IN",
            nl: "nl-NL",
            pl: "pl-PL",
            ru: "ru-RU",
            th: "th-TH",
          };
          const backendLang = localeToBackend[newLocale] || "en";
          await updateSettings({ language: backendLang });
        } catch (error) {
          console.error("Failed to save language setting:", error);
        }
      }
    },
    [locale, user]
  );

  // Translation function
  const t = useCallback(
    (key: string): string => {
      return getNestedValue(messages as unknown as Record<string, unknown>, key);
    },
    [messages]
  );

  // Compute language label from locale for {{USER_LANGUAGE}} placeholder
  const languageLabel = getLanguageLabel(locale);

  return (
    <LanguageContext.Provider
      value={{ locale, languageLabel, setLocale, t, messages, isLoading }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return context;
}

// Shorthand hook for translations
export function useTranslation() {
  const { t, locale, languageLabel, messages } = useLanguage();
  return { t, locale, languageLabel, messages };
}
