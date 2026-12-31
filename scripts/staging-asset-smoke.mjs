// Read-only staging gate. Never submits a lead or contacts GA4.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

export function isRevalidatable(policy) {
  const directives = (policy.match(/(?:[^,"]|"[^"]*")+/g) ?? []).map((s) => s.trim().toLowerCase());
  return !directives.includes("immutable") && directives.some((s) => /^(?:no-cache|no-store|max-age\s*=\s*(?:0|"0"))$/.test(s));
}
assert.equal(isRevalidatable('public, no-cache="Set-Cookie", max-age=31536000'), false);
assert.equal(isRevalidatable("public, max-age=0, must-revalidate"), true);

const base = new URL(process.argv[2] ?? "https://iron-and-ink-website-staging.philbchillin.workers.dev/");
assert.equal(base.protocol, "https:");
assert.equal(base.hostname, "iron-and-ink-website-staging.philbchillin.workers.dev");
const expected = process.argv[3] ? JSON.parse(readFileSync(process.argv[3], "utf8")).files : {};
const fetchSafe = (path) => fetch(new URL(path, base), { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(20000) });
const sitemap = await fetchSafe("/sitemap.xml");
assert.equal(sitemap.status,200);
const routes = [...new Set([...((await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g))].map(m=>new URL(m[1]).pathname))];
assert.ok(routes.length >= 14, "Expected full canonical sitemap");
for (let pass = 1; pass <= 3; pass++) {
  const paths = new Set(Object.keys(expected).map(p=>"/"+p));
  for (const route of routes) {
    const html = await fetchSafe(route);
    assert.equal(html.status, 200, route);
    assert.match(html.headers.get("x-robots-tag") ?? "", /noindex/i, route);
    const markup = await html.text();
    const found = markup.match(/\/_next\/static\/(?:[^"'< >\\]+)\.(?:js|css)/g) ?? [];
    assert.ok(found.some(p=>p.endsWith(".js")), `No JavaScript chunks: ${route}`);
    for(const path of found) paths.add(path);
  }
  for (const path of paths) {
    assert.ok(path.startsWith("/_next/static/") && !path.includes(".."),path);
    const asset = await fetchSafe(path);
    assert.equal(asset.status, 200, path);
    const mime = asset.headers.get("content-type") ?? "";
    if (path.endsWith(".js")) assert.match(mime, /(?:java|ecma)script/i, path);
    if (path.endsWith(".css")) assert.match(mime, /text\/css/i, path);
    const body = Buffer.from(await asset.arrayBuffer());
    assert.ok(body.length, path);
    if (expected[path.slice(1)]) assert.equal(createHash("sha256").update(body).digest("hex"),expected[path.slice(1)],path);
  }
  const missing = await fetchSafe(`/_next/static/chunks/staging-smoke-missing-${pass}.js`);
  assert.equal(missing.status, 404);
  const policy = missing.headers.get("cache-control") ?? "";
  assert.ok(isRevalidatable(policy), policy);
  console.log(JSON.stringify({pass, routes:routes.length, assets:paths.size, missingStatus:missing.status, missingCacheControl:policy, exactManifest:!!process.argv[3]}));
}
