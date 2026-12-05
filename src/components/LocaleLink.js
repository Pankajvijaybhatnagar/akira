"use client";

import Link from "next/link";
import { useLocale } from "@/i18n/LocaleProvider";
import { localizePath } from "@/i18n/config";

/** next/link that keeps the visitor in their language: href="/about" goes to /ja/about or /en/about. */
export default function LocaleLink({ href, ...props }) {
  const lang = useLocale();
  return <Link href={typeof href === "string" ? localizePath(lang, href) : href} {...props} />;
}
