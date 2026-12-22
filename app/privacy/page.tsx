import type { Metadata } from "next";
import Link from "next/link";
import { BRAND } from "@/lib/constants";

export const metadata: Metadata = {
  alternates: { canonical: "https://ironandinksystems.com/privacy/" },
  title: "Privacy Policy",
  description: `Read the Privacy Policy and data processor disclosures for ${BRAND.legalName}, including lead form handling, SMS consent, and retention.`,
};

const PROCESSORS = [
  {
    name: "Cloudflare (Workers & Turnstile)",
    purpose: "Website hosting, edge network security, and Turnstile bot verification.",
  },
  {
    name: "Supabase (PostgreSQL)",
    purpose:
      "Primary server-side database storing lead form submissions, delivery status, and server-generated consent timestamps.",
  },
  {
    name: "n8n (Self-Hosted on Hostinger VPS)",
    purpose: "Authenticated workflow automation for routing verified lead inquiries.",
  },
  {
    name: "HubSpot",
    purpose: "Customer Relationship Management (CRM) for tracking inquiries and follow-ups.",
  },
  {
    name: "Bird (MessageBird)",
    purpose:
      "Preferred authorized messaging service provider for transactional email delivery (active) and A2P 10DLC customer-care SMS delivery (subject to campaign approval and carrier activation). Processes contact and message metadata strictly on our behalf.",
  },
  {
    name: "Telnyx",
    purpose:
      "Authorized secondary communications provider for customer-care SMS and voice services, subject to applicable registration and carrier approval. Processes contact and message metadata strictly on our behalf.",
  },
  {
    name: "Hostinger Email",
    purpose: "Business email notifications and direct correspondence.",
  },
  {
    name: "Cal.com",
    purpose: "20-minute demo appointment scheduling.",
  },
  {
    name: "Google Analytics 4 (G-QLW5MJWZ59)",
    purpose:
      "Optional website usage analytics, loaded only if you explicitly grant analytics consent.",
  },
];

export default function PrivacyPage() {
  return (
    <div className="bg-[var(--paper)] py-12 sm:py-16">
      <article className="mx-auto max-w-3xl space-y-8 rounded-2xl border border-[var(--line)] bg-[var(--white)] p-6 shadow-sm sm:p-10">
        <header className="space-y-2 border-b border-[var(--line)] pb-6">
          <h1 className="font-display text-4xl font-extrabold uppercase text-[var(--ink)]">
            Privacy Policy
          </h1>
          <p className="text-sm text-[var(--muted)]">
            Effective Date: December 16, 2026 &middot; Last Updated: December 22, 2026 &middot;{" "}
            {BRAND.legalName} ({BRAND.cityState})
          </p>
        </header>

        <section className="space-y-3 text-sm leading-relaxed text-[var(--ink)]">
          <h2 className="font-display text-2xl font-bold uppercase">1. Information We Collect</h2>
          <p>
            When you submit a form on our website, run and optionally save a Lead Leak Audit, or
            book a demo, we collect the contact and business details you provide (such as your
            name, work email, phone number, company name, trade, and inquiry message). We also
            record server-generated consent timestamps, the consent version accepted, and basic
            technical metadata (IP address and user-agent) for spam prevention and auditability.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-[var(--ink)]">
          <h2 className="font-display text-2xl font-bold uppercase">2. SMS &amp; Marketing Consent</h2>
          <p>
            SMS and marketing email checkboxes on our forms are optional, unchecked by default, and
            independent of one another. Consent to receive SMS messages is not a condition of
            purchase.
          </p>
          <p>
            <strong>
              No mobile information, text messaging originator opt-in data, or consent will be
              shared with, sold to, rented to, or exchanged with any third parties or affiliates for
              marketing or promotional purposes.
            </strong>{" "}
            All the above categories exclude text messaging originator opt-in data and consent;
            this information will not be shared with any third parties, except for authorized
            service providers (subprocessors) acting strictly on our behalf to deliver requested
            communications and maintain compliance records, who are prohibited from using your
            information for independent purposes.
          </p>
          <p>
            Message frequency varies, and message and data rates may apply. You may opt out of SMS
            at any time by replying <strong>STOP</strong>, reply <strong>HELP</strong> for
            assistance, or request email removal by contacting{" "}
            <a href={BRAND.emailHref} className="text-[var(--blue2)] underline">
              {BRAND.email}
            </a>{" "}
            or calling{" "}
            <a href={BRAND.phoneHref} className="text-[var(--blue2)] underline tabular-nums">
              {BRAND.phoneDisplay}
            </a>
            .
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-[var(--ink)]">
          <h2 className="font-display text-2xl font-bold uppercase">
            3. Subprocessors &amp; Service Providers
          </h2>
          <p>
            We have updated our infrastructure to remove legacy third-party scripts (including
            HighLevel/LeadConnector, Termly, and Meta Pixel). We currently use the following
            processors to operate this website and respond to your requests:
          </p>
          <ul className="divide-y divide-[var(--line)] rounded-xl border border-[var(--line)] bg-[var(--paper)]">
            {PROCESSORS.map((proc) => (
              <li key={proc.name} className="p-4">
                <p className="font-semibold text-[var(--ink)]">{proc.name}</p>
                <p className="mt-1 text-[var(--muted)]">{proc.purpose}</p>
              </li>
            ))}
          </ul>
          <p>
            This site also loads fonts from Google Fonts (<code className="rounded bg-[var(--paper)] px-1.5 py-0.5">fonts.googleapis.com</code>{" "}
            / <code className="rounded bg-[var(--paper)] px-1.5 py-0.5">fonts.gstatic.com</code>) to display typography; when your browser requests
            these font files, your IP address and standard request headers are sent to Google.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-[var(--ink)]">
          <h2 className="font-display text-2xl font-bold uppercase">4. Your Rights &amp; Contact</h2>
          <p>
            You may request access to, correction of, or deletion of your personal information at
            any time by emailing{" "}
            <a href={BRAND.emailHref} className="text-[var(--blue2)] underline">
              {BRAND.email}
            </a>{" "}
            or calling{" "}
            <a href={BRAND.phoneHref} className="text-[var(--blue2)] underline tabular-nums">
              {BRAND.phoneDisplay}
            </a>
            . For cookie and analytics choices, see our{" "}
            <Link href="/cookies/" className="text-[var(--blue2)] underline">
              Cookie Policy
            </Link>
            .
          </p>
        </section>
      </article>
    </div>
  );
}
