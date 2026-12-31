import { cleanCampaign } from "./campaign-tags";

export type LeadSourcePage = "home" | "demo" | "lead-leak-audit";

export interface AuditBreakdownItem {
  areaId: string;
  areaTitle: string;
  score: number;
  maxScore: number;
  finding: string;
}

export interface LeadSubmissionInput {
  submission_id: string;
  source_page: LeadSourcePage;
  first_name: string;
  last_name?: string;
  email: string;
  phone?: string;
  company?: string;
  trade_or_industry?: string;
  monthly_missed_calls?: string;
  message?: string;
  marketing_consent: boolean;
  sms_consent: boolean;
  turnstile_token: string;
  turnstile_action?: string;
  companyFax?: string; // Honeypot field - must be empty
  audit_score?: number;
  audit_breakdown?: AuditBreakdownItem[];
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
}

export type ValidationResult =
  | { ok: true; data: LeadSubmissionInput }
  | { ok: false; code: "honeypot" | "validation_error"; message: string; fieldErrors?: Record<string, string> };

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const VALID_SOURCES = new Set<LeadSourcePage>(["home", "demo", "lead-leak-audit"]);

function cleanString(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLen);
}

function cleanOptionalString(value: unknown, maxLen: number): string | undefined {
  const cleaned = cleanString(value, maxLen);
  return cleaned.length > 0 ? cleaned : undefined;
}

export function validateLeadPayload(raw: unknown): ValidationResult {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {
      ok: false,
      code: "validation_error",
      message: "Request body must be a JSON object.",
    };
  }

  const body = raw as Record<string, unknown>;

  // Honeypot check: bots often fill hidden fax/company fields.
  const honeypot = cleanString(body.companyFax, 200);
  if (honeypot.length > 0) {
    return {
      ok: false,
      code: "honeypot",
      message: "Submission rejected.",
    };
  }

  const fieldErrors: Record<string, string> = {};

  const submissionId = cleanString(body.submission_id, 64);
  if (!UUID_REGEX.test(submissionId)) {
    fieldErrors.submission_id = "A valid submission_id UUID is required.";
  }

  const sourcePage = cleanString(body.source_page, 40) as LeadSourcePage;
  if (!VALID_SOURCES.has(sourcePage)) {
    fieldErrors.source_page = "Invalid source_page.";
  }

  const firstName = cleanString(body.first_name, 80);
  if (firstName.length < 1) {
    fieldErrors.first_name = "First name is required.";
  }

  const rawEmail = typeof body.email === "string" ? body.email.trim() : "";
  const email = rawEmail.toLowerCase();
  if (email.length > 254 || !EMAIL_REGEX.test(email)) {
    fieldErrors.email = "Please enter a valid email address.";
  }

  const phone = cleanOptionalString(body.phone, 40);
  if (phone) {
    const normalized = phone.replace(/[\s().-]/g, "");
    if (!/^(?:\+1|1)?[2-9]\d{2}[2-9]\d{6}$/.test(normalized)) {
      fieldErrors.phone = "Please enter a valid US phone number.";
    }
  }

  const marketingConsentRaw = body.marketing_consent;
  const smsConsentRaw = body.sms_consent;
  if (marketingConsentRaw !== undefined && typeof marketingConsentRaw !== "boolean") {
    fieldErrors.marketing_consent = "marketing_consent must be a boolean.";
  }
  if (smsConsentRaw !== undefined && typeof smsConsentRaw !== "boolean") {
    fieldErrors.sms_consent = "sms_consent must be a boolean.";
  }

  // Omitted consent flags default to false; explicit false is preserved.
  const marketingConsent = marketingConsentRaw === true;
  const smsConsent = smsConsentRaw === true;
  if (smsConsent && !phone) {
    fieldErrors.phone = "A valid US phone number is required when SMS consent is checked.";
  }

  const turnstileToken = cleanString(body.turnstile_token, 2048);
  if (turnstileToken.length === 0) {
    fieldErrors.turnstile_token = "Please complete the human verification check.";
  }

  let auditScore: number | undefined;
  if (body.audit_score !== undefined && body.audit_score !== null) {
    const parsedScore = typeof body.audit_score === "number" ? body.audit_score : Number.NaN;
    if (!Number.isInteger(parsedScore) || parsedScore < 0 || parsedScore > 100) {
      fieldErrors.audit_score = "Audit score must be an integer between 0 and 100.";
    } else {
      auditScore = parsedScore;
    }
  }

  let auditBreakdown: AuditBreakdownItem[] | undefined;
  if (Array.isArray(body.audit_breakdown)) {
    auditBreakdown = body.audit_breakdown
      .slice(0, 10)
      .filter((item): item is AuditBreakdownItem => {
        if (!item || typeof item !== "object") return false;
        const candidate = item as Record<string, unknown>;
        return (
          typeof candidate.areaId === "string" &&
          typeof candidate.areaTitle === "string" &&
          typeof candidate.score === "number" &&
          typeof candidate.maxScore === "number" &&
          Number.isFinite(candidate.score) &&
          Number.isFinite(candidate.maxScore) &&
          typeof candidate.finding === "string"
        );
      })
      .map((item) => ({
        areaId: cleanString(item.areaId, 60),
        areaTitle: cleanString(item.areaTitle, 100),
        score: item.score,
        maxScore: item.maxScore,
        finding: cleanString(item.finding, 300),
      }));
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      code: "validation_error",
      message: "Please check the highlighted fields and try again.",
      fieldErrors,
    };
  }

  return {
    ok: true,
    data: {
      submission_id: submissionId,
      source_page: sourcePage,
      first_name: firstName,
      last_name: cleanOptionalString(body.last_name, 80),
      email,
      phone,
      company: cleanOptionalString(body.company, 120),
      trade_or_industry: cleanOptionalString(body.trade_or_industry, 100),
      monthly_missed_calls: cleanOptionalString(body.monthly_missed_calls, 60),
      message: cleanOptionalString(body.message, 2000),
      marketing_consent: marketingConsent,
      sms_consent: smsConsent,
      turnstile_token: turnstileToken,
      turnstile_action: cleanOptionalString(body.turnstile_action, 32),
      audit_score: auditScore,
      audit_breakdown: auditBreakdown,
      utm_source: cleanCampaign(body.utm_source),
      utm_medium: cleanCampaign(body.utm_medium),
      utm_campaign: cleanCampaign(body.utm_campaign),
    },
  };
}
