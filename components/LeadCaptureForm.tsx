"use client";

import Link from "next/link";
import Script from "next/script";
import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { trackConversion } from "@/lib/analytics";
import { BRAND, CONSENT_TEXT, EMAIL_MARKETING_CONSENT_TEXT, SMS_CONSENT_TEXT } from "@/lib/constants";
import type { AuditBreakdownItem, LeadSourcePage } from "@/lib/lead-schema";

type TurnstileWidgetId = string;
type TurnstileApi = {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      action: string;
      theme?: "light" | "dark" | "auto";
      callback: (token: string) => void;
      "expired-callback"?: () => void;
      "error-callback"?: () => void;
    },
  ) => TurnstileWidgetId;
  reset: (widgetId: TurnstileWidgetId) => void;
  remove?: (widgetId: TurnstileWidgetId) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

export interface LeadCaptureFormProps {
  sourcePage: LeadSourcePage;
  turnstileAction: "home_lead" | "demo_lead" | "audit_lead";
  heading?: string;
  subheading?: string;
  submitLabel?: string;
  auditScore?: number;
  auditBreakdown?: AuditBreakdownItem[];
  compact?: boolean;
}

function createSubmissionId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  // Fallback RFC4122 v4 UUID for older environments
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function LeadCaptureForm({
  sourcePage,
  turnstileAction,
  heading = "Get Your Missed-Call System Setup",
  subheading = "Tell us about your business and we will follow up within one business day.",
  submitLabel = "Request Setup & Demo",
  auditScore,
  auditBreakdown,
  compact = false,
}: LeadCaptureFormProps) {
  const turnstileContainer = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<TurnstileWidgetId | null>(null);

  const [submissionId, setSubmissionId] = useState<string>(() => createSubmissionId());
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [company, setCompany] = useState("");
  const [tradeOrIndustry, setTradeOrIndustry] = useState("");
  const [monthlyMissedCalls, setMonthlyMissedCalls] = useState("");
  const [message, setMessage] = useState("");
  const [companyFax, setCompanyFax] = useState(""); // Honeypot
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [smsConsent, setSmsConsent] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const retryFingerprint = useRef<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const sitekey = process.env.NEXT_PUBLIC_TURNSTILE_SITEKEY?.trim() ?? "";

  const renderTurnstile = useCallback(() => {
    if (
      !sitekey ||
      submitted ||
      !turnstileContainer.current ||
      widgetIdRef.current !== null ||
      typeof window === "undefined" ||
      !window.turnstile
    ) {
      return;
    }

    widgetIdRef.current = window.turnstile.render(turnstileContainer.current, {
      sitekey,
      action: turnstileAction,
      theme: "light",
      callback: (token: string) => {
        setTurnstileToken(token);
      },
      "expired-callback": () => {
        setTurnstileToken("");
      },
      "error-callback": () => {
        setTurnstileToken("");
      },
    });
  }, [sitekey, turnstileAction, submitted]);

  useEffect(() => {
    if (submitted) {
      // Remove the widget when the form is hidden so a fresh token is issued on return.
      if (widgetIdRef.current !== null && typeof window !== "undefined" && window.turnstile?.remove) {
        window.turnstile.remove(widgetIdRef.current);
      }
      widgetIdRef.current = null;
      setTurnstileToken("");
      return;
    }

    renderTurnstile();
    return () => {
      if (
        widgetIdRef.current !== null &&
        typeof window !== "undefined" &&
        window.turnstile?.remove
      ) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [renderTurnstile, submitted]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});
    const fingerprint = JSON.stringify({ firstName, lastName, email, phone, company, tradeOrIndustry, monthlyMissedCalls, message, marketingConsent, smsConsent });
    const requestSubmissionId =
      retryFingerprint.current && retryFingerprint.current !== fingerprint
        ? createSubmissionId()
        : submissionId;
    if (requestSubmissionId !== submissionId) setSubmissionId(requestSubmissionId);
    setSubmitting(true);
    let succeeded = false;

    try {
      const params =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search)
          : null;

      const res = await fetch("/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submission_id: requestSubmissionId,
          source_page: sourcePage,
          first_name: firstName,
          last_name: lastName,
          email,
          phone,
          company,
          trade_or_industry: tradeOrIndustry,
          monthly_missed_calls: monthlyMissedCalls,
          message,
          companyFax,
          marketing_consent: marketingConsent,
          sms_consent: smsConsent,
          turnstile_token: turnstileToken,
          turnstile_action: turnstileAction,
          audit_score: auditScore,
          audit_breakdown: auditBreakdown,
          utm_source: params?.get("utm_source") ?? undefined,
          utm_medium: params?.get("utm_medium") ?? undefined,
          utm_campaign: params?.get("utm_campaign") ?? undefined,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        fieldErrors?: Record<string, string>;
      };

      if (!res.ok || data.ok !== true) {
        if (res.status === 409) {
          // This submission_id already belongs to a different payload; retry with a fresh ID.
          retryFingerprint.current = null;
          setSubmissionId(createSubmissionId());
        } else {
          retryFingerprint.current = fingerprint;
        }
        setFieldErrors(data.fieldErrors ?? {});
        setErrorMessage(
          data.error ||
            `We could not submit your request. Please try again or call ${BRAND.phoneDisplay}.`,
        );
        return;
      }

      trackConversion("lead_form_submitted", {
        source_page: sourcePage,
        has_phone: Boolean(phone.trim()),
        sms_consent: smsConsent,
        marketing_consent: marketingConsent,
      });

      succeeded = true;
      retryFingerprint.current = null;
      setSubmitted(true);
      // Keep submission_id stable across transient error retries, but rotate after a successful submit.
      setSubmissionId(createSubmissionId());
      setFirstName("");
      setLastName("");
      setEmail("");
      setPhone("");
      setCompany("");
      setTradeOrIndustry("");
      setMonthlyMissedCalls("");
      setMessage("");
      setMarketingConsent(false);
      setSmsConsent(false);
    } catch {
      retryFingerprint.current = fingerprint;
      setErrorMessage(
        `Network error while sending your request. Please call ${BRAND.phoneDisplay}.`,
      );
    } finally {
      setSubmitting(false);
      // Turnstile tokens are single-use; always clear and require a fresh token after any attempt.
      setTurnstileToken("");
      if (widgetIdRef.current !== null && typeof window !== "undefined" && window.turnstile) {
        if (window.turnstile.remove) {
          window.turnstile.remove(widgetIdRef.current);
          widgetIdRef.current = null;
          // On error the form is still visible; render a fresh widget so the user can retry.
          if (!succeeded) {
            setTimeout(() => renderTurnstile(), 0);
          }
        } else {
          window.turnstile.reset(widgetIdRef.current);
        }
      }
    }
  }

  if (submitted) {
    return (
      <div className="rounded-2xl border border-[var(--line)] bg-[var(--white)] p-6 shadow-sm sm:p-8">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" aria-hidden="true" />
          <div className="space-y-2">
            <h3 className="font-display text-2xl font-bold uppercase text-[var(--ink)]">
              Request Received
            </h3>
            <p className="text-sm leading-relaxed text-[var(--muted)]">
              Thanks — Phil and the Iron &amp; Ink Systems team have your details. Need an
              immediate answer? Call{" "}
              <a
                href={BRAND.phoneHref}
                className="font-semibold text-[var(--blue2)] underline underline-offset-4"
              >
                {BRAND.phoneDisplay}
              </a>
              .
            </p>
            <button
              type="button"
              onClick={() => setSubmitted(false)}
              className="mt-2 inline-flex rounded-lg border border-[var(--line)] px-4 py-2 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--paper)]"
            >
              Submit Another Request
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[var(--line)] bg-[var(--white)] p-6 shadow-sm sm:p-8">
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
        onReady={renderTurnstile}
      />

      <div className="mb-6 space-y-1.5">
        <h3 className="font-display text-2xl font-bold uppercase tracking-tight text-[var(--ink)] sm:text-3xl">
          {heading}
        </h3>
        <p className="text-sm leading-relaxed text-[var(--muted)]">{subheading}</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {/* Honeypot field: hidden from human visitors */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-[9999px] h-0 w-0 overflow-hidden"
        >
          <label htmlFor={`companyFax-${sourcePage}`}>Company Fax</label>
          <input
            id={`companyFax-${sourcePage}`}
            name="companyFax"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={companyFax}
            onChange={(e) => setCompanyFax(e.target.value)}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor={`firstName-${sourcePage}`}
              className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[var(--navy)]"
            >
              First Name *
            </label>
            <input
              id={`firstName-${sourcePage}`}
              name="first_name"
              type="text"
              required
              autoComplete="given-name"
              value={firstName}
              aria-invalid={Boolean(fieldErrors.first_name)}
              aria-describedby={fieldErrors.first_name ? `first-name-error-${sourcePage}` : undefined}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="Alex"
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--muted)] focus:border-[var(--blue2)] focus:bg-[var(--white)]"
            />
            {fieldErrors.first_name ? <p id={`first-name-error-${sourcePage}`} className="mt-1 text-xs text-red-700" role="alert">{fieldErrors.first_name}</p> : null}
          </div>

          <div>
            <label
              htmlFor={`lastName-${sourcePage}`}
              className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[var(--navy)]"
            >
              Last Name
            </label>
            <input
              id={`lastName-${sourcePage}`}
              name="last_name"
              type="text"
              autoComplete="family-name"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="Rivera"
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--muted)] focus:border-[var(--blue2)] focus:bg-[var(--white)]"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor={`email-${sourcePage}`}
              className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[var(--navy)]"
            >
              Work Email *
            </label>
            <input
              id={`email-${sourcePage}`}
              name="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              maxLength={254}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? `email-error-${sourcePage}` : undefined}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="alex@granitehvac.com"
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--muted)] focus:border-[var(--blue2)] focus:bg-[var(--white)]"
            />
            {fieldErrors.email ? <p id={`email-error-${sourcePage}`} className="mt-1 text-xs text-red-700" role="alert">{fieldErrors.email}</p> : null}
          </div>

          <div>
            <label
              htmlFor={`phone-${sourcePage}`}
              className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[var(--navy)]"
            >
              Mobile / Business Phone
            </label>
            <input
              id={`phone-${sourcePage}`}
              name="phone"
              type="tel"
              autoComplete="tel"
              value={phone}
              aria-invalid={Boolean(fieldErrors.phone)}
              aria-describedby={fieldErrors.phone ? `phone-error-${sourcePage}` : undefined}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="(603) 555-0148"
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--muted)] focus:border-[var(--blue2)] focus:bg-[var(--white)]"
            />
            {fieldErrors.phone ? <p id={`phone-error-${sourcePage}`} className="mt-1 text-xs text-red-700" role="alert">{fieldErrors.phone}</p> : null}
          </div>
        </div>

        {!compact ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor={`company-${sourcePage}`}
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[var(--navy)]"
              >
                Company Name
              </label>
              <input
                id={`company-${sourcePage}`}
                name="company"
                type="text"
                autoComplete="organization"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="Granite State Plumbing"
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--muted)] focus:border-[var(--blue2)] focus:bg-[var(--white)]"
              />
            </div>

            <div>
              <label
                htmlFor={`trade-${sourcePage}`}
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[var(--navy)]"
              >
                Trade / Industry
              </label>
              <select
                id={`trade-${sourcePage}`}
                name="trade_or_industry"
                value={tradeOrIndustry}
                onChange={(e) => setTradeOrIndustry(e.target.value)}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-3.5 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--blue2)] focus:bg-[var(--white)]"
              >
                <option value="">Select trade...</option>
                <option value="HVAC / Plumbing / Electrical">HVAC / Plumbing / Electrical</option>
                <option value="Roofing / Remodeling / GC">Roofing / Remodeling / GC</option>
                <option value="Landscaping / Tree / Paving">Landscaping / Tree / Paving</option>
                <option value="Auto / Towing / Marine">Auto / Towing / Marine</option>
                <option value="Other Local Service Business">Other Local Service Business</option>
              </select>
            </div>
          </div>
        ) : null}

        {!compact ? (
          <div>
            <label
              htmlFor={`missedCalls-${sourcePage}`}
              className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[var(--navy)]"
            >
              Estimated Missed Calls per Week
            </label>
            <select
              id={`missedCalls-${sourcePage}`}
              name="monthly_missed_calls"
              value={monthlyMissedCalls}
              onChange={(e) => setMonthlyMissedCalls(e.target.value)}
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-3.5 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--blue2)] focus:bg-[var(--white)]"
            >
              <option value="">Not sure yet</option>
              <option value="1-5 per week">1–5 missed calls / week</option>
              <option value="6-15 per week">6–15 missed calls / week</option>
              <option value="16+ per week">16+ missed calls / week</option>
            </select>
          </div>
        ) : null}

        <div>
          <label
            htmlFor={`message-${sourcePage}`}
            className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[var(--navy)]"
          >
            What are you hoping to fix first?
          </label>
          <textarea
            id={`message-${sourcePage}`}
            name="message"
            rows={compact ? 2 : 3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Missed calls while on jobs, slow quote follow-up, messy spreadsheet tracking..."
            className="w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--muted)] focus:border-[var(--blue2)] focus:bg-[var(--white)]"
          />
        </div>

        <div className="space-y-2.5 rounded-xl border border-[var(--line)] bg-[var(--paper)] p-3.5 text-xs leading-relaxed text-[var(--muted)]">
          <label className="flex cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              name="sms_consent"
              checked={smsConsent}
              onChange={(e) => setSmsConsent(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-[var(--line)] accent-[var(--blue2)]"
            />
            <span>
              {SMS_CONSENT_TEXT}{" "}
              <Link href="/privacy/" className="underline hover:text-[var(--ink)]">
                Privacy Policy
              </Link>{" "}
              &middot;{" "}
              <Link href="/terms/" className="underline hover:text-[var(--ink)]">
                Terms
              </Link>
            </span>
          </label>
          {fieldErrors.sms_consent ? <p className="pl-6 text-xs text-red-700" role="alert">{fieldErrors.sms_consent}</p> : null}

          <label className="flex cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              checked={marketingConsent}
              onChange={(e) => setMarketingConsent(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-[var(--line)] accent-[var(--blue2)]"
            />
            <span>
                {EMAIL_MARKETING_CONSENT_TEXT}
            </span>
          </label>
          {fieldErrors.marketing_consent ? <p className="pl-6 text-xs text-red-700" role="alert">{fieldErrors.marketing_consent}</p> : null}

          <p className="border-t border-[var(--line)] pt-2 text-[11px] text-[var(--muted)]">
            {CONSENT_TEXT}{" "}
            <Link href="/privacy/" className="underline hover:text-[var(--ink)]">
              Privacy Policy
            </Link>{" "}
            &middot;{" "}
            <Link href="/terms/" className="underline hover:text-[var(--ink)]">
              Terms
            </Link>
          </p>
        </div>

        <div className="pt-1">
          {sitekey ? (
            <div ref={turnstileContainer} />
          ) : (
            <p
              role="alert"
              className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900"
            >
              Human verification is not configured (<code>NEXT_PUBLIC_TURNSTILE_SITEKEY</code>{" "}
              missing). Please call {BRAND.phoneDisplay}.
            </p>
          )}
        </div>

        {errorMessage ? (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
          >
            {errorMessage}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={submitting || !turnstileToken}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--blue2)] px-5 py-3 text-sm font-semibold text-[var(--white)] shadow-sm transition hover:bg-[var(--blue-hover)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Sending...
            </>
          ) : (
            submitLabel
          )}
        </button>
      </form>
    </div>
  );
}
