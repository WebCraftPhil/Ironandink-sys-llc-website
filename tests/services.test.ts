import { describe, expect, it } from "vitest";
import { SERVICES, getService, serviceHref } from "@/lib/services";

describe("service pages", () => {
  it("has five distinct services with unique titles, descriptions, and slugs", () => {
    expect(SERVICES).toHaveLength(5);
    for (const key of ["slug", "title", "description"] as const) {
      expect(new Set(SERVICES.map((s) => s[key])).size).toBe(5);
    }
  });
  it("keeps unrelated routes and invalid slugs out of related links", () => {
    for (const service of SERVICES) {
      expect(serviceHref(service.slug)).toBe(`/services/${service.slug}/`);
      expect(service.related).not.toContain(service.slug);
      for (const slug of service.related) expect(getService(slug).slug).toBe(slug);
      expect(service.faq).toHaveLength(3);
    }
    expect(() => getService("unknown")).toThrow();
  });
});
