"use client";

import { createContext, useContext, useEffect } from "react";
import { defaultLocale, htmlLang, localizePath } from "./config";

const LocaleContext = createContext({ lang: defaultLocale, t: {} });

/**
 * Gives client components the current language and its UI text.
 * `t` is the `ui` object from src/locales/<lang>/ui.js (only the current language is sent to the browser).
 */
export function LocaleProvider({ lang, t, children }) {
  // keep <html lang> right after switching language without a full reload
  useEffect(() => {
    document.documentElement.lang = htmlLang[lang] || lang;
  }, [lang]);

  return <LocaleContext.Provider value={{ lang, t }}>{children}</LocaleContext.Provider>;
}

export const useLocale = () => useContext(LocaleContext).lang;

/** UI text of the current language. */
export const useT = () => useContext(LocaleContext).t;

/** href("/about") -> "/ja/about" for the current language. */
export function useLocalePath() {
  const lang = useLocale();
  return (path) => localizePath(lang, path);
}
