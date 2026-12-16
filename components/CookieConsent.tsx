"use client";

import Script from "next/script";
import { useEffect, useState } from "react";
import Link from "next/link";
import { BRAND } from "@/lib/constants";

const CONSENT_STORAGE_KEY = "ironink_cookie_consent_v1";

export interface ConsentState {
  essential: true;
  analytics: boolean;
  updatedAt: string;
}

export function CookieConsent() {
  const [consent, setConsent] = useState<ConsentState | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [bannerOpen, setBannerOpen] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ConsentState;
        setConsent(parsed);
        setBannerOpen(false);
      } else {
        setBannerOpen(true);
      }
    } catch {
      setBannerOpen(true);
    } finally {
      setLoaded(true);
    }

    const handleOpenSettings = () => setBannerOpen(true);
    window.addEventListener("ironink:open-cookie-settings", handleOpenSettings);
    return () => {
      window.removeEventListener("ironink:open-cookie-settings", handleOpenSettings);
    };
  }, []);

  function saveConsent(analytics: boolean) {
    const next: ConsentState = {
      essential: true,
      analytics,
      updatedAt: new Date().toISOString(),
    };
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage failures in private browsing
    }
    setConsent(next);
    setBannerOpen(false);
  }

  const ga4Id = process.env.NEXT_PUBLIC_GA4_ID || BRAND.ga4Id;

  return (
    <>
      {consent?.analytics && ga4Id ? (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4Id)}`}
            strategy="afterInteractive"
          />
          <Script id="ga4-init" strategy="afterInteractive">
            {`
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', '${ga4Id}', { anonymize_ip: true });
            `}
          </Script>
        </>
      ) : null}

      {loaded && bannerOpen ? (
        <aside
          aria-label="Cookie and analytics preferences"
          className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-3xl rounded-xl border border-[var(--line)] bg-[var(--ink)] p-5 text-[var(--white)] shadow-2xl sm:bottom-6 sm:p-6"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1.5 text-sm leading-relaxed text-slate-200">
              <p className="font-semibold text-[var(--white)]">
                Privacy &amp; Analytics Controls
              </p>
              <p>
                We use strictly necessary security checks (Cloudflare Turnstile) to protect our
                forms from spam. Optional Google Analytics (GA4) only loads if you accept
                analytics cookies. Read our{" "}
                <Link
                  href="/cookies/"
                  className="underline decoration-[var(--blue)] underline-offset-4 hover:text-[var(--blue)]"
                >
                  Cookie Policy
                </Link>
                .
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => saveConsent(false)}
                className="rounded-lg border border-slate-600 bg-transparent px-4 py-2 text-sm font-medium text-slate-200 transition hover:border-slate-400 hover:text-[var(--white)]"
              >
                Essential Only
              </button>
              <button
                type="button"
                onClick={() => saveConsent(true)}
                className="rounded-lg bg-[var(--blue)] px-4 py-2 text-sm font-semibold text-[var(--white)] transition hover:bg-[var(--blue2)]"
              >
                Accept Analytics
              </button>
            </div>
          </div>
        </aside>
      ) : null}
    </>
  );
}
