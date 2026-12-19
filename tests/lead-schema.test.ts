import { describe, expect, it } from "vitest";
import { validateLeadPayload } from "@/lib/lead-schema";

const VALID_PAYLOAD = {
  submission_id: "11111111-1111-4111-8111-111111111111",
  source_page: "home",
  first_name: "Phil",
  last_name: "Greene",
  email: "phil@example.com",
  phone: "(603) 555-0199",
  company: "Granite Plumbing",
  marketing_consent: false,
  sms_consent: true,
  turnstile_token: "test-token",
  companyFax: "",
};

describe("validateLeadPayload", () => {
  it("accepts a valid payload and normalizes email", () => {
    const res = validateLeadPayload({ ...VALID_PAYLOAD, email: "  Phil@Example.com " });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.email).toBe("phil@example.com");
      expect(res.data.first_name).toBe("Phil");
    }
  });

  it("rejects honeypot submissions when companyFax is populated", () => {
    const res = validateLeadPayload({ ...VALID_PAYLOAD, companyFax: "555-1234" });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe("honeypot");
    }
  });

  it("requires a valid 10-digit phone when sms_consent is true", () => {
    const res = validateLeadPayload({ ...VALID_PAYLOAD, phone: "123", sms_consent: true });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe("validation_error");
      expect(res.fieldErrors?.phone).toBeTruthy();
    }
  });

  it("accepts domestic and +1 country-code phones but rejects a bare leading plus sign", () => {
    for (const phone of ["(603) 555-0199", "1-603-555-0199", "+1 (603) 555-0199"]) {
      expect(validateLeadPayload({ ...VALID_PAYLOAD, phone }).ok).toBe(true);
    }
    for (const phone of ["+6035550199", "+ 603 555 0199"]) {
      const res = validateLeadPayload({ ...VALID_PAYLOAD, phone });
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.fieldErrors?.phone).toBeTruthy();
    }
  });

  it("rejects invalid submission_id UUIDs and out-of-range audit scores", () => {
    const res = validateLeadPayload({
      ...VALID_PAYLOAD,
      submission_id: "not-a-uuid",
      audit_score: 120,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.fieldErrors?.submission_id).toBeTruthy();
      expect(res.fieldErrors?.audit_score).toBeTruthy();
    }
  });

  it("rejects numeric strings for audit scores, malformed US phones, and overlong email", () => {
    for (const payload of [
      { ...VALID_PAYLOAD, audit_score: "85" },
      { ...VALID_PAYLOAD, phone: "555-1234", sms_consent: false },
      { ...VALID_PAYLOAD, email: `${"a".repeat(250)}@example.com` },
    ]) {
      const res = validateLeadPayload(payload);
      expect(res.ok).toBe(false);
    }
  });

  it("enforces strict boolean validation for supplied marketing_consent and sms_consent", () => {
    for (const invalidVal of ["false", "true", 1, 0, null]) {
      const res = validateLeadPayload({
        ...VALID_PAYLOAD,
        marketing_consent: invalidVal,
        sms_consent: invalidVal,
      });
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.code).toBe("validation_error");
        expect(res.fieldErrors?.marketing_consent).toBeTruthy();
        expect(res.fieldErrors?.sms_consent).toBeTruthy();
      }
    }
  });

  it("defaults omitted consent flags to false and preserves explicit false", () => {
    const { marketing_consent: _m, sms_consent: _s, ...rest } = VALID_PAYLOAD as any;
    const omitted = validateLeadPayload({ ...rest, sms_consent: false });
    expect(omitted.ok).toBe(true);
    if (omitted.ok) {
      expect(omitted.data.marketing_consent).toBe(false);
      expect(omitted.data.sms_consent).toBe(false);
    }
  });
});
