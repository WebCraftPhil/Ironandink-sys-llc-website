import type { Metadata } from "next";
import { ReviewCalculatorClient } from "@/components/ReviewCalculatorClient";

export const metadata: Metadata = {
  alternates: { canonical: "https://ironandinksystems.com/review-calculator/" },
  title: "Google Review Impact Calculator",
  description:
    "Calculate how new customer reviews affect your overall Google rating using a weighted average. Free, instant tool by Iron & Ink Systems LLC.",
};

export default function ReviewCalculatorPage() {
  return (
    <div className="min-h-[calc(100dvh-10rem)] bg-[#0f161d] text-slate-100">
      <section className="border-b border-slate-800 bg-[#101820] py-10 sm:py-14">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <img
              src="/images/iron-ink-monogram.webp"
              alt="Iron & Ink Systems LLC"
              width={40}
              height={40}
              className="h-10 w-10 rounded-lg border border-slate-700 bg-[#151e27] object-contain p-1"
            />
            <span className="text-xs font-semibold uppercase tracking-widest text-slate-400">
              Iron &amp; Ink Systems
            </span>
          </div>
          <h1 className="mt-4 font-display text-4xl font-extrabold uppercase tracking-tight text-white sm:text-5xl">
            Google Review Impact Calculator
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-300">
            See how incoming customer reviews shift your overall Google Business Profile rating.
            Adjust the numbers below for an instant weighted-average projection.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
        <ReviewCalculatorClient />
      </section>
    </div>
  );
}
