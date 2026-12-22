"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, RotateCcw } from "lucide-react";
import { LeadCaptureForm } from "@/components/LeadCaptureForm";
import { trackConversion } from "@/lib/analytics";
import type { AuditBreakdownItem } from "@/lib/lead-schema";

interface AuditOption {
  label: string;
  score: number;
  finding: string;
}

interface AuditArea {
  id: string;
  title: string;
  question: string;
  options: AuditOption[];
}

const AUDIT_AREAS: AuditArea[] = [
  {
    id: "missed_call_speed",
    title: "1. Missed-Call Response Speed",
    question: "When you miss an incoming call on a job site, what happens right now?",
    options: [
      {
        label: "It goes to voicemail (most callers hang up)",
        score: 0,
        finding: "Voicemail-only missed calls lose up to 80% of callers to the next listing.",
      },
      {
        label: "We try to call back at lunch or end of day",
        score: 7,
        finding: "Same-day callbacks help, but callers often book someone else within 15 minutes.",
      },
      {
        label: "Office staff usually catches it or texts manually",
        score: 14,
        finding: "Manual coverage works during calm hours but breaks during peak call spikes.",
      },
      {
        label: "Instant automated text-back goes out in under 30 seconds",
        score: 20,
        finding: "Strong coverage — instant SMS keeps the caller engaged while you finish the job.",
      },
    ],
  },
  {
    id: "after_hours",
    title: "2. After-Hours & Weekend Coverage",
    question: "How are calls and quote requests handled after 5:00 PM or on weekends?",
    options: [
      {
        label: "Unanswered until the next business morning",
        score: 0,
        finding: "Evening and weekend homeowners rarely wait until Monday morning.",
      },
      {
        label: "Owner answers personal cell whenever possible",
        score: 7,
        finding: "Answering personally burns out evenings and still misses calls during family time.",
      },
      {
        label: "Answering service takes a message",
        score: 14,
        finding: "Good baseline, though adding an instant booking link speeds up conversion.",
      },
      {
        label: "Automated after-hours SMS + self-serve booking link",
        score: 20,
        finding: "Well-covered — prospects can lock in an estimate slot 24/7.",
      },
    ],
  },
  {
    id: "web_speed_to_lead",
    title: "3. Website & Form Speed-to-Lead",
    question: "How quickly does a new website quote form receive a response?",
    options: [
      {
        label: "Within 24+ hours (or whenever we check email)",
        score: 0,
        finding: "Slow inbox responses dramatically lower close rates on warm web leads.",
      },
      {
        label: "Within a few hours during business days",
        score: 7,
        finding: "Faster than average, but automated confirmation + SMS cuts drop-off.",
      },
      {
        label: "Under 15 minutes manually",
        score: 14,
        finding: "Great discipline; automating the first touch saves team time.",
      },
      {
        label: "Instant SMS/email confirmation + CRM logging + calendar link",
        score: 20,
        finding: "Dialed in — leads get immediate acknowledgement and next steps.",
      },
    ],
  },
  {
    id: "quote_followup",
    title: "4. Quote Follow-Up Consistency",
    question: "What happens after you send an estimate and the customer goes quiet?",
    options: [
      {
        label: "We rarely follow up unless they call us back",
        score: 0,
        finding: "Unfollowed estimates are one of the highest-ROI revenue leaks in the trades.",
      },
      {
        label: "We remember to check in occasionally",
        score: 7,
        finding: "Ad-hoc follow-up leaves booked jobs on the table during busy weeks.",
      },
      {
        label: "We follow up once or twice manually",
        score: 14,
        finding: "Solid habit; a light 5-day automated check-in removes the manual chore.",
      },
      {
        label: "Automated 3–5 day polite SMS/email follow-up sequence",
        score: 20,
        finding: "Consistent follow-up captures homeowners who just got busy.",
      },
    ],
  },
  {
    id: "review_capture",
    title: "5. Review & Referral Capture",
    question: "How do you collect Google reviews after completing a job?",
    options: [
      {
        label: "We don't have a formal review process",
        score: 0,
        finding: "Fewer recent Google reviews hurts local map-pack visibility and call volume.",
      },
      {
        label: "We ask verbally at the end of some jobs",
        score: 7,
        finding: "Verbal asks work occasionally, but customers forget without a direct link.",
      },
      {
        label: "We send a review link manually when we remember",
        score: 14,
        finding: "Good start; automating the request right after job completion scales it.",
      },
      {
        label: "Automated SMS review link sent after every completed job",
        score: 20,
        finding: "Compounding local SEO advantage — steady stream of fresh reviews.",
      },
    ],
  },
];

export function LeadLeakAuditClient() {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const trackedCompletion = useRef(false);

  const answeredCount = Object.keys(answers).length;
  const allAnswered = answeredCount === AUDIT_AREAS.length;

  const { totalScore, breakdown, band } = useMemo(() => {
    const items: AuditBreakdownItem[] = AUDIT_AREAS.map((area) => {
      const selectedIdx = answers[area.id] ?? 0;
      const option = area.options[selectedIdx] ?? area.options[0];
      return {
        areaId: area.id,
        areaTitle: area.title,
        score: option.score,
        maxScore: 20,
        finding: option.finding,
      };
    });

    const sum = items.reduce((acc, item) => acc + item.score, 0);
    let label = "High Lead Leak Risk";
    let summary =
      "You are likely losing high-intent callers and unfollowed quotes every week. Fixing missed-call text-back first will give you the fastest lift.";

    if (sum >= 75) {
      label = "Strong Foundation";
      summary =
        "Your lead capture is ahead of most local competitors. Focus on tightening any remaining manual steps and automating quote follow-up.";
    } else if (sum >= 45) {
      label = "Moderate Lead Leak";
      summary =
        "You have good habits in place, but gaps in speed-to-lead or after-hours coverage are costing you booked jobs.";
    }

    return {
      totalScore: sum,
      breakdown: items,
      band: { label, summary },
    };
  }, [answers]);

  useEffect(() => {
    if (allAnswered && !trackedCompletion.current) {
      trackedCompletion.current = true;
      const scoreBand =
        totalScore >= 75 ? "strong" : totalScore >= 45 ? "moderate" : "high_risk";
      trackConversion("audit_completed", { score_band: scoreBand });
    } else if (!allAnswered) {
      trackedCompletion.current = false;
    }
  }, [allAnswered, totalScore]);

  return (
    <div className="space-y-10">
      {/* Progress bar */}
      <div className="rounded-2xl border border-[var(--line)] bg-[var(--white)] p-5 shadow-sm">
        <div className="flex items-center justify-between text-sm font-medium">
          <span className="text-[var(--ink)]">
            Diagnostic Progress:{" "}
            <strong className="tabular-nums">
              {answeredCount} / {AUDIT_AREAS.length}
            </strong>{" "}
            areas completed
          </span>
          {answeredCount > 0 ? (
            <button
              type="button"
              onClick={() => setAnswers({})}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--muted)] hover:text-[var(--ink)]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset
            </button>
          ) : null}
        </div>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[var(--paper)]">
          <div
            className="h-full rounded-full bg-[var(--blue)] transition-all duration-300"
            style={{ width: `${(answeredCount / AUDIT_AREAS.length) * 100}%` }}
          />
        </div>
      </div>

      {/* 5 Areas */}
      <div className="space-y-6">
        {AUDIT_AREAS.map((area) => {
          const selected = answers[area.id];
          return (
            <fieldset
              key={area.id}
              className="rounded-2xl border border-[var(--line)] bg-[var(--white)] p-6 shadow-sm"
            >
              <legend className="font-display text-2xl font-bold uppercase text-[var(--ink)]">
                {area.title}
              </legend>
              <p className="mt-1 text-sm text-[var(--muted)]">{area.question}</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {area.options.map((opt, idx) => {
                  const isSelected = selected === idx;
                  return (
                    <label
                      key={opt.label}
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-sm transition ${
                        isSelected
                          ? "border-[var(--blue)] bg-sky-50/70 text-[var(--ink)]"
                          : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:border-slate-300"
                      }`}
                    >
                      <input
                        type="radio"
                        name={area.id}
                        checked={isSelected}
                        onChange={() =>
                          setAnswers((prev) => ({
                            ...prev,
                            [area.id]: idx,
                          }))
                        }
                        className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--blue2)]"
                      />
                      <span className="leading-snug">{opt.label}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          );
        })}
      </div>

      {/* Results — shown immediately when all 5 areas are answered, no email required */}
      {allAnswered ? (
        <section
          aria-live="polite"
          className="space-y-8 rounded-2xl border-2 border-[var(--blue)] bg-[var(--white)] p-6 shadow-md sm:p-8"
        >
          <div className="flex flex-col justify-between gap-6 border-b border-[var(--line)] pb-6 sm:flex-row sm:items-center">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--blue2)]">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Your Diagnostic Results (No Sign-Up Required)
              </div>
              <h2 className="font-display text-3xl font-extrabold uppercase text-[var(--ink)] sm:text-4xl">
                {band.label}
              </h2>
              <p className="max-w-2xl text-sm leading-relaxed text-[var(--muted)]">
                {band.summary}
              </p>
            </div>
            <div className="shrink-0 rounded-2xl bg-[var(--ink)] px-6 py-4 text-center text-[var(--white)]">
              <p className="text-xs uppercase tracking-wider text-slate-300">Audit Score</p>
              <p className="font-display text-5xl font-extrabold text-[var(--blue)] tabular-nums">
                {totalScore}
                <span className="text-xl text-slate-400">/100</span>
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {breakdown.map((item) => (
              <div
                key={item.areaId}
                className="rounded-xl border border-[var(--line)] bg-[var(--paper)] p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-bold uppercase text-[var(--ink)]">
                    {item.areaTitle}
                  </h3>
                  <span className="rounded-md bg-[var(--white)] px-2.5 py-0.5 text-xs font-bold text-[var(--navy)] tabular-nums">
                    {item.score}/{item.maxScore}
                  </span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
                  {item.finding}
                </p>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Always-accessible inquiry & SMS opt-in form; attaches audit score once completed */}
      <section aria-label="Lead Leak Audit Inquiry Form">
        <LeadCaptureForm
          sourcePage="lead-leak-audit"
          turnstileAction="audit_lead"
          heading={
            allAnswered
              ? "Optional: Save & Review Your Audit with Phil"
              : "Optional: Request a Lead Leak Review"
          }
          subheading={
            allAnswered
              ? "Want a tailored fix plan for your score? Send your audit results below and we will follow up with specific recommendations."
              : "Complete the 5 questions above for an instant score, or send your details below to request a walkthrough with Phil."
          }
          submitLabel={allAnswered ? "Save & Send My Audit" : "Request Lead Leak Review"}
          auditScore={allAnswered ? totalScore : undefined}
          auditBreakdown={allAnswered ? breakdown : undefined}
          compact
        />
      </section>
    </div>
  );
}
