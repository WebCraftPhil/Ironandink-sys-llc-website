export interface ServiceContent {
  slug: string;
  name: string;
  title: string;
  description: string;
  intro: string;
  problem: string;
  steps: [string, string][];
  proof: string;
  faq: [string, string][];
  related: string[];
}

export const SERVICES: ServiceContent[] = [
  {
    "slug": "missed-call-text-back",
    "name": "Missed-call text-back",
    "title": "Missed-Call Text-Back for Contractors",
    "description": "Plan a missed-call follow-up system for your New Hampshire trade business, with clear consent, routing and a human handoff.",
    "intro": "When you're under a sink, on a roof or driving between jobs, answering every call isn't realistic. A missed-call follow-up system gives eligible callers another way to reach your business while your team finishes the work.",
    "problem": "Voicemail alone leaves a caller responsible for trying again. A useful follow-up system starts with your actual phone routing, your business hours and the person responsible for returning inquiries. The aim is a dependable handoff, not a promise that every caller becomes a job.",
    "steps": [
      [
        "Map your phone flow",
        "Review what occurs on unanswered, busy and after-hours calls. Decide when a missed-call event should trigger a follow-up and when it should not."
      ],
      [
        "Configure the reply",
        "Prepare a concise customer-care message and appropriate consent and opt-out handling. Confirm messaging registration and carrier configuration before enabling live SMS."
      ],
      [
        "Route the response",
        "Choose who owns an incoming reply, when they should respond, and whether a booking link is appropriate. Test the unanswered-call and response paths before launch."
      ]
    ],
    "proof": "Iron & Ink is building and testing this approach on its own website and automation stack. The lead-capture side has been tested with both SMS consent choices. Live carrier messaging availability and timing are confirmed separately; we do not represent a simulated message as a delivered text.",
    "faq": [
      [
        "Will I need a new business number?",
        "Not necessarily. We review your existing call setup and whether forwarding or a separate tracking number makes sense."
      ],
      [
        "Can everyone who calls receive a text?",
        "No. Eligibility depends on your consent process, use case, registration and messaging rules. We plan these safeguards before sending."
      ],
      [
        "How long does setup take?",
        "It depends on your phone provider, registration and test results. During the walkthrough we identify dependencies rather than promise a fixed delivery date."
      ]
    ],
    "related": [
      "lead-capture",
      "website-design"
    ]
  },
  {
    "slug": "lead-capture",
    "name": "Lead capture automation",
    "title": "Lead Capture Automation for Contractors",
    "description": "Build a reliable website inquiry workflow for New Hampshire contractors, from quote request to durable lead storage and fast follow-up.",
    "intro": "A quote request should not disappear because an email, webhook or integration temporarily fails. Build a clear path from website form to a recorded inquiry and a person responsible for the next step.",
    "problem": "A contact form isn't the whole system. The important questions are whether the details were saved, whether someone can find them later, whether duplicate submissions are handled and how your staff knows a lead is waiting. For a busy trade business, a small dependable process is more useful than several disconnected tools.",
    "steps": [
      [
        "Design a useful inquiry form",
        "Ask for the details you actually need to qualify a job. Keep marketing and SMS choices optional and record them separately from the request."
      ],
      [
        "Save before forwarding",
        "Persist a submission with a unique identifier before handing it to an integration. Add bot protection and validation appropriate to the form."
      ],
      [
        "Recover and follow up",
        "Track delivery state, identify failed handoffs, retry eligible requests and avoid duplicate work. Connect a CRM or notification channel only after testing the capture path."
      ]
    ],
    "proof": "Our own Iron & Ink website uses a database-backed intake, a bot-protected form and n8n delivery. We tested both selected and unselected SMS consent paths and confirmed their recorded values. This is the foundation we apply to client projects, not a claim that every integration can never fail.",
    "faq": [
      [
        "Can this connect to my CRM?",
        "We can assess your CRM's available integration and authentication options. The scope and mapping depend on your current system."
      ],
      [
        "What happens if a webhook is unavailable?",
        "The design can retain the request and flag it for controlled recovery, rather than relying solely on a successful notification."
      ],
      [
        "Do I need to replace my website?",
        "Not always. We can review whether your existing form and hosting support a secure integration."
      ]
    ],
    "related": [
      "missed-call-text-back",
      "website-design"
    ]
  },
  {
    "slug": "review-generation",
    "name": "Review generation",
    "title": "Google Review Request Systems for Local Businesses",
    "description": "Design a consistent, neutral Google review request workflow for New Hampshire contractors and local service businesses to earn trust.",
    "intro": "After a project is complete, asking for feedback often falls to the bottom of the to-do list. A consistent review-request process helps customers find the right place to share their honest experience.",
    "problem": "A folder full of handwritten thank-you cards or a reminder to ask for reviews can work, but it depends on someone remembering at the end of every job. A clear request process starts by identifying completion, choosing a suitable communication channel and making the review link easy to find.",
    "steps": [
      [
        "Identify the completion event",
        "Choose a reliable trigger, such as an invoice being closed or a job marked complete, and identify which customers are eligible for a request."
      ],
      [
        "Write a neutral request",
        "Invite honest feedback from customers consistently. Do not offer rewards, ask only happy customers, or suggest a particular star rating."
      ],
      [
        "Track the request",
        "Record whether a request has already been sent, avoid unnecessary repeats and provide a way for customers to reach you directly with concerns. Start with a manual process if automation isn't justified yet."
      ]
    ],
    "proof": "Iron & Ink is approaching review generation as a measurable business process, not a shortcut to a ranking or a five-star score. A simple review link or NFC card can be a starting point; messaging automation depends on the channels and permissions available to the business.",
    "faq": [
      [
        "Can you guarantee a certain number of reviews?",
        "No. Customers decide whether to leave feedback. The system is designed to make asking consistent and convenient."
      ],
      [
        "Can I use an NFC review card instead?",
        "A card can be a straightforward option for in-person jobs. It can complement digital requests rather than replace a follow-up process."
      ],
      [
        "Do I need a Google Business Profile?",
        "You'll need to identify the appropriate business listing and review destination before setting up a Google review request."
      ]
    ],
    "related": [
      "local-seo",
      "lead-capture"
    ]
  },
  {
    "slug": "local-seo",
    "name": "Local SEO",
    "title": "Local SEO for Contractors in New Hampshire",
    "description": "Improve your local search foundation in New Hampshire with clear service pages, accurate business details, and practical measurement.",
    "intro": "When a homeowner searches for a contractor, your business needs to be understandable before it can be a useful result. Start with the services you actually offer, the areas you serve and a site that makes it simple to request an estimate.",
    "problem": "A single page trying to rank for every service usually can't answer every customer's question. Local visibility starts with distinct service content, consistent business information and a way to measure what prospective customers are finding. We focus on the real audience rather than generating dozens of nearly identical town pages.",
    "steps": [
      [
        "Assess your current visibility",
        "Review your website, Google Business Profile and available Search Console data. Establish a baseline for relevant queries and pages rather than assuming traffic is already there."
      ],
      [
        "Improve the useful pages",
        "Create genuinely distinct pages for your core services. Clarify service area, questions customers ask, links between related pages and a sensible next action."
      ],
      [
        "Measure and refine",
        "Monitor search impressions, clicks and the inquiries your site captures. Use the evidence to decide what to improve and which new content is worth writing."
      ]
    ],
    "proof": "Iron & Ink is applying this process to its own newly launched website in Manchester, New Hampshire. We are building a baseline, creating dedicated service pages and planning original content from real implementation experience. We will not invent ranking improvements before we have the data.",
    "faq": [
      [
        "Can you guarantee a first-page ranking?",
        "No. Rankings are influenced by competition, demand and search systems outside our control. We can improve your site's foundations and track results."
      ],
      [
        "Should I create one page for every town?",
        "Only if it serves a genuine audience with distinct and useful information. We start with service pages and accurate coverage rather than interchangeable location copy."
      ],
      [
        "How do you measure progress?",
        "We use available Search Console data, website analytics and inquiry tracking to distinguish visibility from actual business opportunities."
      ]
    ],
    "related": [
      "website-design",
      "review-generation"
    ]
  },
  {
    "slug": "website-design",
    "name": "Contractor website design",
    "title": "Contractor Website Design in New Hampshire",
    "description": "Plan a practical contractor website that explains your services, provides a direct contact path and supports dependable lead capture.",
    "intro": "Your website should help a potential customer understand what you do, where you work and how to request an estimate. The goal is not simply a nicer homepage, but a site that supports the way your business actually handles inquiries.",
    "problem": "A visually polished website can still lose opportunities if phone numbers are hard to find, service information is vague, or forms become disconnected from follow-up. We start with your offer and your day-to-day operations so the website serves a real business purpose.",
    "steps": [
      [
        "Make the offer clear",
        "Identify your primary services, actual coverage area and questions prospective customers commonly ask. Build clear navigation and content for those priorities."
      ],
      [
        "Design for action",
        "Make the site easy to use on a phone, with visible contact routes, purposeful forms and readable content. Connect these paths to the intake process rather than just a mailbox."
      ],
      [
        "Test before launch",
        "Check pages, form validation, mobile navigation and tracking preferences. Plan domain and hosting changes carefully so unrelated services such as email remain intact."
      ]
    ],
    "proof": "Our own website went through a separate staging environment, a reviewed production deployment and synthetic form tests before we connected the domain. That experience shapes our approach: test the critical business paths before asking the public to use them.",
    "faq": [
      [
        "Can you work with an existing website?",
        "Yes, subject to the platform and access available. We review what can be improved in place before recommending a rebuild."
      ],
      [
        "Can I keep my current domain and email?",
        "We plan website changes around your existing services and review DNS records before a domain cutover."
      ],
      [
        "Is lead capture included?",
        "We discuss your intake requirements during scoping. A more advanced database-backed capture and recovery setup may be a separate part of the work."
      ]
    ],
    "related": [
      "lead-capture",
      "local-seo"
    ]
  }
];

export function getService(slug: string): ServiceContent {
  const service = SERVICES.find((item) => item.slug === slug);
  if (!service) throw new Error(`Unknown service: ${slug}`);
  return service;
}

export function serviceHref(slug: string) {
  return `/services/${slug}/`;
}
