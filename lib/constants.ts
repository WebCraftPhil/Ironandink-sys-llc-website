export const BRAND = {
  name: "Iron & Ink Systems LLC",
  legalName: "Iron and Ink Systems LLC",
  shortName: "Iron & Ink",
  tagline: "Missed-Call Text-Back & Lead Capture Systems for Local Service Trades",
  cityState: "Manchester, NH",
  phoneDisplay: "(603) 497-7601",
  phoneHref: "tel:+16034977601",
  email: "hello@ironandinksystems.com",
  emailHref: "mailto:hello@ironandinksystems.com",
  calUrl: "https://cal.com/philgreene/20min",
  ga4Id: "G-QLW5MJWZ59",
} as const;

export const CONSENT_VERSION = "v1.4-2026-12-email-sms-legal-name" as const;

// Exact wording shown next to the optional SMS consent checkbox.
export const SMS_CONSENT_TEXT =
  "I agree to receive customer-care texts from Iron and Ink Systems LLC at the mobile number I provided about this inquiry, including a follow-up if I call and you miss me (missed-call text-back). Message frequency varies. Message and data rates may apply. Reply STOP to opt out or HELP for help. Consent is not a condition of purchase.";

// General notice shown below the form.
export const CONSENT_TEXT =
  "By submitting this form, you agree to the Iron and Ink Systems LLC Privacy Policy and Terms of Service. SMS consent is optional and applies only if you check the SMS box above.";

export const EMAIL_MARKETING_CONSENT_TEXT =
  "Keep me updated with occasional product tips and system updates via email (optional).";

export interface PricingTier {
  id: "core" | "growth" | "scale";
  name: string;
  priceMonthly: number;
  summary: string;
  ctaLabel: string;
  highlighted?: boolean;
  features: string[];
}

export const PRICING_TIERS: PricingTier[] = [
  {
    id: "core",
    name: "Core Text-Back",
    priceMonthly: 97,
    summary:
      "A planned missed-call follow-up and lead log for solo operators, with messaging readiness confirmed during setup.",
    ctaLabel: "Book a 20-Min Demo",
    features: [
      "Missed-call SMS configuration for eligible callers (after approval)",
      "Business-hours & after-hours reply templates",
      "One local tracking number, subject to availability and agreed scope",
      "Lead capture web form integration",
      "Reply notification routing options",
    ],
  },
  {
    id: "growth",
    name: "Growth Pipeline",
    priceMonthly: 197,
    summary:
      "Build on the core intake with scoped CRM, booking and follow-up integrations.",
    ctaLabel: "Start with Growth",
    highlighted: true,
    features: [
      "Core Text-Back features, subject to setup and messaging readiness",
      "Two-way SMS inbox and alert configuration, where supported",
      "Cal.com booking and configured reminder options",
      "HubSpot contact and deal integration planning via n8n",
      "Configurable follow-up sequence for eligible inquiries",
    ],
  },
  {
    id: "scale",
    name: "Multi-Crew Dispatch",
    priceMonthly: 297,
    summary:
      "For multi-crew trades needing scoped routing, review requests and ongoing support.",
    ctaLabel: "Discuss Scale Setup",
    features: [
      "Growth Pipeline features, subject to agreed scope",
      "Up to three local tracking numbers and crew routing, subject to availability",
      "Post-job review request workflow configuration",
      "Scoped n8n integrations and reporting",
      "Onboarding and quarterly tuning discussion",
    ],
  },
];
