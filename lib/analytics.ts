import { BRAND } from "./constants";

export const CONSENT_STORAGE_KEY = "ironink_cookie_consent_v1";

export interface AnalyticsConsent {
  essential: true;
  analytics: boolean;
  updatedAt: string;
}

export function parseAnalyticsConsent(raw: string | null): AnalyticsConsent | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Record<string, unknown>;
    if (
      value.essential === true &&
      typeof value.analytics === "boolean" &&
      typeof value.updatedAt === "string"
    ) {
      return {
        essential: true,
        analytics: value.analytics,
        updatedAt: value.updatedAt,
      };
    }
  } catch {
    // Invalid persisted data is treated as no consent.
  }
  return null;
}

export function parseConsentStorageChange(
  key: string | null,
  newValue: string | null,
): { handled: boolean; consent: AnalyticsConsent | null } {
  if (key !== CONSENT_STORAGE_KEY && key !== null) return { handled: false, consent: null };
  return { handled: true, consent: key === null || newValue === null ? null : parseAnalyticsConsent(newValue) };
}

export function persistAnalyticsConsent(
  storage: Pick<Storage, "setItem" | "getItem" | "removeItem">,
  consent: AnalyticsConsent,
): boolean {
  try {
    const serialized = JSON.stringify(consent);
    storage.setItem(CONSENT_STORAGE_KEY, serialized);
    if (storage.getItem(CONSENT_STORAGE_KEY) === serialized) return true;
  } catch {
    // Continue to remove any older permission after a failed write or read.
  }
  try {
    // Remove any older opt-in that could otherwise be restored on a reload.
    storage.removeItem(CONSENT_STORAGE_KEY);
  } catch {
    // Tracking still remains disabled for this live page.
  }
  return false;
}

export function persistAnalyticsConsentSafely(
  getStorage: () => Pick<Storage, "setItem" | "getItem" | "removeItem">,
  consent: AnalyticsConsent,
): boolean {
  try {
    return persistAnalyticsConsent(getStorage(), consent);
  } catch {
    return false;
  }
}

const PII_KEYS = new Set([
  "email",
  "phone",
  "first_name",
  "last_name",
  "firstname",
  "lastname",
  "name",
  "full_name",
  "company",
  "message",
  "ip",
  "ip_address",
  "submission_id",
  "user_agent",
  // SMS and email opt-in answers stay out of analytics. The privacy policy says
  // text messaging opt-in data and consent are not shared with third parties.
  "sms_consent",
  "marketing_consent",
]);

export type AnalyticsParamValue = string | number | boolean;

export function sanitizeAnalyticsParams(
  params: Record<string, unknown>,
): Record<string, AnalyticsParamValue> {
  const clean: Record<string, AnalyticsParamValue> = {};
  for (const [key, value] of Object.entries(params)) {
    if (PII_KEYS.has(key.toLowerCase())) continue;
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      clean[key] = value;
    }
  }
  return clean;
}

export function hasAnalyticsConsent(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return parseAnalyticsConsent(window.localStorage.getItem(CONSENT_STORAGE_KEY))?.analytics === true;
  } catch {
    return false;
  }
}

export function revokeGa4Tracking(ga4Id = process.env.NEXT_PUBLIC_GA4_ID?.trim() ?? ""): void {
  if (typeof window === "undefined") return;

  const win = window as unknown as Record<string, unknown> & {
    gtag?: (...args: unknown[]) => void;
  };
  if (ga4Id) {
    win[`ga-disable-${ga4Id}`] = true;
  }
  if (typeof win.gtag === "function") {
    win.gtag("consent", "update", { analytics_storage: "denied" });
  }

  if (typeof document === "undefined") return;
  const cookieNames = document.cookie
    .split(";")
    .map((c) => c.trim().split("=")[0])
    .filter((name) => name === "_ga" || name === "_gid" || name === "_gat" || name.startsWith("_ga_"));

  const hostParts = window.location.hostname.split(".");
  const domains = new Set<string>([""]);
  if (hostParts.length >= 2) {
    domains.add(window.location.hostname);
    domains.add(`.${hostParts.slice(-2).join(".")}`);
  }

  for (const name of cookieNames) {
    for (const domain of domains) {
      const domainAttr = domain ? `; domain=${domain}` : "";
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domainAttr}; SameSite=Lax`;
    }
  }
}

export function grantGa4Tracking(ga4Id = process.env.NEXT_PUBLIC_GA4_ID?.trim() ?? ""): void {
  if (typeof window === "undefined") return;
  const win = window as unknown as Record<string, unknown> & {
    gtag?: (...args: unknown[]) => void;
  };
  if (ga4Id) {
    win[`ga-disable-${ga4Id}`] = false;
  }
  if (typeof win.gtag === "function") {
    win.gtag("consent", "update", { analytics_storage: "granted" });
  }
}

export function trackConversion(
  eventName: string,
  params: Record<string, unknown> = {},
): void {
  if (!hasAnalyticsConsent() || typeof window === "undefined") return;
  const ga4Id = process.env.NEXT_PUBLIC_GA4_ID?.trim() ?? "";
  if (!ga4Id) return;
  const win = window as unknown as Record<string, unknown> & {
    gtag?: (...args: unknown[]) => void;
  };
  if (ga4Id && win[`ga-disable-${ga4Id}`] === true) return;
  if (typeof win.gtag !== "function") return;

  win.gtag("event", eventName, sanitizeAnalyticsParams(params));
}
