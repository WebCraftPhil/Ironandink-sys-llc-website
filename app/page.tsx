import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  Check,
  Clock,
  MessageSquareText,
  PhoneMissed,
  PlayCircle,
  ShieldCheck,
  Workflow,
} from "lucide-react";
import { LeadCaptureForm } from "@/components/LeadCaptureForm";
import { BRAND } from "@/lib/constants";

const FLOW_STEPS = [
  {
    step: "1",
    title: "Caller hits voicemail",
    detail:
      "You are on a roof, under a sink, or driving between jobs and cannot pick up the phone.",
    icon: PhoneMissed,
  },
  {
    step: "2",
    title: "Instant SMS text-back",
    detail:
      "Within 15 seconds, your business number texts them: \"Sorry we missed your call — how can we help?\"",
    icon: MessageSquareText,
  },
  {
    step: "3",
    title: "Lead logged & routed",
    detail:
      "Their reply alerts your phone, logs into your CRM, and drops a booking link if they want an estimate.",
    icon: Workflow,
  },
  {
    step: "4",
    title: "Job booked on your calendar",
    detail:
      "Instead of calling the next contractor on Google, they reply to your text and lock in a time.",
    icon: CalendarCheck,
  },
];

const SERVICES = [
  {
    title: "Missed-Call Text-Back",
    description:
      "Automated SMS replies triggered on missed, busy, or after-hours calls so leads stay warm while your crew stays focused.",
    points: [
      "Under-15-second response time",
      "Separate daytime & after-hours scripts",
      "Works alongside your existing phone line",
    ],
  },
  {
    title: "Web & Estimate Capture",
    description:
      "Fast, spam-protected quote forms that save every inquiry before forwarding it to your inbox and CRM.",
    points: [
      "Cloudflare Turnstile bot protection",
      "Instant email & SMS notifications",
      "Zero lost submissions on webhook hiccups",
    ],
  },
  {
    title: "Calendar & Follow-Up Automation",
    description:
      "Self-serve 20-minute estimate booking paired with polite SMS and email reminders that cut no-shows.",
    points: [
      "Cal.com scheduling integration",
      "5-day follow-up for unbooked quotes",
      "Post-job Google review requests",
    ],
  },
];

const FAQS = [
  {
    q: "Do I have to change my current business phone number?",
    a: "No. We can forward missed calls from your existing line or pair a dedicated local tracking number so your current number keeps ringing as usual.",
  },
  {
    q: "How fast can this be live for my business?",
    a: "Most Core and Growth setups are configured within 5–7 business days, including A2P 10DLC SMS registration and test calls.",
  },
  {
    q: "Are there long-term contracts?",
    a: "No. Plans are month-to-month ($97, $197, or $297/mo) with clear scope and no surprise lock-in.",
  },
  {
    q: "What happens if a customer replies to the automated text?",
    a: "You get an immediate notification so you or your office manager can jump into the conversation, or let them book directly on your calendar.",
  },
];

export default function HomePage() {
  return (
    <div>
      {/* Hero */}
      <section className="border-b border-[var(--line)] bg-[var(--ink)] text-[var(--white)]">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:py-24">
          <div className="space-y-6 lg:col-span-7">
            <h1 className="font-display text-5xl font-extrabold uppercase leading-[0.95] tracking-tight text-[var(--white)] sm:text-6xl lg:text-7xl">
              Stop Losing Good Jobs to{" "}
              <span className="text-[var(--blue)]">Voicemail</span>
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
              When you miss a call on a job site, 8 out of 10 callers won&apos;t leave a
              voicemail—they call the next contractor on Google. Iron &amp; Ink texts them
              back in under 15 seconds and turns missed calls into booked estimates.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/demo/"
                className="inline-flex items-center gap-2 rounded-lg bg-[var(--blue2)] px-6 py-3.5 text-sm font-semibold text-[var(--white)] shadow-md transition hover:bg-[var(--blue-hover)]"
              >
                Book a 20-Min Demo
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/lead-leak-audit/"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-600 bg-[var(--navy)] px-6 py-3.5 text-sm font-semibold text-[var(--white)] transition hover:border-[var(--blue)]"
              >
                Run Free Lead Leak Audit
              </Link>
            </div>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs font-medium text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-[var(--blue)]" aria-hidden="true" />
                Live in ~1 week
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[var(--blue)]" aria-hidden="true" />
                Month-to-month, no contracts
              </span>
              <span>Manchester, NH &amp; New England Trades</span>
            </div>
          </div>

          {/* Interactive-style SMS Proof Artifact */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-700/80 bg-[var(--navy)] p-5 shadow-2xl">
              <div className="mb-4 flex items-center justify-between border-b border-slate-700/80 pb-3">
                <div>
                  <p className="font-display text-lg font-bold uppercase tracking-wide text-[var(--white)]">
                    Missed-Call Text-Back Preview
                  </p>
                  <p className="text-xs text-slate-300">
                    Triggered automatically 12 seconds after an unanswered call
                  </p>
                </div>
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
                  Active
                </span>
              </div>

              <div className="space-y-3 text-sm">
                <div className="rounded-xl border border-slate-700 bg-[#0d1926] px-3.5 py-2.5 text-xs text-slate-300">
                  Incoming call from <span className="font-semibold text-white">(603) 555-0194</span>{" "}
                  &middot; Missed while on site
                </div>

                <div className="ml-auto max-w-[88%] rounded-2xl rounded-br-sm bg-[var(--blue2)] px-4 py-3 text-white shadow">
                  <p className="leading-relaxed">
                    Hey! This is Granite HVAC — sorry we missed your call. Are you looking for a
                    repair or a quote? Reply here and we&apos;ll get right back to you.
                  </p>
                  <p className="mt-1 text-[10px] text-sky-100/80">Sent automatically &middot; 0:12</p>
                </div>

                <div className="mr-auto max-w-[88%] rounded-2xl rounded-bl-sm bg-slate-800 px-4 py-3 text-slate-100">
                  <p className="leading-relaxed">
                    AC stopped blowing cold air in Bedford. Can someone come out tomorrow?
                  </p>
                  <p className="mt-1 text-[10px] text-slate-400">Customer replied &middot; 0:48</p>
                </div>

                <div className="ml-auto max-w-[88%] rounded-2xl rounded-br-sm bg-[var(--blue2)] px-4 py-3 text-white shadow">
                  <p className="leading-relaxed">
                    Got it — we have 9:00 AM or 1:30 PM open tomorrow. Grab a slot here or reply
                    with your preference: cal.com/...
                  </p>
                  <p className="mt-1 text-[10px] text-sky-50/90">Lead captured in CRM</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Missed-Call Text-Back Flow */}
      <section id="how-it-works" className="border-b border-[var(--line)] bg-[var(--white)] py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl space-y-3">
            <h2 className="font-display text-4xl font-bold uppercase text-[var(--ink)] sm:text-5xl">
              How Missed-Call Text-Back Works
            </h2>
            <p className="text-base leading-relaxed text-[var(--muted)]">
              Built for contractors and service crews who cannot answer every ring with greasy
              hands or while up on a ladder.
            </p>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {FLOW_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="flex flex-col justify-between rounded-xl border border-[var(--line)] bg-[var(--paper)] p-6"
                >
                  <div>
                    <div className="mb-4 flex items-center justify-between">
                      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--navy)] text-[var(--blue)]">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="font-display text-2xl font-extrabold text-[var(--muted)]/50 tabular-nums">
                        0{item.step}
                      </span>
                    </div>
                    <h3 className="font-display text-xl font-bold uppercase text-[var(--ink)]">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
                      {item.detail}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Video Walkthrough */}
      <section id="walkthrough" className="border-b border-[var(--line)] bg-[var(--paper)] py-16 sm:py-20">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <h2 className="font-display text-4xl font-bold uppercase text-[var(--ink)] sm:text-5xl">
              See the System in Action
            </h2>
            <p className="text-base leading-relaxed text-[var(--muted)]">
              No bloated enterprise software to learn. Watch how a missed call, a web form, and
              a calendar booking connect into one clean workflow you can manage from your phone.
            </p>
            <ul className="space-y-2.5 text-sm text-[var(--ink)]">
              <li className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--blue)]" aria-hidden="true" />
                <span>Real-time missed-call SMS trigger demonstration</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--blue)]" aria-hidden="true" />
                <span>How leads land in Supabase &amp; HubSpot without duplicates</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--blue)]" aria-hidden="true" />
                <span>20-minute live walkthrough tailored to your trade</span>
              </li>
            </ul>
            <div className="pt-2">
              <Link
                href="/demo/"
                className="inline-flex items-center gap-2 rounded-lg bg-[var(--navy)] px-5 py-3 text-sm font-semibold text-[var(--white)] transition hover:bg-[var(--ink)]"
              >
                Schedule Your Live Walkthrough
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="relative overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--ink)] p-8 text-[var(--white)] shadow-lg sm:p-12">
              <div className="flex aspect-video flex-col items-center justify-center rounded-xl border border-slate-700 bg-[var(--navy)]/90 p-6 text-center">
                <PlayCircle className="h-14 w-14 text-[var(--blue)]" aria-hidden="true" />
                <p className="mt-4 font-display text-2xl font-bold uppercase tracking-wide">
                  2-Minute System Walkthrough
                </p>
                <p className="mt-2 max-w-md text-sm text-slate-300">
                  Want to test a live missed-call text-back on your own phone? Book a 20-minute
                  demo and we will trigger it live together.
                </p>
                <Link
                  href="/demo/"
                  className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[var(--blue2)] px-5 py-2.5 text-sm font-semibold text-[var(--white)] hover:bg-[var(--blue-hover)]"
                >
                  Book Live Demo
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Services */}
      <section id="services" className="border-b border-[var(--line)] bg-[var(--white)] py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-2xl space-y-2">
              <h2 className="font-display text-4xl font-bold uppercase text-[var(--ink)] sm:text-5xl">
                Core Lead Capture Services
              </h2>
              <p className="text-base text-[var(--muted)]">
                Every system is built to catch leads fast, protect your data, and eliminate manual
                copy-pasting.
              </p>
            </div>
            <Link
              href="/pricing/"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--blue2)] hover:underline"
            >
              Compare $97 / $197 / $297 plans
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {SERVICES.map((service) => (
              <div
                key={service.title}
                className="flex flex-col justify-between rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-6"
              >
                <div className="space-y-3">
                  <h3 className="font-display text-2xl font-bold uppercase text-[var(--ink)]">
                    {service.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-[var(--muted)]">
                    {service.description}
                  </p>
                </div>
                <ul className="mt-6 space-y-2 border-t border-[var(--line)] pt-4 text-sm text-[var(--ink)]">
                  {service.points.map((pt) => (
                    <li key={pt} className="flex items-start gap-2">
                      <Check
                        className="mt-0.5 h-4 w-4 shrink-0 text-[var(--blue)]"
                        aria-hidden="true"
                      />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* About Phil */}
      <section id="about" className="border-b border-[var(--line)] bg-[var(--navy)] py-16 text-[var(--white)] sm:py-20">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <img
                src="/images/phil-greene.webp"
                alt="Phil Greene, Founder of Iron & Ink Systems LLC"
                width={112}
                height={112}
                className="h-24 w-24 shrink-0 rounded-2xl border border-slate-600 object-cover shadow-md sm:h-28 sm:w-28"
              />
              <h2 className="font-display text-4xl font-bold uppercase text-[var(--white)] sm:text-5xl">
                About Phil Greene &amp; Iron &amp; Ink Systems
              </h2>
            </div>
            <p className="text-base leading-relaxed text-slate-200">
              Based in {BRAND.cityState}, Iron &amp; Ink Systems LLC was built with one goal: give
              hardworking local contractors and service businesses the same fast, reliable
              follow-up systems big franchises use—without the agency fluff or bloated retainers.
            </p>
            <p className="text-base leading-relaxed text-slate-300">
              When you work with Iron &amp; Ink, you talk directly to the person building and
              maintaining your system. No offshore ticket queues, no mystery automations—just
              dependable call, text, and web capture that pays for itself with a single saved job.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-700 bg-[var(--ink)] p-6 lg:col-span-5">
            <h3 className="font-display text-2xl font-bold uppercase text-[var(--white)]">
              Direct Local Contact
            </h3>
            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="text-xs uppercase tracking-wider text-slate-400">Service Area</dt>
                <dd className="font-medium text-slate-100">{BRAND.cityState} &amp; New England</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wider text-slate-400">Phone</dt>
                <dd>
                  <a
                    href={BRAND.phoneHref}
                    className="font-semibold text-[var(--blue2)] tabular-nums hover:underline"
                  >
                    {BRAND.phoneDisplay}
                  </a>
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wider text-slate-400">Email</dt>
                <dd>
                  <a
                    href={BRAND.emailHref}
                    className="font-semibold text-[var(--blue2)] hover:underline"
                  >
                    {BRAND.email}
                  </a>
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {/* FAQ + Inline Lead Capture */}
      <section id="faq" className="bg-[var(--paper)] py-16 sm:py-20">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 sm:px-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-6">
            <h2 className="font-display text-4xl font-bold uppercase text-[var(--ink)] sm:text-5xl">
              Common Questions
            </h2>
            <div className="divide-y divide-[var(--line)] rounded-2xl border border-[var(--line)] bg-[var(--white)] px-6">
              {FAQS.map((item) => (
                <div key={item.q} className="py-5">
                  <h3 className="font-display text-xl font-bold uppercase text-[var(--ink)]">
                    {item.q}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">{item.a}</p>
                </div>
              ))}
            </div>
          </div>

          <div id="contact" className="lg:col-span-6">
            <LeadCaptureForm
              sourcePage="home"
              turnstileAction="home_lead"
              heading="Request Your Setup Call"
              subheading="Drop your info below and Phil will reach out with a clear plan for your phone and web leads."
              submitLabel="Send Request"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
