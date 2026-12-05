/**
 * @fileoverview React Language Context & Persistence Hook for ReturnRight SG.
 *
 * Manages the active UI language across Singapore's four common official languages:
 * English (`en`), Chinese (`zh`), Bahasa Melayu (`ms`), and Tamil (`ta`).
 *
 * Responsibilities:
 * 1. Persists the selected language in `localStorage` (`APP_CONFIG.i18n.storageKey`).
 * 2. Syncs `document.documentElement.lang` for screen-reader and font rendering accuracy.
 * 3. Exposes `{ language, setLanguage, t }` to all components via `useLanguage()`.
 *
 * Use Cases:
 * - Mounted around `<App />` in `src/main.tsx` or at root of `src/App.tsx`.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { APP_CONFIG } from '../config/appConfig.ts';
import { getTranslations, type TranslationDictionary } from '../i18n/translations.ts';
import type { SupportedLanguage } from '../types/bcrs.ts';
import { logFunctionCall } from '../utils/logger.ts';

interface LanguageContextValue {
  language: SupportedLanguage;
  setLanguage: (lang: SupportedLanguage) => void;
  t: TranslationDictionary;
}

const VALID_LANGUAGES: SupportedLanguage[] = ['en', 'zh', 'ms', 'ta'];

const LanguageContext = createContext<LanguageContextValue>({
  language: 'en',
  setLanguage: () => {},
  t: getTranslations('en'),
});

/**
 * Loads the persisted language preference from `localStorage`, defaulting to English (`en`).
 *
 * @returns Validated `SupportedLanguage` code.
 */
function loadSavedLanguage(): SupportedLanguage {
  try {
    const raw = window.localStorage.getItem(APP_CONFIG.i18n.storageKey);
    if (raw && VALID_LANGUAGES.includes(raw as SupportedLanguage)) {
      return raw as SupportedLanguage;
    }
  } catch {
    // Ignore storage read errors in private browsing modes
  }
  return APP_CONFIG.i18n.defaultLanguage;
}

/**
 * Context provider supplying the active Singapore language and localized dictionary to the app.
 *
 * @param props - Child React tree.
 * @returns Language context provider wrapper.
 */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<SupportedLanguage>(() => loadSavedLanguage());

  useEffect(() => {
    document.documentElement.lang = language;
    try {
      window.localStorage.setItem(APP_CONFIG.i18n.storageKey, language);
    } catch {
      // Ignore storage quota exceptions
    }
  }, [language]);

  /**
   * Switches the active app language immediately and persists the user's choice.
   *
   * @param nextLang - Target Singapore language code (`en`, `zh`, `ms`, `ta`).
   */
  const setLanguage = useCallback((nextLang: SupportedLanguage) => {
    logFunctionCall('LanguageContext.setLanguage', { nextLang });
    setLanguageState(nextLang);
  }, []);

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      setLanguage,
      t: getTranslations(language),
    }),
    [language, setLanguage],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

/**
 * React hook for accessing the active language, language setter, and localized strings.
 *
 * @returns `{ language, setLanguage, t }`.
 */
export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
