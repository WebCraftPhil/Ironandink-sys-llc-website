import type { Metadata } from "next";
import { LeadLeakAuditClient } from "@/components/LeadLeakAuditClient";

export const metadata: Metadata = {
  alternates: { canonical: "https://ironandinksystems.com/lead-leak-audit/" },
  title: "Free 5-Area Lead Leak Audit",
  description:
    "Score your missed-call response, after-hours coverage, form speed, quote follow-up, and review capture in 60 seconds. No email required to see your results.",
};

export default function LeadLeakAuditPage() {
  return (
    <div className="bg-[var(--paper)]">
      <section className="border-b border-[var(--line)] bg-[var(--ink)] py-14 text-[var(--white)]">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <h1 className="font-display text-4xl font-extrabold uppercase tracking-tight sm:text-5xl">
            5-Area Lead Leak Audit
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-300">
            Answer five quick questions to see where calls and quotes are slipping through the
            cracks. Your score and breakdown appear immediately—no contact info required.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <LeadLeakAuditClient />
      </section>
    </div>
  );
}
