// Languages of the public website. Every page lives under /ja/... or /en/...
// (the admin panel at /admin is not translated).
export const locales = ["ja", "en"];

// Used when nothing tells us what the visitor prefers (see src/middleware.js).
export const defaultLocale = "en";

// Remembers the visitor's language once they pick one with the language switcher.
export const LOCALE_COOKIE = "NEXT_LOCALE";
// Short-lived flag set by src/middleware.js when it guessed English: asks the page to check the time zone.
export const LOCALE_CHECK_COOKIE = "NEXT_LOCALE_CHECK";

export const localeNames = { ja: "日本語", en: "English" };
export const localeShort = { ja: "JP", en: "EN" };
// Value for <html lang> and Open Graph.
export const htmlLang = { ja: "ja", en: "en" };
export const ogLocale = { ja: "ja_JP", en: "en_US" };

export const isLocale = (value) => locales.includes(value);

/** "/about" -> "/ja/about". Leaves "#hash", "mailto:", "https://…" and already-prefixed paths alone. */
export function localizePath(lang, path = "/") {
  if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//")) return path;
  const first = path.split(/[/?#]/)[1];
  if (isLocale(first)) return path;
  if (path === "/") return `/${lang}`;
  if (path.startsWith("/#") || path.startsWith("/?")) return `/${lang}${path.slice(1)}`;
  return `/${lang}${path}`;
}

/** "/ja/about#team" -> "/en/about#team" */
export function switchLocalePath(pathname, nextLang) {
  const parts = (pathname || "/").split("/");
  if (isLocale(parts[1])) parts[1] = nextLang;
  else parts.splice(1, 0, nextLang);
  return parts.join("/").replace(/\/$/, "") || `/${nextLang}`;
}

/** "/ja/about" -> "/about" */
export function stripLocale(pathname = "/") {
  const parts = pathname.split("/");
  if (isLocale(parts[1])) parts.splice(1, 1);
  return parts.join("/") || "/";
}

/*
 * First visit, hosting-independent "in Japan -> Japanese": runs in <head> before the page is shown.
 * When the middleware guessed English (no saved choice, no country header, browser not Japanese) and the
 * device's clock is set to Japan time (Asia/Tokyo), switch to the same page in Japanese and remember it.
 */
export const TIMEZONE_SCRIPT = `try{var c=document.cookie;if(/(?:^|; )${LOCALE_CHECK_COOKIE}=1/.test(c)){document.cookie="${LOCALE_CHECK_COOKIE}=; path=/; max-age=0";var p=location.pathname;if(!/(?:^|; )${LOCALE_COOKIE}=/.test(c)&&(p==="/en"||p.indexOf("/en/")===0)&&Intl.DateTimeFormat().resolvedOptions().timeZone==="Asia/Tokyo"){document.cookie="${LOCALE_COOKIE}=ja; path=/; max-age=31536000; samesite=lax";location.replace("/ja"+p.slice(3)+location.search+location.hash)}}}catch(e){}`;
