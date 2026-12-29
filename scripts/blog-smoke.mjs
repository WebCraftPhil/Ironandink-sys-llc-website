import assert from "node:assert/strict";

const [base = "http://127.0.0.1:4173", mode = "staging", publishedSlug] = process.argv.slice(2);
assert(["staging", "production"].includes(mode), "mode must be staging or production");
const preview = "/blog/sample-missed-call-text-back/";
const paths = ["/", "/services/", "/services/missed-call-text-back/", "/services/lead-capture/", "/services/review-generation/", "/services/local-seo/", "/services/website-design/", "/demo/", "/pricing/", "/lead-leak-audit/", "/review-calculator/", "/privacy/", "/terms/", "/cookies/"];
async function get(path, status = 200) {
  const response = await fetch(new URL(path, base), { redirect: "manual" });
  assert.equal(response.status, status, path);
  return await response.text();
}
function checkPage(html, path, indexable) {
  const head = html.split("</head>")[0];
  assert(head.includes(`href="https://ironandinksystems.com${path}"`), `canonical: ${path}`);
  assert.match(head, indexable ? /name="robots" content="index, follow"/ : /name="robots" content="noindex, follow"/, `robots: ${path}`);
  assert.equal((html.match(/<h1(?:\s|>)/g) ?? []).length, 1, `H1: ${path}`);
  assert.match(head, /<title>[^<]+<\/title>/);
}
const production = mode === "production";
for (const path of paths) checkPage(await get(path), path, production);
const index = await get("/blog/");
checkPage(index, "/blog/", production && !!publishedSlug);
const sitemap = await get("/sitemap.xml");
const robots = await get("/robots.txt");
assert(!sitemap.includes(preview), "preview must never appear in sitemap");
assert.equal(robots.includes("Sitemap: https://ironandinksystems.com/sitemap.xml"), production);
if (production) {
  await get(preview, 404);
  assert(!index.includes(preview));
} else {
  assert(index.includes(preview));
  const article = await get(preview);
  checkPage(article, preview, false);
  assert(article.includes("Staging preview"));
  assert(article.includes('href="/lead-leak-audit/"') && article.includes('href="/demo/"'));
  const service = await get("/services/missed-call-text-back/");
  assert(service.includes(preview));
  await get("/images/missed-call-text-back.jpg");
}
if (publishedSlug) {
  const path = `/blog/${publishedSlug}/`;
  const html = await get(path);
  checkPage(html, path, production);
  assert(index.includes(path));
  assert(sitemap.includes(`<loc>https://ironandinksystems.com${path}</loc>`));
  assert(sitemap.includes("<loc>https://ironandinksystems.com/blog/</loc>"));
  assert.match(html, /"@type":"BlogPosting"/);
} else {
  assert(!sitemap.includes("<loc>https://ironandinksystems.com/blog/</loc>"));
}
await get("/blog/nonexistent-article/", 404);
console.log(`PASS: ${mode} HTTP smoke — 14 existing routes, blog listing, article visibility, 404, metadata, sitemap/robots and applicable CTAs.`);
