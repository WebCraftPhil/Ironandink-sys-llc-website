"use client";

import { useId, useState } from "react";
import { ArrowDownRight, ArrowUpRight, Minus, RotateCcw, Star } from "lucide-react";
import {
  calculateReviewImpact,
  clampRating,
  clampReviewCount,
  DEFAULT_REVIEW_INPUT,
} from "@/lib/review-calculator";

interface FormStrings {
  currentReviews: string;
  currentRating: string;
  additionalReviews: string;
  additionalRating: string;
}

const DEFAULT_STRINGS: FormStrings = {
  currentReviews: String(DEFAULT_REVIEW_INPUT.currentReviews),
  currentRating: DEFAULT_REVIEW_INPUT.currentRating.toFixed(1),
  additionalReviews: String(DEFAULT_REVIEW_INPUT.additionalReviews),
  additionalRating: DEFAULT_REVIEW_INPUT.additionalRating.toFixed(1),
};

function parseOrFallback(raw: string, fallback: number): number {
  if (raw.trim() === "") return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function formatRating(value: number | null): string {
  if (value === null) return "—";
  return value.toFixed(2);
}

function formatDifference(value: number | null): string {
  if (value === null) return "—";
  const rounded = Math.round(value * 100) / 100;
  if (Object.is(rounded, -0) || rounded === 0) return "0.00";
  const sign = rounded > 0 ? "+" : "";
  return `${sign}${rounded.toFixed(2)}`;
}

export function ReviewCalculatorClient() {
  const [fields, setFields] = useState<FormStrings>(DEFAULT_STRINGS);

  const currentReviewsId = useId();
  const currentRatingId = useId();
  const additionalReviewsId = useId();
  const additionalRatingId = useId();

  const currentReviewsHintId = useId();
  const currentRatingHintId = useId();
  const additionalReviewsHintId = useId();
  const additionalRatingHintId = useId();

  const currentReviews = clampReviewCount(parseOrFallback(fields.currentReviews, 0));
  const currentRating = clampRating(parseOrFallback(fields.currentRating, 1));
  const additionalReviews = clampReviewCount(parseOrFallback(fields.additionalReviews, 0));
  const additionalRating = clampRating(parseOrFallback(fields.additionalRating, 5));

  const results = calculateReviewImpact({
    currentReviews,
    currentRating,
    additionalReviews,
    additionalRating,
  });

  const diffRounded =
    results.ratingDifference === null
      ? 0
      : Math.round(results.ratingDifference * 100) / 100;

  const isPositive = diffRounded > 0;
  const isNegative = diffRounded < 0;

  function handleFieldChange(key: keyof FormStrings, value: string) {
    setFields((prev) => ({ ...prev, [key]: value }));
  }

  function handleCountBlur(key: "currentReviews" | "additionalReviews") {
    setFields((prev) => ({
      ...prev,
      [key]: String(clampReviewCount(parseOrFallback(prev[key], 0))),
    }));
  }

  function handleRatingBlur(key: "currentRating" | "additionalRating", fallback: number) {
    setFields((prev) => ({
      ...prev,
      [key]: clampRating(parseOrFallback(prev[key], fallback)).toFixed(1),
    }));
  }

  function handleReset() {
    setFields(DEFAULT_STRINGS);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
      {/* Inputs Panel */}
      <form
        onSubmit={(e) => e.preventDefault()}
        aria-label="Google Review Impact Inputs"
        className="rounded-xl border border-slate-700/70 bg-[#151e27] p-6 shadow-[0_14px_34px_rgba(0,0,0,0.35)] sm:p-8 lg:col-span-5"
      >
        <div className="flex items-center justify-between gap-4 border-b border-slate-700/60 pb-4">
          <h2 className="font-display text-2xl font-bold uppercase tracking-wide text-slate-100">
            Review Inputs
          </h2>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex min-h-12 items-center gap-2 rounded-lg border border-slate-600/80 bg-[#1b2631] px-4 py-2 text-sm font-semibold text-slate-200 transition hover:border-slate-400 hover:bg-[#22303e] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#079bf2]"
          >
            <RotateCcw className="h-4 w-4 text-slate-300" aria-hidden="true" />
            Reset
          </button>
        </div>

        <div className="mt-6 space-y-5">
          <div>
            <label
              htmlFor={currentReviewsId}
              className="block text-sm font-semibold text-slate-200"
            >
              Current number of Google reviews
            </label>
            <p id={currentReviewsHintId} className="mt-1 text-xs text-slate-400">
              Total published reviews on your Google Business Profile.
            </p>
            <input
              id={currentReviewsId}
              name="currentReviews"
              type="number"
              inputMode="numeric"
              min={0}
              step={1}
              value={fields.currentReviews}
              onChange={(e) => handleFieldChange("currentReviews", e.target.value)}
              onBlur={() => handleCountBlur("currentReviews")}
              aria-describedby={currentReviewsHintId}
              enterKeyHint="next"
              className="mt-2 block min-h-12 w-full rounded-lg border border-slate-600/80 bg-[#0d141b] px-4 py-3 text-base font-medium text-slate-100 tabular-nums placeholder:text-slate-500 focus:border-[#079bf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#079bf2]"
            />
          </div>

          <div>
            <label
              htmlFor={currentRatingId}
              className="block text-sm font-semibold text-slate-200"
            >
              Current average Google rating (1–5)
            </label>
            <p id={currentRatingHintId} className="mt-1 text-xs text-slate-400">
              Your existing star rating from 1.0 to 5.0.
            </p>
            <input
              id={currentRatingId}
              name="currentRating"
              type="number"
              inputMode="decimal"
              min={1}
              max={5}
              step={0.1}
              value={fields.currentRating}
              onChange={(e) => handleFieldChange("currentRating", e.target.value)}
              onBlur={() => handleRatingBlur("currentRating", 1)}
              aria-describedby={currentRatingHintId}
              enterKeyHint="next"
              className="mt-2 block min-h-12 w-full rounded-lg border border-slate-600/80 bg-[#0d141b] px-4 py-3 text-base font-medium text-slate-100 tabular-nums placeholder:text-slate-500 focus:border-[#079bf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#079bf2]"
            />
          </div>

          <div>
            <label
              htmlFor={additionalReviewsId}
              className="block text-sm font-semibold text-slate-200"
            >
              Number of additional reviews projected
            </label>
            <p id={additionalReviewsHintId} className="mt-1 text-xs text-slate-400">
              New reviews expected from follow-up or review requests.
            </p>
            <input
              id={additionalReviewsId}
              name="additionalReviews"
              type="number"
              inputMode="numeric"
              min={0}
              step={1}
              value={fields.additionalReviews}
              onChange={(e) => handleFieldChange("additionalReviews", e.target.value)}
              onBlur={() => handleCountBlur("additionalReviews")}
              aria-describedby={additionalReviewsHintId}
              enterKeyHint="next"
              className="mt-2 block min-h-12 w-full rounded-lg border border-slate-600/80 bg-[#0d141b] px-4 py-3 text-base font-medium text-slate-100 tabular-nums placeholder:text-slate-500 focus:border-[#079bf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#079bf2]"
            />
          </div>

          <div>
            <label
              htmlFor={additionalRatingId}
              className="block text-sm font-semibold text-slate-200"
            >
              Average star rating of additional reviews (1–5)
            </label>
            <p id={additionalRatingHintId} className="mt-1 text-xs text-slate-400">
              Expected average rating of the new reviews (e.g. 4.8 or 5.0).
            </p>
            <input
              id={additionalRatingId}
              name="additionalRating"
              type="number"
              inputMode="decimal"
              min={1}
              max={5}
              step={0.1}
              value={fields.additionalRating}
              onChange={(e) => handleFieldChange("additionalRating", e.target.value)}
              onBlur={() => handleRatingBlur("additionalRating", 5)}
              aria-describedby={additionalRatingHintId}
              enterKeyHint="done"
              className="mt-2 block min-h-12 w-full rounded-lg border border-slate-600/80 bg-[#0d141b] px-4 py-3 text-base font-medium text-slate-100 tabular-nums placeholder:text-slate-500 focus:border-[#079bf2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#079bf2]"
            />
          </div>
        </div>
      </form>

      {/* Results Panel */}
      <section
        aria-label="Projected Google Review Impact"
        className="rounded-xl border border-slate-600/70 bg-gradient-to-b from-[#1a242f] to-[#121a22] p-6 shadow-[0_14px_34px_rgba(0,0,0,0.4)] sm:p-8 lg:col-span-7"
      >
        <div className="border-b border-slate-700/60 pb-4">
          <h2 className="font-display text-2xl font-bold uppercase tracking-wide text-slate-100">
            Projected Impact
          </h2>
        </div>

        {/* Primary Projected Rating */}
        <div className="mt-6 rounded-lg border border-slate-600/60 bg-[#0d141b] p-5 sm:p-6">
          <div className="text-sm font-medium text-slate-300">Projected rating</div>
          <div className="mt-2 flex flex-wrap items-baseline gap-3">
            <output
              htmlFor={`${currentReviewsId} ${currentRatingId} ${additionalReviewsId} ${additionalRatingId}`}
              className="font-display text-5xl font-extrabold tracking-tight text-white tabular-nums sm:text-6xl"
            >
              {formatRating(results.projectedRating)}
            </output>
            <span className="inline-flex items-center gap-1 text-lg font-semibold text-amber-400">
              <Star className="h-5 w-5 fill-amber-400 text-amber-400" aria-hidden="true" />
              <span className="text-sm font-medium text-slate-300">out of 5.00</span>
            </span>
          </div>
        </div>

        {/* Secondary Metrics Grid */}
        <dl className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-lg border border-slate-700/70 bg-[#141d26] p-4">
            <dt className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Current rating
            </dt>
            <dd className="mt-2 font-display text-3xl font-bold text-slate-100 tabular-nums">
              {currentReviews > 0 ? results.currentRating.toFixed(2) : "—"}
            </dd>
          </div>

          <div className="rounded-lg border border-slate-700/70 bg-[#141d26] p-4">
            <dt className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Total projected reviews
            </dt>
            <dd className="mt-2 font-display text-3xl font-bold text-slate-100 tabular-nums">
              {results.totalReviews.toLocaleString("en-US")}
            </dd>
          </div>

          <div className="rounded-lg border border-slate-700/70 bg-[#141d26] p-4">
            <dt className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Difference in star rating
            </dt>
            <dd
              className={`mt-2 flex items-center gap-1.5 font-display text-3xl font-bold tabular-nums ${
                isPositive
                  ? "text-emerald-400"
                  : isNegative
                    ? "text-rose-400"
                    : "text-slate-200"
              }`}
            >
              {isPositive ? (
                <ArrowUpRight className="h-5 w-5 shrink-0" aria-hidden="true" />
              ) : isNegative ? (
                <ArrowDownRight className="h-5 w-5 shrink-0" aria-hidden="true" />
              ) : (
                <Minus className="h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
              )}
              <span>{formatDifference(results.ratingDifference)}</span>
            </dd>
          </div>
        </dl>

        <p className="mt-6 border-t border-slate-700/60 pt-4 text-xs leading-relaxed text-slate-400">
          Disclaimer: Projections are mathematical weighted-average estimates for planning
          purposes only. Actual Google Business Profile ratings may differ due to Google&apos;s
          rounding, review filtering, or timing of published reviews.
        </p>
      </section>
    </div>
  );
}
