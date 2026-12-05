import { NextResponse } from "next/server";
import { LOCALE_CHECK_COOKIE, LOCALE_COOKIE, defaultLocale, isLocale } from "@/i18n/config";

/*
 * Language routing for the public site.
 *
 * Every page lives under /ja/... or /en/.... A request without a language prefix
 * (e.g. "/", "/about", "/candidate/login") is redirected to the right language:
 *   1. the language the visitor picked before (cookie set by the language switcher)
 *   2. visitors from Japan get Japanese (country header from Vercel / Cloudflare / CloudFront)
 *   3. a browser that prefers Japanese gets Japanese
 *   4. everyone else gets English, and the page then checks the device's time zone:
 *      a device set to Japan time (Asia/Tokyo) switches to Japanese (TIMEZONE_SCRIPT in src/i18n/config.js).
 *      This works on any hosting, including hosts that don't tell us the visitor's country.
 */

const COUNTRY_HEADERS = ["x-vercel-ip-country", "cf-ipcountry", "cloudfront-viewer-country", "x-country-code", "x-geo-country"];

// { locale, final }: `final` is false when we only guessed, so the browser may still check the time zone.
function detectLocale(request) {
  const saved = request.cookies.get(LOCALE_COOKIE)?.value;
  if (isLocale(saved)) return { locale: saved, final: true };

  for (const h of COUNTRY_HEADERS) {
    const country = request.headers.get(h);
    if (country) return { locale: country.trim().toUpperCase() === "JP" ? "ja" : browserLocale(request) ?? "en", final: true };
  }
  const browser = browserLocale(request);
  return browser ? { locale: browser, final: browser === "ja" } : { locale: defaultLocale, final: false };
}

// First supported language in Accept-Language ("ja,en-US;q=0.9" -> "ja"), or null.
function browserLocale(request) {
  const header = request.headers.get("accept-language") || "";
  const langs = header
    .split(",")
    .map((part) => {
      const [tag, q] = part.trim().split(";q=");
      return { lang: tag.toLowerCase().split("-")[0], q: q ? Number(q) : 1 };
    })
    .filter((l) => l.lang && !Number.isNaN(l.q))
    .sort((a, b) => b.q - a.q);
  return langs.find((l) => isLocale(l.lang))?.lang ?? null;
}

export function middleware(request) {
  const { pathname, search } = request.nextUrl;
  const first = pathname.split("/")[1];
  if (isLocale(first)) return NextResponse.next();

  const { locale, final } = detectLocale(request);
  const url = request.nextUrl.clone();
  url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
  url.search = search;
  const res = NextResponse.redirect(url);
  // ask the page to check the device's time zone once (only for this automatic redirect, not for /en links people open on purpose)
  if (!final && locale !== "ja") res.cookies.set(LOCALE_CHECK_COOKIE, "1", { path: "/", maxAge: 120, sameSite: "lax" });
  // the answer depends on who is asking: never let a CDN cache this redirect
  res.headers.set("Cache-Control", "private, no-store");
  res.headers.set("Vary", "Cookie, Accept-Language");
  return res;
}

export const config = {
  // everything except the admin panel, API routes, Next internals and files (anything with a dot: icons, images, manifest…)
  matcher: ["/((?!admin|api|_next|_vercel|.*\\..*).*)"],
};
