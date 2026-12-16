import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ArrowRight, Check } from "lucide-react";
import { PRICING_TIERS } from "@/lib/constants";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "Simple month-to-month pricing ($97, $197, $297/mo) for Iron & Ink Systems missed-call text-back and lead capture.",
};

export default function PricingPage() {
  return (
    <div className="bg-[var(--paper)]">
      <section className="border-b border-[var(--line)] bg-[var(--ink)] py-14 text-[var(--white)]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h1 className="font-display text-4xl font-extrabold uppercase tracking-tight sm:text-5xl">
            Simple, Month-to-Month Pricing
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-300">
            Start with missed-call text-back or deploy a full CRM and follow-up pipeline. No
            long-term contracts and no hidden agency retainers.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
        <div className="grid gap-6 lg:grid-cols-3">
          {PRICING_TIERS.map((tier) => (
            <div
              key={tier.id}
              className={`flex flex-col justify-between rounded-2xl border p-7 ${
                tier.highlighted
                  ? "border-[var(--blue)] bg-[var(--navy)] text-[var(--white)] shadow-xl"
                  : "border-[var(--line)] bg-[var(--white)] text-[var(--ink)] shadow-sm"
              }`}
            >
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="font-display text-2xl font-bold uppercase">{tier.name}</h2>
                  {tier.highlighted ? (
                    <span className="rounded-full bg-[var(--blue)] px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-white">
                      Most Popular
                    </span>
                  ) : null}
                </div>

                <div className="mt-4 flex items-baseline gap-1">
                  <span className="font-display text-5xl font-extrabold tabular-nums">
                    ${tier.priceMonthly}
                  </span>
                  <span
                    className={`text-sm ${
                      tier.highlighted ? "text-slate-300" : "text-[var(--muted)]"
                    }`}
                  >
                    / month
                  </span>
                </div>

                <p
                  className={`mt-3 text-sm leading-relaxed ${
                    tier.highlighted ? "text-slate-200" : "text-[var(--muted)]"
                  }`}
                >
                  {tier.summary}
                </p>

                <ul className="mt-6 space-y-2.5 border-t border-current/15 pt-5 text-sm">
                  {tier.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check
                        className="mt-0.5 h-4 w-4 shrink-0 text-[var(--blue)]"
                        aria-hidden="true"
                      />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>

                {tier.reviewNotes && tier.reviewNotes.length > 0 ? (
                  <div
                    className={`mt-5 rounded-xl border p-3.5 text-xs leading-relaxed ${
                      tier.highlighted
                        ? "border-amber-400/40 bg-amber-500/10 text-amber-100"
                        : "border-amber-300 bg-amber-50 text-amber-900"
                    }`}
                  >
                    <p className="flex items-center gap-1.5 font-semibold">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      Flagged for Scope Review
                    </p>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4">
                      {tier.reviewNotes.map((note) => (
                        <li key={note}>{note}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>

              <div className="mt-8">
                <Link
                  href="/demo/"
                  className={`inline-flex w-full items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-semibold transition ${
                    tier.highlighted
                      ? "bg-[var(--blue)] text-white hover:bg-[var(--blue2)]"
                      : "bg-[var(--ink)] text-white hover:bg-[var(--navy)]"
                  }`}
                >
                  {tier.ctaLabel}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          ))}
        </div>

        {/* Scope Disclaimer */}
        <div className="mt-12 rounded-2xl border border-[var(--line)] bg-[var(--white)] p-6 sm:p-8">
          <h2 className="font-display text-2xl font-bold uppercase text-[var(--ink)]">
            Scope &amp; Carrier Pass-Through Disclaimer
          </h2>
          <div className="mt-3 space-y-2 text-sm leading-relaxed text-[var(--muted)]">
            <p>
              All plans are billed month-to-month with no long-term contract. Standard setup
              includes missed-call text-back configuration, web form routing, and workflow testing.
            </p>
            <p>
              Third-party telecom registration or carrier pass-through fees (such as A2P 10DLC
              brand/campaign registration or high-volume outbound SMS segments beyond standard
              conversational volume), custom website redesigns, and paid ad management are not
              included in the monthly software/automation fee unless explicitly scoped in writing.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
