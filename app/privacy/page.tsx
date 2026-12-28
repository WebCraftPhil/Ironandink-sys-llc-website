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

const SOCIAL_MEDIA_PROVIDERS = [
  {
    name: "Postiz (Self-Hosted at postiz.pglabs.cloud) — Active (LinkedIn Connection Planned)",
    purpose:
      "Self-hosted social media management and scheduling platform operated by Iron & Ink Systems LLC. Intended to manage OAuth authorization, schedule human-approved posts, and retrieve permitted analytics once LinkedIn API access is connected.",
  },
  {
    name: "n8n (Self-Hosted on Hostinger VPS) — Active",
    purpose:
      "Internal workflow automation used to orchestrate marketing content generation and route drafts for human creative review.",
  },
  {
    name: "OpenAI — Active (Internal Content Drafting Only)",
    purpose:
      "Generates draft marketing copy and graphics from internal brand guidelines, marketing objectives, content briefs, and creative assets. Receives no LinkedIn API data, member information, access tokens, or engagement analytics.",
  },
  {
    name: "Telegram — Active (Internal Human Approval)",
    purpose:
      "Internal review and approval channel used by Iron & Ink Systems LLC personnel to inspect, edit, and explicitly approve AI-generated drafts before scheduling.",
  },
  {
    name: "LinkedIn (Community Management API) — Planned",
    purpose:
      "Target social platform for publishing approved content to our authorized business accounts and retrieving permitted organization-level engagement analytics.",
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
            Effective Date: December 16, 2026 &middot; Last Updated: December 28, 2026 &middot;{" "}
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

        <section className="space-y-4 text-sm leading-relaxed text-[var(--ink)]">
          <h2 className="font-display text-2xl font-bold uppercase">
            4. Social Media Integrations
          </h2>
          <p>
            {BRAND.legalName} operates internal marketing automation and social media publishing
            tools to manage our own authorized business social media accounts. Our internal
            content-drafting and human-approval workflow is <strong>currently active</strong>,
            while our direct integration with the LinkedIn Community Management API is{" "}
            <strong>planned</strong> and not yet active in production.
          </p>

          <div className="space-y-2">
            <h3 className="font-semibold text-[var(--ink)]">
              Scope &amp; Prohibited Activities
            </h3>
            <p>
              Our planned LinkedIn integration is strictly limited to managing authorized{" "}
              {BRAND.legalName} business accounts and LinkedIn Organization Pages. We do{" "}
              <strong>not</strong> engage in unauthorized data scraping, automated unsolicited
              messaging (spam or bulk direct messages), artificial engagement automation, or
              selling, renting, or brokering LinkedIn member data.
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="font-semibold text-[var(--ink)]">
              OAuth Authentication &amp; Account Authorization (Planned)
            </h3>
            <p>
              When enabled, our LinkedIn integration will use standard OAuth 2.0 authorization
              initiated by an authorized {BRAND.legalName} administrator to connect our business
              accounts. Only the permissions explicitly granted during OAuth authorization will be
              used.
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="font-semibold text-[var(--ink)]">
              Publishing Approved Content (Active Workflow; LinkedIn Publishing Planned)
            </h3>
            <p>
              Our internal marketing workflow uses self-hosted n8n and OpenAI to draft marketing
              copy and graphics from internal brand guidelines, marketing objectives, content
              briefs, and creative assets. All AI-generated content undergoes mandatory human
              creative review and requires explicit human approval through Telegram before it is
              scheduled for publication. Once our LinkedIn integration is active, only
              human-approved content will be scheduled and published to our authorized business
              accounts via our self-hosted Postiz instance (
              <code className="rounded bg-[var(--paper)] px-1.5 py-0.5">postiz.pglabs.cloud</code>
              ).
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="font-semibold text-[var(--ink)]">
              Permitted Engagement Analytics &amp; AI Restrictions (Planned)
            </h3>
            <p>
              Once connected, we plan to retrieve permitted engagement and performance analytics
              (such as post impressions, reactions, comments, and clicks) for our authorized
              business accounts in accordance with LinkedIn&rsquo;s API Terms of Use and Developer
              AI Policy. For the initial LinkedIn integration,{" "}
              <strong>
                no LinkedIn API data, member information, access tokens, or engagement analytics
                will be sent to OpenAI or any other AI provider
              </strong>
              , nor used to train or fine-tune artificial intelligence or machine learning models.
              Any future analytics workflows involving AI tools will undergo a separate compliance
              review against LinkedIn&rsquo;s applicable developer policies prior to
              implementation.
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="font-semibold text-[var(--ink)]">
              Secure Handling of Access Tokens (Planned)
            </h3>
            <p>
              When the LinkedIn integration is enabled, OAuth access and refresh tokens will be
              stored within our self-hosted Postiz instance (
              <code className="rounded bg-[var(--paper)] px-1.5 py-0.5">postiz.pglabs.cloud</code>
              ) on infrastructure operated by {BRAND.legalName}. Token storage and access controls
              depend on our self-hosted Postiz deployment configuration, which we intend to limit
              to authorized {BRAND.legalName} administrators over HTTPS. {BRAND.legalName} commits
              to using any connected OAuth tokens solely for authorized publishing and permitted
              analytics operations and will not share them with AI providers or unauthorized third
              parties.
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="font-semibold text-[var(--ink)]">
              Service Providers Involved in Social Media Management
            </h3>
            <ul className="divide-y divide-[var(--line)] rounded-xl border border-[var(--line)] bg-[var(--paper)]">
              {SOCIAL_MEDIA_PROVIDERS.map((proc) => (
                <li key={proc.name} className="p-4">
                  <p className="font-semibold text-[var(--ink)]">{proc.name}</p>
                  <p className="mt-1 text-[var(--muted)]">{proc.purpose}</p>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2">
            <h3 className="font-semibold text-[var(--ink)]">
              Revocation of Access, Retention &amp; Deletion
            </h3>
            <p>
              Authorized account administrators may revoke LinkedIn application access at any time
              through LinkedIn&rsquo;s account settings (Permitted Services / Authorized Apps) or
              by disconnecting the channel within our self-hosted Postiz instance. Revoking access
              on LinkedIn prevents further authorized API calls using that grant. We intend to
              retain social media OAuth credentials and any retrieved permitted analytics only as
              long as needed to operate our authorized business account management and meet
              applicable platform requirements; we do not currently publish a fixed automated
              retention schedule. Upon account disconnection, access revocation, or a verified
              deletion request submitted via our contact details below, {BRAND.legalName} commits
              to administratively removing active OAuth credentials and stored integration records
              from our self-hosted systems where within our administrative control, subject to
              standard infrastructure backups or legal retention obligations.
            </p>
          </div>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-[var(--ink)]">
          <h2 className="font-display text-2xl font-bold uppercase">5. Your Rights &amp; Contact</h2>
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
