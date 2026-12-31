// Run after a staging-only deploy. Does not submit a lead or contact GA4.
import assert from "node:assert/strict";

// A qualified no-cache directive permits cached response-body reuse.
export function isRevalidatable(policy) {
  const directives = (policy.match(/(?:[^,"]|"[^"]*")+/g) ?? []).map((s) => s.trim().toLowerCase());
  return !directives.includes("immutable") && directives.some((s) => /^(?:no-cache|no-store|max-age\s*=\s*(?:0|"0"))$/.test(s));
}
assert.equal(isRevalidatable('public, no-cache="Set-Cookie", max-age=31536000'), false);
assert.equal(isRevalidatable("public, max-age=0, must-revalidate"), true);

const base = new URL(process.argv[2] ?? "https://iron-and-ink-website-staging.philbchillin.workers.dev/");
assert.equal(base.protocol, "https:");
assert.equal(base.hostname, "iron-and-ink-website-staging.philbchillin.workers.dev");
const html = await fetch(base, { cache: "no-store" });
assert.equal(html.status, 200);
assert.match(html.headers.get("x-robots-tag") ?? "", /noindex/i);
const markup = await html.text();
const chunkPaths = [...new Set(markup.match(/\/_next\/static\/(?:[^"'< >\\]+)\.js/g) ?? [])];
assert.ok(chunkPaths.length > 0, "Expected at least one JavaScript chunk");
for (const path of chunkPaths) {
  const asset = await fetch(new URL(path, base), { cache: "no-store" });
  assert.equal(asset.status, 200, path);
  assert.match(asset.headers.get("content-type") ?? "", /(?:java|ecma)script/i, path);
  await asset.arrayBuffer();
}
const missing = await fetch(new URL("/_next/static/chunks/staging-smoke-missing.js", base), { cache: "no-store" });
assert.equal(missing.status, 404);
const policy = missing.headers.get("cache-control") ?? "";
assert.doesNotMatch(policy, /immutable/i);
assert.ok(isRevalidatable(policy), policy);
console.log(JSON.stringify({ chunks: chunkPaths.length, missingStatus: missing.status, missingCacheControl: policy }));
