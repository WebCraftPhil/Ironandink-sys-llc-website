import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CAMPAIGN_STORAGE_KEY, CONSENT_STORAGE_KEY, getCampaignAttribution,
  grantGa4Tracking, revokeGa4Tracking,
} from "@/lib/analytics";

import { serializeLeadSubmission } from "@/lib/lead-client";

function storage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
    removeItem: (key: string) => { data.delete(key); },
  };
}

let local: ReturnType<typeof storage>;
let session: ReturnType<typeof storage>;
let location: { search: string; hostname: string };
function consent(analytics: boolean, updatedAt = "2026-12-30T12:00:00Z") {
  local.setItem(CONSENT_STORAGE_KEY, JSON.stringify({ essential: true, analytics, updatedAt }));
}
const tagged = "?utm_source=facebook&utm_medium=paid_social&utm_campaign=founding-clients";
const campaign = { utm_source: "facebook", utm_medium: "paid_social", utm_campaign: "founding-clients" };

beforeEach(() => {
  local = storage();
  session = storage();
  location = { search: "", hostname: "example.com" };
  vi.stubGlobal("window", { localStorage: local, sessionStorage: session, location });
  grantGa4Tracking("");
});
afterEach(() => {
  revokeGa4Tracking("");
  vi.unstubAllGlobals();
});

describe("TRACK-03 campaign attribution", () => {
  it("does not retain or attach tags before consent or after explicit denial", () => {
    location.search = tagged;
    expect(getCampaignAttribution()).toEqual({});
    consent(false);
    expect(getCampaignAttribution()).toEqual({});
    expect(session.getItem(CAMPAIGN_STORAGE_KEY)).toBeNull();
  });
  it("captures the tagged landing on opt-in and carries it into the untagged form payload", () => {
    location.search = tagged;
    consent(true);
    grantGa4Tracking("");
    location.search = "";
    const payload = { source_page: "demo" as const, submission_id: "22222222-2222-4222-8222-222222222222",
      first_name: "Test", email: "test@example.com", marketing_consent: false, sms_consent: false, turnstile_token: "test" };
    expect(JSON.parse(serializeLeadSubmission(payload))).toEqual({ ...payload, ...campaign });
    expect(getCampaignAttribution()).toEqual(campaign);
  });
  it("does not recover a tagged landing visited before consent after navigating away", () => {
    location.search = tagged;
    getCampaignAttribution();
    location.search = "";
    consent(true);
    grantGa4Tracking("");
    expect(getCampaignAttribution()).toEqual({});
  });
  it("replaces the whole tuple on a new campaign and preserves it across untagged navigation", () => {
    consent(true);
    location.search = tagged;
    expect(getCampaignAttribution()).toEqual(campaign);
    location.search = "?utm_source=google&gclid=ignored";
    expect(getCampaignAttribution()).toEqual({ utm_source: "google" });
    location.search = "";
    expect(getCampaignAttribution()).toEqual({ utm_source: "google" });
  });
  it("clears on revocation even if the persisted opt-in cannot be removed", () => {
    consent(true);
    location.search = tagged;
    getCampaignAttribution();
    revokeGa4Tracking("");
    expect(session.getItem(CAMPAIGN_STORAGE_KEY)).toBeNull();
    expect(getCampaignAttribution()).toEqual({});
    location.search = "";
    consent(true, "new-consent");
    grantGa4Tracking("");
    expect(getCampaignAttribution()).toEqual({});
  });
  it("fails closed on consent removal or changed consent version", () => {
    consent(true);
    location.search = tagged;
    getCampaignAttribution();
    location.search = "";
    consent(true, "new-consent");
    expect(getCampaignAttribution()).toEqual({});
    location.search = tagged;
    getCampaignAttribution();
    local.removeItem(CONSENT_STORAGE_KEY);
    expect(getCampaignAttribution()).toEqual({});
    expect(session.getItem(CAMPAIGN_STORAGE_KEY)).toBeNull();
  });
  it("ignores unknown fields and rejects emails, URLs, oversized or empty values", () => {
    consent(true);
    location.search = "?utm_source=person%40example.com&utm_medium=https%3A%2F%2Fexample.com&utm_campaign=" + "a".repeat(101) + "&gclid=ignore";
    expect(getCampaignAttribution()).toEqual({});
    expect(session.getItem(CAMPAIGN_STORAGE_KEY)).toBeNull();
    location.search = "?utm_source=meta&utm_medium=&utm_campaign=local-2026&email=ignore";
    expect(getCampaignAttribution()).toEqual({ utm_source: "meta", utm_campaign: "local-2026" });
  });
  it("ignores malformed or untrusted stored data", () => {
    consent(true);
    session.setItem(CAMPAIGN_STORAGE_KEY, "{invalid");
    expect(getCampaignAttribution()).toEqual({});
    session.setItem(CAMPAIGN_STORAGE_KEY, JSON.stringify({
      consentUpdatedAt: "2026-12-30T12:00:00Z",
      campaign: { utm_source: "meta", utm_medium: "person@example.com", email: "secret" },
    }));
    expect(getCampaignAttribution()).toEqual({ utm_source: "meta" });
  });
  it("recognizes a newly persisted opt-in before the cross-tab storage event", () => {
    consent(false);
    revokeGa4Tracking("");
    consent(true, "new-consent");
    location.search = tagged;
    expect(getCampaignAttribution()).toEqual(campaign);
  });
  it("preserves the consent-bound in-memory fallback across navigation when session storage throws", () => {
    consent(true);
    Object.defineProperty(window, "sessionStorage", { get() { throw new Error("blocked"); } });
    location.search = tagged;
    expect(getCampaignAttribution()).toEqual(campaign);
    location.search = "";
    expect(getCampaignAttribution()).toEqual(campaign);
    consent(false, "withdrawn");
    expect(getCampaignAttribution()).toEqual({});
    consent(true, "new-grant");
    expect(getCampaignAttribution()).toEqual({});
  });
  it("does not attach tags when analytics consent storage is inaccessible", () => {
    consent(true);
    Object.defineProperty(window, "localStorage", { get() { throw new Error("blocked"); } });
    location.search = tagged;
    expect(getCampaignAttribution()).toEqual({});
  });
});
