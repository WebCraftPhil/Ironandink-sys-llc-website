import { describe, expect, it } from "vitest";
import { parseAnalyticsConsent, parseConsentStorageChange, persistAnalyticsConsent, persistAnalyticsConsentSafely, sanitizeAnalyticsParams } from "@/lib/analytics";

describe("parseAnalyticsConsent", () => {
  it("accepts persisted consent for cross-tab synchronization and rejects invalid values", () => {
    expect(parseAnalyticsConsent(JSON.stringify({
      essential: true,
      analytics: true,
      updatedAt: "2026-12-18T12:00:00.000Z",
    }))?.analytics).toBe(true);
    expect(parseAnalyticsConsent(JSON.stringify({
      essential: true,
      analytics: false,
      updatedAt: "2026-12-18T12:00:00.000Z",
    }))?.analytics).toBe(false);
    expect(parseAnalyticsConsent(null)).toBeNull();
    expect(parseAnalyticsConsent("{broken")).toBeNull();
  });
});

describe("parseConsentStorageChange", () => {
  it("treats localStorage.clear() and removal as revoked consent", () => {
    expect(parseConsentStorageChange(null, null)).toEqual({ handled: true, consent: null });
    expect(parseConsentStorageChange("ironink_cookie_consent_v1", null)).toEqual({ handled: true, consent: null });
    expect(parseConsentStorageChange("another-key", null)).toEqual({ handled: false, consent: null });
  });
});

describe("persistAnalyticsConsent", () => {
  it("fails closed and removes an old opt-in when persistence throws", () => {
    let removed = false;
    const storage = {
      setItem: () => { throw new Error("quota"); },
      getItem: () => JSON.stringify({ essential: true, analytics: true }),
      removeItem: () => { removed = true; },
    };
    expect(persistAnalyticsConsent(storage, {
      essential: true,
      analytics: false,
      updatedAt: "2026-12-18T12:00:00.000Z",
    })).toBe(false);
    expect(removed).toBe(true);
  });

  it("fails closed when storage property access throws", () => {
    expect(persistAnalyticsConsentSafely(() => {
      throw new Error("storage blocked");
    }, {
      essential: true,
      analytics: false,
      updatedAt: "2026-12-18T12:00:00.000Z",
    })).toBe(false);
  });
});

describe("sanitizeAnalyticsParams", () => {
  it("strips PII keys while preserving safe conversion metadata", () => {
    const clean = sanitizeAnalyticsParams({
      source_page: "home",
      has_phone: true,
      score_band: "moderate",
      email: "phil@example.com",
      phone: "6035550199",
      first_name: "Phil",
      last_name: "Greene",
      company: "Iron & Ink",
      message: "Call me",
      submission_id: "11111111-1111-4111-8111-111111111111",
      ip_address: "198.51.100.1",
      nested: { bad: true },
    });

    expect(clean).toEqual({
      source_page: "home",
      has_phone: true,
      score_band: "moderate",
    });
  });

  it("strips SMS and marketing consent answers so opt-in data never reaches analytics", () => {
    const clean = sanitizeAnalyticsParams({
      source_page: "home",
      has_phone: true,
      sms_consent: true,
      marketing_consent: false,
      SMS_Consent: true,
    });

    expect(clean).toEqual({
      source_page: "home",
      has_phone: true,
    });
  });
});
