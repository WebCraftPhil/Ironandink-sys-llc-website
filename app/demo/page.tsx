import type { Metadata } from "next";
import { Calendar, Clock, ExternalLink, Phone } from "lucide-react";
import { LeadCaptureForm } from "@/components/LeadCaptureForm";
import { BRAND } from "@/lib/constants";

export const metadata: Metadata = {
  alternates: { canonical: "https://ironandinksystems.com/demo/" },
  title: "Book a 20-Min Demo",
  description:
    "Schedule a 20-minute walkthrough of Iron & Ink Systems lead capture and missed-call follow-up plans, or send an inquiry directly.",
};

export default function DemoPage() {
  return (
    <div className="bg-[var(--paper)]">
      <section className="border-b border-[var(--line)] bg-[var(--ink)] py-14 text-[var(--white)]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h1 className="font-display text-4xl font-extrabold uppercase tracking-tight sm:text-5xl">
            Book a 20-Minute System Walkthrough
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-300">
            Pick a time on Phil&apos;s calendar to review lead capture and missed-call follow-up options, or fill out the form to send an inquiry. Live SMS demonstrations depend on messaging readiness.
          </p>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:py-16">
        <div className="space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--white)] px-5 py-4">
            <div className="flex items-center gap-3">
              <Calendar className="h-5 w-5 text-[var(--blue)]" aria-hidden="true" />
              <div>
                <p className="font-display text-lg font-bold uppercase text-[var(--ink)]">
                  20-Minute System Walkthrough
                </p>
                <p className="flex items-center gap-1.5 text-xs text-[var(--muted)]">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  20 min &middot; Google Meet or Phone
                </p>
              </div>
            </div>
            <a
              href={BRAND.calUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--blue2)] hover:underline"
            >
              Open Cal.com in new tab
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--white)] shadow-sm">
            <iframe
              src={`${BRAND.calUrl}?embed=true`}
              title="Schedule a 20-minute demo with Phil Greene"
              className="h-[680px] w-full border-0"
              loading="lazy"
            />
          </div>

          <p className="flex items-center gap-2 text-xs text-[var(--muted)]">
            <Phone className="h-3.5 w-3.5 text-[var(--blue)]" aria-hidden="true" />
            Prefer to call now? Reach us at{" "}
            <a href={BRAND.phoneHref} className="font-semibold text-[var(--ink)] tabular-nums">
              {BRAND.phoneDisplay}
            </a>
            .
          </p>
        </div>

        <div className="lg:col-span-5">
          <LeadCaptureForm
            sourcePage="demo"
            turnstileAction="demo_lead"
            heading="Prefer Async Follow-Up?"
            subheading="Send your details here so we can follow up about your inquiry using the available contact options."
            submitLabel="Send Demo Request"
          />
        </div>
      </section>
    </div>
  );
}
