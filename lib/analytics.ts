import { BRAND } from "./constants";

export const CONSENT_STORAGE_KEY = "ironink_cookie_consent_v1";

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
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { analytics?: unknown };
    return parsed?.analytics === true;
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
