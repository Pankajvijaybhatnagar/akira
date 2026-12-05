"use client";

import { usePathname, useRouter } from "next/navigation";
import { Languages } from "lucide-react";
import { useLocale, useT } from "@/i18n/LocaleProvider";
import { LOCALE_COOKIE, localeNames, localeShort, locales, switchLocalePath } from "@/i18n/config";

/** JP | EN toggle. Remembers the choice in a cookie so "/" opens in that language next time. */
export default function LanguageSwitcher({ className = "" }) {
  const lang = useLocale();
  const t = useT();
  const router = useRouter();
  const pathname = usePathname();

  const choose = (next) => {
    if (next === lang) return;
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    const hash = typeof window !== "undefined" ? window.location.hash : "";
    const search = typeof window !== "undefined" ? window.location.search : "";
    router.push(switchLocalePath(pathname, next) + search + hash);
  };

  return (
    <div
      role="group"
      aria-label={t.language?.label}
      className={`inline-flex shrink-0 items-center gap-0.5 rounded-full border border-brand-200 bg-white/80 p-1 text-xs font-bold ${className}`}
    >
      <Languages className="ml-1.5 mr-1 h-3.5 w-3.5 text-brand-500" aria-hidden="true" />
      {locales.map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          onClick={() => choose(l)}
          aria-pressed={l === lang}
          title={localeNames[l]}
          className={`rounded-full px-2.5 py-1.5 transition-colors ${
            l === lang ? "bg-brand-600 text-white" : "text-ink-700/70 hover:text-brand-600"
          }`}
        >
          {localeShort[l]}
        </button>
      ))}
    </div>
  );
}
