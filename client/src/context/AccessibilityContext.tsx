import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { translations, type Language, type TranslationKey } from '../i18n/translations';

interface AccessibilityState {
  language: Language;
  highContrast: boolean;
  fontScale: number;
  reducedMotion: boolean;
  setLanguage: (lang: Language) => void;
  setHighContrast: (v: boolean) => void;
  setFontScale: (v: number) => void;
  setReducedMotion: (v: boolean) => void;
  t: (key: TranslationKey) => string;
}

const AccessibilityContext = createContext<AccessibilityState | null>(null);

const STORAGE_KEY = 'campus360_a11y_prefs';

export const AccessibilityProvider = ({ children }: { children: ReactNode }) => {
  const [language, setLanguage] = useState<Language>('en');
  const [highContrast, setHighContrast] = useState(false);
  const [fontScale, setFontScale] = useState(1);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.language === 'hi' || parsed.language === 'en') setLanguage(parsed.language);
        if (typeof parsed.highContrast === 'boolean') setHighContrast(parsed.highContrast);
        if (typeof parsed.fontScale === 'number') setFontScale(parsed.fontScale);
        if (typeof parsed.reducedMotion === 'boolean') setReducedMotion(parsed.reducedMotion);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('high-contrast', highContrast);
    document.documentElement.classList.toggle('reduced-motion', reducedMotion);
    document.documentElement.style.fontSize = `${Math.round(fontScale * 16)}px`;
    document.documentElement.lang = language;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ language, highContrast, fontScale, reducedMotion })
      );
    } catch {
      // ignore
    }
  }, [language, highContrast, fontScale, reducedMotion]);

  const t = (key: TranslationKey) => translations[language][key] || translations.en[key];

  return (
    <AccessibilityContext.Provider
      value={{
        language,
        highContrast,
        fontScale,
        reducedMotion,
        setLanguage,
        setHighContrast,
        setFontScale,
        setReducedMotion,
        t,
      }}
    >
      {children}
    </AccessibilityContext.Provider>
  );
};

export const useAccessibility = () => {
  const ctx = useContext(AccessibilityContext);
  if (!ctx) throw new Error('useAccessibility must be used inside AccessibilityProvider');
  return ctx;
};
