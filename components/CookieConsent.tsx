"use client";

import Script from "next/script";
import { Suspense, useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  CONSENT_STORAGE_KEY,
  grantGa4Tracking,
  getCampaignAttribution,
  parseAnalyticsConsent,
  parseConsentStorageChange,
  persistAnalyticsConsentSafely,
  revokeGa4Tracking,
} from "@/lib/analytics";
import { BRAND } from "@/lib/constants";

declare const __IRONINK_INDEXABLE__: boolean;
const loadProductionKlaviyo = typeof __IRONINK_INDEXABLE__ !== "undefined" && __IRONINK_INDEXABLE__;

export interface ConsentState {
  essential: true;
  analytics: boolean;
  updatedAt: string;
}

function CampaignRouteCapture() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  useEffect(() => {
    getCampaignAttribution();
  }, [pathname, search]);
  return null;
}

export function CookieConsent() {
  const [consent, setConsent] = useState<ConsentState | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [bannerOpen, setBannerOpen] = useState(false);
  const [saveError, setSaveError] = useState(false);

  const ga4Id = process.env.NEXT_PUBLIC_GA4_ID?.trim() ?? "";

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
      const valid = parseAnalyticsConsent(raw);
      if (valid) {
        setConsent(valid);
        setBannerOpen(false);
        if (valid.analytics) grantGa4Tracking(ga4Id);
        else revokeGa4Tracking(ga4Id);
      } else {
        revokeGa4Tracking(ga4Id);
        setBannerOpen(true);
      }
    } catch {
      revokeGa4Tracking(ga4Id);
      setBannerOpen(true);
    } finally {
      setLoaded(true);
    }

    const handleOpenSettings = () => setBannerOpen(true);
    const handleStorage = (event: StorageEvent) => {
      const change = parseConsentStorageChange(event.key, event.newValue);
      if (!change.handled) return;
      try {
        const next = parseAnalyticsConsent(window.localStorage.getItem(CONSENT_STORAGE_KEY));
        if (!next) {
          setConsent(null);
          setBannerOpen(true);
          revokeGa4Tracking(ga4Id);
          return;
        }
        setConsent(next);
        setBannerOpen(false);
        setSaveError(false);
        if (next.analytics) grantGa4Tracking(ga4Id);
        else revokeGa4Tracking(ga4Id);
      } catch {
        setConsent(null);
        setBannerOpen(true);
        revokeGa4Tracking(ga4Id);
      }
    };
    window.addEventListener("ironink:open-cookie-settings", handleOpenSettings);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener("ironink:open-cookie-settings", handleOpenSettings);
      window.removeEventListener("storage", handleStorage);
    };
  }, [ga4Id]);

  function saveConsent(analytics: boolean) {
    const next: ConsentState = {
      essential: true,
      analytics,
      updatedAt: new Date().toISOString(),
    };
    const persisted = persistAnalyticsConsentSafely(() => window.localStorage, next);
    if (!persisted) {
      setSaveError(true);
      revokeGa4Tracking(ga4Id);
      setConsent({ ...next, analytics: false });
      setBannerOpen(true);
      return;
    }

    setSaveError(false);
    if (analytics) {
      grantGa4Tracking(ga4Id);
    } else {
      revokeGa4Tracking(ga4Id);
    }

    setConsent(next);
    setBannerOpen(false);
  }

  return (
    <>
      <Suspense fallback={null}><CampaignRouteCapture /></Suspense>
      {consent?.analytics ? (
        <>
          {ga4Id ? (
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
                  gtag('consent', 'default', { analytics_storage: 'granted' });
                  gtag('config', '${ga4Id}', { anonymize_ip: true });
                `}
              </Script>
            </>
          ) : null}
          {loadProductionKlaviyo ? <>
          <Script
            id="klaviyo-onsite"
            src="https://static.klaviyo.com/onsite/js/UmXCi5/klaviyo.js?company_id=UmXCi5"
            strategy="afterInteractive"
          />
          <Script id="klaviyo-init" strategy="afterInteractive">
            {`
              !function(){if(!window.klaviyo){window._klOnsite=window._klOnsite||[];try{window.klaviyo=new Proxy({},{get:function(n,i){return"push"===i?function(){var n;(n=window._klOnsite).push.apply(n,arguments)}:function(){for(var n=arguments.length,o=new Array(n),w=0;w<n;w++)o[w]=arguments[w];var t="function"==typeof o[o.length-1]?o.pop():void 0,e=new Promise((function(n){window._klOnsite.push([i].concat(o,[function(i){t&&t(i),n(i)}]))}));return e}}})}catch(n){window.klaviyo=window.klaviyo||[],window.klaviyo.push=function(){var n;(n=window._klOnsite).push.apply(n,arguments)}}}}();
            `}
          </Script>
          </> : null}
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
                forms from spam. Optional analytics and onsite marketing tracking (Google Analytics
                and Klaviyo) only load if you accept analytics cookies, and you can withdraw consent
                anytime. Read our{" "}
                <Link
                  href="/cookies/"
                  className="underline decoration-[var(--blue)] underline-offset-4 hover:text-[var(--blue)]"
                >
                  Cookie Policy
                </Link>
                .
              </p>
              {saveError ? <p role="alert" className="text-amber-200">Your choice could not be saved. Analytics remains off. Check your browser storage settings and try again.</p> : null}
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
                className="rounded-lg bg-[var(--blue2)] px-4 py-2 text-sm font-semibold text-[var(--white)] transition hover:bg-[var(--blue-hover)]"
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
