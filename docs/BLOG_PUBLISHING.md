# Blog publishing

The blog uses Markdown files in `content/blog/`. Vite bundles these files at build time; there is no CMS, database or runtime file access. The filename is the permanent URL slug. Use lowercase letters, numbers and hyphens.

## Editorial and release workflow

1. Keep working drafts in the existing private Editorial Desk queue. Do not commit sensitive or unapproved article copy to the public repository.
2. Approve the article-specific wording, facts, sources, image rights, and links. Add the approved Markdown file to `dev` with the metadata below. Do not use client names, private lead details or invented results.
3. Run `pnpm test`, `pnpm typecheck` (after the first Cloudflare build generates types), and `CLOUDFLARE_ENV=staging pnpm build`. Review the blog index, article, related service, navigation, mobile layout, canonical, robots, structured data, links and sitemap on staging.
4. Only after release approval merge to production. Verify deployed 200 responses, index/follow metadata, canonical URLs, article schema, sitemap inclusion, and links. Inspect the URL in Search Console when access is available.

## File format

Use JSON front matter between two lines containing only `---`, then standard Markdown. The title comes from metadata; write body headings starting at H2. The author/publisher is Iron & Ink Systems LLC. Images are optional; use an approved local image from `public/images/`, with descriptive alt text. Inline HTML and inline Markdown images are disabled; external hyperlinks use the renderer's safe URL handling. No MDX/executable content.

```md
---
{
  "title": "Article title",
  "description": "Unique, accurate search description.",
  "status": "published",
  "publishedOn": "2026-12-28",
  "service": "lead-capture",
  "image": "/images/automated-lead-response.jpg",
  "imageAlt": "Describe what the image shows"
}
---

Opening paragraph.

## A useful heading

Explain the topic and link naturally to a related service or tool.
```

Set the real publication date, not the example date. Allowed service slugs: `missed-call-text-back`, `lead-capture`, `review-generation`, `local-seo`, `website-design`. Each article automatically links to its service, lead leak audit and consultation; the related service links back to the article.

The bundled sample `sample-missed-call-text-back.md` is **preview-only** demonstration content, not a private Editorial Desk draft. Preview articles appear only in non-production builds and are excluded from the sitemap. Production returns 404 for preview article URLs. The blog index stays noindex and absent from the public sitemap/navigation until at least one approved article is marked published. Staging keeps its existing noindex controls, including for approved articles.

Publication involves an approved Git change and the normal release process; no n8n auto-publishing integration is enabled by this change.

## Smoke checks

After starting a local or deployed staging preview, run:

```sh
node scripts/blog-smoke.mjs http://127.0.0.1:4173 staging
# local production-mode preview without a published article
node scripts/blog-smoke.mjs http://127.0.0.1:4173 production
# local production-mode preview with an approved published article
node scripts/blog-smoke.mjs http://127.0.0.1:4173 production your-published-slug
```

The script only performs GET requests. It checks all existing page routes, blog index, article metadata, preview exclusion, true 404s, sitemap and robots directives; it does not submit leads or call integrations.
