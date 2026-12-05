import { htmlLang, locales } from "./config";

/** hreflang links for a page: path is "" for home, "/about", … */
export function alternates(lang, path = "") {
  return {
    canonical: `/${lang}${path}`,
    languages: { ...Object.fromEntries(locales.map((l) => [htmlLang[l], `/${l}${path}`])), "x-default": `/en${path}` },
  };
}

/** Metadata of one page in one language. */
export const pageMetadata = (lang, path, { title, description } = {}) => ({
  ...(title ? { title } : {}),
  ...(description ? { description } : {}),
  alternates: alternates(lang, path),
});
