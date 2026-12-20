import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { PRICING_TIERS } from "@/lib/constants";

export const metadata: Metadata = {
  alternates: { canonical: "https://ironandinksystems.com/pricing/" },
  title: "Pricing",
  description:
    "Simple month-to-month pricing ($97, $197, and $297/mo) for Iron & Ink Systems missed-call text-back, lead capture, and CRM follow-up.",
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
            Compare planned monthly packages for missed-call follow-up, web intake and CRM integrations. We confirm the scope, dependencies and third-party costs with you before setup.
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
                    <span className="rounded-full bg-[var(--blue2)] px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-white">
                      Recommended for growing teams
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
              </div>

              <div className="mt-8">
                <Link
                  href="/demo/"
                  className={`inline-flex w-full items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-semibold transition ${
                    tier.highlighted
                      ? "bg-[var(--blue2)] text-white hover:bg-[var(--blue-hover)]"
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
              The listed monthly fees describe the proposed automation packages. Scope is confirmed in writing before onboarding. Live SMS requires approved messaging registration, eligible recipients and successful end-to-end testing. Delivery times, conversion results and registration timelines are not guaranteed.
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
