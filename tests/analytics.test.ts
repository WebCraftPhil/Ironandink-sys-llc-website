import { describe, expect, it } from "vitest";
import { sanitizeAnalyticsParams } from "@/lib/analytics";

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
});
