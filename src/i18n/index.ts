import en from './messages/en.json';
import zh from './messages/zh.json';
import ja from './messages/ja.json';
import ko from './messages/ko.json';
import es from './messages/es.json';
import pt from './messages/pt.json';
import de from './messages/de.json';
import fr from './messages/fr.json';
import hi from './messages/hi.json';
import ar from './messages/ar.json';
import id from './messages/id.json';
import it from './messages/it.json';
import tr from './messages/tr.json';
import vi from './messages/vi.json';
import bn from './messages/bn.json';
import gu from './messages/gu.json';
import kn from './messages/kn.json';
import mr from './messages/mr.json';
import ml from './messages/ml.json';
import ta from './messages/ta.json';
import te from './messages/te.json';
import nl from './messages/nl.json';
import pl from './messages/pl.json';
import ru from './messages/ru.json';
import th from './messages/th.json';

export type Locale = 'en' | 'zh' | 'ja' | 'ko' | 'es' | 'pt' | 'de' | 'fr' | 'hi' | 'ar' | 'id' | 'it' | 'tr' | 'vi' | 'bn' | 'gu' | 'kn' | 'mr' | 'ml' | 'ta' | 'te' | 'nl' | 'pl' | 'ru' | 'th';

export const locales: Locale[] = ['en', 'zh', 'ja', 'ko', 'es', 'pt', 'de', 'fr', 'hi', 'ar', 'id', 'it', 'tr', 'vi', 'bn', 'gu', 'kn', 'mr', 'ml', 'ta', 'te', 'nl', 'pl', 'ru', 'th'];

// Enabled locales for UI selection (subset of all locales)
export type EnabledLocale = 'en' | 'zh';
export const enabledLocales: EnabledLocale[] = ['en', 'zh'];

export const localeNames: Record<Locale, string> = {
  en: 'English',
  zh: '中文',
  ja: '日本語',
  ko: '한국어',
  es: 'Español',
  pt: 'Português',
  de: 'Deutsch',
  fr: 'Français',
  hi: 'हिन्दी',
  ar: 'العربية',
  id: 'Bahasa Indonesia',
  it: 'Italiano',
  tr: 'Türkçe',
  vi: 'Tiếng Việt',
  bn: 'বাংলা',
  gu: 'ગુજરાતી',
  kn: 'ಕನ್ನಡ',
  mr: 'मराठी',
  ml: 'മലയാളം',
  ta: 'தமிழ்',
  te: 'తెలుగు',
  nl: 'Nederlands',
  pl: 'Polski',
  ru: 'Русский',
  th: 'ไทย',
};

// Messages type based on en.json structure
export type Messages = typeof en;

// Use type assertion as not all locales have complete translations yet
// Missing keys will fall back to English via getMessages() function
const messages: Record<Locale, Messages> = {
  en,
  zh: zh as Messages,
  ja: ja as Messages,
  ko: ko as Messages,
  es: es as Messages,
  pt: pt as Messages,
  de: de as Messages,
  fr: fr as Messages,
  hi: hi as Messages,
  ar: ar as Messages,
  id: id as Messages,
  it: it as Messages,
  tr: tr as Messages,
  vi: vi as Messages,
  bn: bn as Messages,
  gu: gu as Messages,
  kn: kn as Messages,
  mr: mr as Messages,
  ml: ml as Messages,
  ta: ta as Messages,
  te: te as Messages,
  nl: nl as Messages,
  pl: pl as Messages,
  ru: ru as Messages,
  th: th as Messages,
};

export function getMessages(locale: Locale): Messages {
  return messages[locale] || messages.en;
}

// Helper to get nested value from object using dot notation
export function getNestedValue(obj: Record<string, unknown>, path: string): string {
  const keys = path.split('.');
  let result: unknown = obj;

  for (const key of keys) {
    if (result && typeof result === 'object' && key in result) {
      result = (result as Record<string, unknown>)[key];
    } else {
      return path; // Return the path if not found (fallback)
    }
  }

  return typeof result === 'string' ? result : path;
}

export { en, zh, ja, ko, es, pt, de, fr, hi, ar, id, it, tr, vi, bn, gu, kn, mr, ml, ta, te, nl, pl, ru, th };

/**
 * BCP-47 language codes supported by Gemini Live API
 * Maps to human-readable labels for prompt placeholder replacement
 */
export const BCP47_LANGUAGE_LABELS: Record<string, string> = {
  // German
  'de-DE': 'German (Deutsch)',
  'de': 'German (Deutsch)',
  // English variants
  'en-AU': 'English (Australian)',
  'en-GB': 'English (British)',
  'en-IN': 'English (Indian)',
  'en-US': 'English',
  'en': 'English',
  // Spanish variants
  'es-US': 'Spanish (US)',
  'es-ES': 'Spanish (Spain)',
  'es': 'Spanish (Español)',
  // French variants
  'fr-FR': 'French (France)',
  'fr-CA': 'French (Canadian)',
  'fr': 'French (Français)',
  // Hindi
  'hi-IN': 'Hindi (हिन्दी)',
  'hi': 'Hindi (हिन्दी)',
  // Portuguese
  'pt-BR': 'Portuguese (Brazilian)',
  'pt': 'Portuguese (Português)',
  // Arabic
  'ar-XA': 'Arabic (العربية)',
  'ar-SA': 'Arabic (العربية)',
  'ar-EG': 'Arabic (العربية)',
  'ar': 'Arabic (العربية)',
  // Indonesian
  'id-ID': 'Indonesian (Bahasa Indonesia)',
  'id': 'Indonesian (Bahasa Indonesia)',
  // Italian
  'it-IT': 'Italian (Italiano)',
  'it': 'Italian (Italiano)',
  // Japanese
  'ja-JP': 'Japanese (日本語)',
  'ja': 'Japanese (日本語)',
  // Turkish
  'tr-TR': 'Turkish (Türkçe)',
  'tr': 'Turkish (Türkçe)',
  // Vietnamese
  'vi-VN': 'Vietnamese (Tiếng Việt)',
  'vi': 'Vietnamese (Tiếng Việt)',
  // Indian languages
  'bn-IN': 'Bengali (বাংলা)',
  'bn-BD': 'Bengali (বাংলা)',
  'bn': 'Bengali (বাংলা)',
  'gu-IN': 'Gujarati (ગુજરાતી)',
  'gu': 'Gujarati (ગુજરાતી)',
  'kn-IN': 'Kannada (ಕನ್ನಡ)',
  'kn': 'Kannada (ಕನ್ನಡ)',
  'mr-IN': 'Marathi (मराठी)',
  'mr': 'Marathi (मराठी)',
  'ml-IN': 'Malayalam (മലയാളം)',
  'ml': 'Malayalam (മലയാളം)',
  'ta-IN': 'Tamil (தமிழ்)',
  'ta': 'Tamil (தமிழ்)',
  'te-IN': 'Telugu (తెలుగు)',
  'te': 'Telugu (తెలుగు)',
  // Dutch
  'nl-NL': 'Dutch (Nederlands)',
  'nl-BE': 'Dutch (Nederlands)',
  'nl': 'Dutch (Nederlands)',
  // Korean
  'ko-KR': 'Korean (한국어)',
  'ko': 'Korean (한국어)',
  // Chinese
  'cmn-CN': 'Chinese (中文)',
  'zh-CN': 'Chinese (中文)',
  'zh-TW': 'Chinese Traditional (繁體中文)',
  'zh': 'Chinese (中文)',
  // Polish
  'pl-PL': 'Polish (Polski)',
  'pl': 'Polish (Polski)',
  // Russian
  'ru-RU': 'Russian (Русский)',
  'ru': 'Russian (Русский)',
  // Thai
  'th-TH': 'Thai (ไทย)',
  'th': 'Thai (ไทย)',
};

/**
 * Get human-readable language label from BCP-47 code or locale
 * Used for replacing {{USER_LANGUAGE}} placeholder in prompts
 *
 * @param languageCode - BCP-47 code (e.g., 'en-US', 'zh-CN') or locale (e.g., 'en', 'zh')
 * @returns Human-readable label (e.g., 'English', 'Chinese (中文)')
 */
export function getLanguageLabel(languageCode: string): string {
  return BCP47_LANGUAGE_LABELS[languageCode] || BCP47_LANGUAGE_LABELS[languageCode.split('-')[0]] || 'English';
}
