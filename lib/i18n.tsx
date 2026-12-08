import { createContext, useContext, useState, type ReactNode } from 'react';
import enMessages from '../messages/en.json';
import hiMessages from '../messages/hi.json';
import teMessages from '../messages/te.json';
import type { UiLanguage } from '../types/sushachaar';

export type MessagesBundle = typeof enMessages;

const BUNDLES: Record<UiLanguage, MessagesBundle> = {
  en: enMessages,
  te: teMessages,
  hi: hiMessages,
};

interface I18nContextValue {
  locale: UiLanguage;
  setLocale: (lang: UiLanguage) => void;
  t: MessagesBundle;
}

const I18nContext = createContext<I18nContextValue>({
  locale: 'en',
  setLocale: () => {},
  t: enMessages,
});

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<UiLanguage>('en');
  return (
    <I18nContext.Provider value={{ locale, setLocale, t: BUNDLES[locale] }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
