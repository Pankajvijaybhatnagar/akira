"use client";

import { useEffect, useRef, useState } from "react";
import { GOOGLE_CLIENT_ID } from "@/lib/api-core";

/*
 * "Continue with Google" via Google Identity Services.
 * Google returns an ID token (credential), which we pass to onCredential -> POST /v1/auth/google.
 * Needs NEXT_PUBLIC_GOOGLE_CLIENT_ID (same client ID as GOOGLE_CLIENT_ID in the API's .env), and the
 * site's origin (e.g. http://localhost:3001 and the live domain) listed under "Authorized JavaScript origins".
 */

let scriptPromise;
function loadGis() {
  if (typeof window === "undefined") return Promise.reject();
  if (window.google?.accounts?.id) return Promise.resolve();
  scriptPromise ||= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = resolve;
    s.onerror = () => {
      scriptPromise = null;
      reject(new Error("Couldn't load Google sign-in."));
    };
    document.head.appendChild(s);
  });
  return scriptPromise;
}

// `locale` ("ja", "en"…) sets the language of Google's button; `label` is shown when Google can't load.
export default function GoogleSignInButton({ onCredential, disabled, locale, label = "Continue with Google" }) {
  const ref = useRef(null);
  const cb = useRef(onCredential);
  const [state, setState] = useState(GOOGLE_CLIENT_ID ? "loading" : "unconfigured");
  cb.current = onCredential;

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    let alive = true;
    loadGis()
      .then(() => {
        if (!alive || !ref.current) return;
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: (res) => res?.credential && cb.current(res.credential),
          ux_mode: "popup",
          auto_select: false,
        });
        window.google.accounts.id.renderButton(ref.current, {
          type: "standard",
          theme: "outline",
          size: "large",
          shape: "rectangular",
          text: "continue_with",
          logo_alignment: "center",
          ...(locale ? { locale } : {}),
          width: Math.min(ref.current.offsetWidth || 400, 400),
        });
        setState("ready");
      })
      .catch(() => alive && setState("error"));
    return () => {
      alive = false;
    };
  }, [locale]);

  if (state === "unconfigured" || state === "error") {
    return (
      <div>
        <button
          type="button"
          disabled
          className="flex h-12 w-full cursor-not-allowed items-center justify-center gap-3 rounded-xl border border-brand-100 bg-white text-sm font-semibold text-ink-900 opacity-60"
        >
          <GoogleIcon /> {label}
        </button>
        <p className="mt-2 text-center text-xs text-ink-700/55">
          {state === "error" ? "Google sign-in couldn't load. Check your connection." : "Google sign-in isn't set up yet (add NEXT_PUBLIC_GOOGLE_CLIENT_ID)."}
        </p>
      </div>
    );
  }

  return (
    <div className={disabled ? "pointer-events-none opacity-60" : ""}>
      {state === "loading" && <div className="h-12 w-full animate-pulse rounded-xl bg-brand-50" />}
      <div ref={ref} className={state === "ready" ? "flex min-h-12 justify-center" : "h-0 overflow-hidden"} />
    </div>
  );
}

export function GoogleIcon({ className = "h-5 w-5" }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
