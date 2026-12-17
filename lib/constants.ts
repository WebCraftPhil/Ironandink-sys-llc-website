export const BRAND = {
  name: "Iron & Ink Systems LLC",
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

export const CONSENT_VERSION = "v1.1-2026-12" as const;

export const SMS_CONSENT_TEXT =
  "I agree to receive customer-care texts from Iron & Ink Systems LLC about my inquiry, including a follow-up if I call and you miss me. Message frequency varies. Message and data rates may apply. Reply STOP to opt out or HELP for help. Consent is optional.";

export const CONSENT_TEXT =
  "By submitting this form, you agree to the Iron & Ink Systems LLC Privacy Policy and Terms of Service. If you check the SMS consent box and provide your phone number, you agree to receive customer-care texts from Iron & Ink Systems LLC about your inquiry, including a follow-up if you call and we miss you. Message frequency varies. Message and data rates may apply. Reply STOP to opt out or HELP for help. Consent is optional.";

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
      "Stop losing callers to voicemail. Instant missed-call SMS reply and lead log for solo operators.",
    ctaLabel: "Book a 20-Min Demo",
    features: [
      "Instant missed-call SMS text-back (under 15 seconds)",
      "Business-hours & after-hours reply templates",
      "1 dedicated local tracking number included",
      "Lead capture web form integration",
      "Email & SMS alert on every new reply",
    ],
  },
  {
    id: "growth",
    name: "Growth Pipeline",
    priceMonthly: 197,
    summary:
      "Full call, web, and calendar capture with CRM sync and automated follow-up sequences.",
    ctaLabel: "Start with Growth",
    highlighted: true,
    features: [
      "Everything in Core Text-Back (1 dedicated local tracking number)",
      "2-way SMS conversation inbox & mobile alerts",
      "Cal.com booking link & appointment reminders",
      "HubSpot CRM contact & deal sync via n8n",
      "5-day unresponsive-lead follow-up sequence",
    ],
  },
  {
    id: "scale",
    name: "Multi-Crew Dispatch",
    priceMonthly: 297,
    summary:
      "Built for multi-truck trades needing custom routing, review requests, and priority support.",
    ctaLabel: "Discuss Scale Setup",
    features: [
      "Everything in Growth Pipeline",
      "Up to 3 local tracking numbers & crew routing",
      "Post-job Google review request automation",
      "Custom n8n workflow webhooks & reporting",
      "Priority onboarding & quarterly tuning call",
    ],
  },
];
