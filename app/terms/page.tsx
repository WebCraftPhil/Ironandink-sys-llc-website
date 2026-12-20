import type { Metadata } from "next";
import { BRAND } from "@/lib/constants";

export const metadata: Metadata = {
  alternates: { canonical: "https://ironandinksystems.com/terms/" },
  title: "Terms of Service",
  description: `Review the Terms of Service for ${BRAND.name}, covering service scope, billing, SMS messaging rules, and acceptable use.`,
};

export default function TermsPage() {
  return (
    <div className="bg-[var(--paper)] py-12 sm:py-16">
      <article className="mx-auto max-w-3xl space-y-8 rounded-2xl border border-[var(--line)] bg-[var(--white)] p-6 shadow-sm sm:p-10">
        <header className="space-y-2 border-b border-[var(--line)] pb-6">
          <h1 className="font-display text-4xl font-extrabold uppercase text-[var(--ink)]">
            Terms of Service
          </h1>
          <p className="text-sm text-[var(--muted)]">
            Effective Date: December 16, 2026 &middot; {BRAND.name} ({BRAND.cityState})
          </p>
        </header>

        <section className="space-y-3 text-sm leading-relaxed text-[var(--ink)]">
          <h2 className="font-display text-2xl font-bold uppercase">1. Website &amp; Diagnostic Use</h2>
          <p>
            This website provides information about {BRAND.name} services, an interactive Lead
            Leak Audit tool, and demo scheduling. Audit scores are informational estimates based
            on your responses and do not guarantee specific revenue outcomes.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-[var(--ink)]">
          <h2 className="font-display text-2xl font-bold uppercase">2. Service Engagements &amp; Billing</h2>
          <p>
            Paid automation subscriptions ($97, $197, or $297/month) are governed by your written
            service agreement and are billed month-to-month unless otherwise agreed. Third-party
            telecom registration fees (such as A2P 10DLC) or carrier usage charges are disclosed
            prior to activation.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-[var(--ink)]">
          <h2 className="font-display text-2xl font-bold uppercase">3. Acceptable Use</h2>
          <p>
            You agree not to submit automated spam, bypass rate limits or Cloudflare Turnstile
            protections, or probe our API endpoints for unauthorized access.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-[var(--ink)]">
          <h2 className="font-display text-2xl font-bold uppercase">4. Governing Law</h2>
          <p>
            These terms are governed by the laws of the State of New Hampshire, without regard to
            conflict-of-law principles. Questions may be sent to{" "}
            <a href={BRAND.emailHref} className="text-[var(--blue2)] underline">
              {BRAND.email}
            </a>
            .
          </p>
        </section>
      </article>
    </div>
  );
}
