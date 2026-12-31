import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("static chunk release cache policy", () => {
  it("requires revalidation even when a version transition returns a missing chunk", () => {
    const directives = readFileSync(new URL("../public/_headers", import.meta.url), "utf8")
      .split(/\r?\n/).filter((line) => line.trim() && !line.trim().startsWith("#"));
    expect(directives).toEqual([
      "/_next/static/*",
      "  Cache-Control: public, max-age=0, must-revalidate",
    ]);
  });
});
