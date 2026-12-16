export const BRAND = {
  name: "Iron & Ink Systems LLC",
  shortName: "Iron & Ink",
  tagline: "Missed-Call Text-Back & Lead Capture Systems for Local Service Trades",
  address: "176 Varney Street, Manchester, NH 03102",
  cityState: "Manchester, NH",
  phoneDisplay: "(603) 691-1742",
  phoneHref: "tel:+16036911742",
  email: "hello@ironandinksystems.com",
  emailHref: "mailto:hello@ironandinksystems.com",
  calUrl: "https://cal.com/philgreene/20min",
  ga4Id: "G-QLW5MJWZ59",
  n8nWebhookUrl:
    "https://n8n-with-ai-assistant-knbp.srv1369701.hstgr.cloud/webhook/iron-ink-lead-capture",
} as const;

export const CONSENT_VERSION = "v1.0-2026-12" as const;

export const CONSENT_TEXT =
  "By submitting this form, you agree to the Iron & Ink Systems LLC Privacy Policy and Terms of Service. If you provide your phone number and check SMS consent, you agree to receive conversational and follow-up text messages from Iron & Ink Systems LLC at the number provided. Message & data rates may apply. Reply STOP to opt out at any time.";

export interface PricingTier {
  id: "core" | "growth" | "scale";
  name: string;
  priceMonthly: number;
  summary: string;
  ctaLabel: string;
  highlighted?: boolean;
  features: string[];
  reviewNotes?: string[];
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
      "1 dedicated local tracking number",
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
      "Everything in Core Text-Back",
      "2-way SMS conversation inbox & mobile alerts",
      "Cal.com booking link & appointment reminders",
      "HubSpot CRM contact & deal sync via n8n",
      "5-day unresponsive-lead follow-up sequence",
    ],
    reviewNotes: [
      "Verify whether 1 or 2 tracking numbers are included in the $197 tier.",
      "Confirm whether Google Business Profile messaging is in scope or an add-on.",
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
    reviewNotes: [
      "Confirm exact tracking-number cap (3 vs. 5) and A2P 10DLC pass-through carrier fee wording.",
    ],
  },
];
