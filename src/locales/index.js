import * as en from "./en";
import * as ja from "./ja";
import { defaultLocale, isLocale } from "@/i18n/config";

/*
 * Website text, one folder per language:
 *   src/locales/en/  English
 *   src/locales/ja/  日本語
 * The two folders are completely separate: editing one language never changes the other.
 * Server-side only: client components get their text through LocaleProvider (useT()).
 */
const dictionaries = { en, ja };

export const getDictionary = (lang) => dictionaries[isLocale(lang) ? lang : defaultLocale];

export { fmt } from "@/i18n/format";
