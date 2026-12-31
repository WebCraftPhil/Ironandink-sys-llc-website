"use client";

import { BRAND } from "@/lib/constants";

export default function CookiesPage() {
  return (
    <div className="bg-[var(--paper)] py-12 sm:py-16">
      <article className="mx-auto max-w-3xl space-y-8 rounded-2xl border border-[var(--line)] bg-[var(--white)] p-6 shadow-sm sm:p-10">
        <header className="space-y-2 border-b border-[var(--line)] pb-6">
          <h1 className="font-display text-4xl font-extrabold uppercase text-[var(--ink)]">
            Cookie &amp; Consent Policy
          </h1>
          <p className="text-sm text-[var(--muted)]">
            Effective Date: December 16, 2026 &middot; {BRAND.name}
          </p>
        </header>

        <section className="space-y-3 text-sm leading-relaxed text-[var(--ink)]">
          <h2 className="font-display text-2xl font-bold uppercase">1. Strictly Necessary Controls</h2>
          <p>
            We use Cloudflare Turnstile on lead submission forms to block automated bot abuse,
            and local browser storage (<code className="rounded bg-[var(--paper)] px-1.5 py-0.5">ironink_cookie_consent_v1</code>)
            to remember your analytics preference. These do not track you across third-party
            advertising networks.
          </p>
          <p>
            This site also loads fonts from Google Fonts (<code className="rounded bg-[var(--paper)] px-1.5 py-0.5">fonts.googleapis.com</code>{" "}
            / <code className="rounded bg-[var(--paper)] px-1.5 py-0.5">fonts.gstatic.com</code>) so pages render with our intended typography.
            Requesting those font files sends your IP address and standard browser headers to Google.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-[var(--ink)]">
          <h2 className="font-display text-2xl font-bold uppercase">
            2. Optional Analytics &amp; Onsite Tracking (GA4 {BRAND.ga4Id} &amp; Klaviyo)
          </h2>
          <p>
            Google Analytics 4 (<code className="rounded bg-[var(--paper)] px-1.5 py-0.5">{BRAND.ga4Id}</code>)
            and Klaviyo onsite tracking (<code className="rounded bg-[var(--paper)] px-1.5 py-0.5">UmXCi5</code>)
            are <strong>disabled by default</strong> and only load after you click{" "}
            <strong>Accept Analytics</strong> in our consent banner. Legacy Termly, Meta Pixel,
            and LeadConnector tracking scripts have been completely removed.
          </p>
          <p>
            With analytics consent, campaign source, medium and campaign name may be retained
            in this browser tab for the session and included with a lead form submission to
            measure which campaigns generate inquiries. Withdrawing analytics consent clears
            this campaign storage; it does not affect your ability to submit a form.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-[var(--ink)]">
          <h2 className="font-display text-2xl font-bold uppercase">3. Update Your Preferences</h2>
          <p>You can change or withdraw your analytics consent at any time using the button below.</p>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event("ironink:open-cookie-settings"))}
            className="rounded-lg bg-[var(--blue2)] px-5 py-2.5 text-sm font-semibold text-[var(--white)] transition hover:bg-[var(--blue-hover)]"
          >
            Open Cookie Settings
          </button>
        </section>
      </article>
    </div>
  );
}
