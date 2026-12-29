/// <reference types="vite/client" />

import { SERVICES } from "@/lib/services";

export interface BlogArticle {
  slug: string;
  title: string;
  description: string;
  status: "preview" | "published";
  publishedOn?: string;
  service: string;
  image?: string;
  imageAlt?: string;
  body: string;
}

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function parseArticle(slug: string, source: string): BlogArticle {
  const fail = (reason: string): never => { throw new Error(`Blog article ${slug}: ${reason}`); };
  if (!slugPattern.test(slug)) fail("invalid URL slug");
  const match = source.replace(/\r\n/g, "\n").match(/^---\n([\s\S]+?)\n---\n([\s\S]+)$/);
  if (!match) return fail("requires JSON front matter between --- delimiters and a Markdown body");
  let value: unknown;
  try { value = JSON.parse(match[1]); } catch { return fail("invalid JSON front matter"); }
  if (!value || typeof value !== "object" || Array.isArray(value)) return fail("front matter must be an object");
  const fields = value as Record<string, unknown>;
  const title = fields.title;
  const description = fields.description;
  const status = fields.status;
  const publishedOn = fields.publishedOn;
  const service = fields.service;
  const image = fields.image;
  const imageAlt = fields.imageAlt;
  if (typeof title !== "string" || !title.trim() || typeof description !== "string" || !description.trim()) {
    return fail("title and description must be nonempty strings");
  }
  if (status !== "preview" && status !== "published") return fail("status must be preview or published");
  if (typeof service !== "string" || !SERVICES.some(item => item.slug === service)) return fail("unknown related service");
  if (publishedOn !== undefined) {
    if (typeof publishedOn !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(publishedOn) ||
        !Number.isFinite(Date.parse(publishedOn)) ||
        new Date(publishedOn).toISOString().slice(0, 10) !== publishedOn) return fail("invalid publishedOn date (YYYY-MM-DD)");
  }
  if (status === "published" && !publishedOn) return fail("published articles require publishedOn");
  if (image !== undefined && (typeof image !== "string" || !/^\/images\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|avif)$/.test(image))) {
    return fail("image must use a local /images/ asset");
  }
  if (image !== undefined && (typeof imageAlt !== "string" || !imageAlt.trim())) return fail("image requires descriptive imageAlt");
  if (imageAlt !== undefined && typeof imageAlt !== "string") return fail("imageAlt must be a string");
  const body = match[2].trim();
  if (!body) return fail("Markdown body must not be empty");
  return { slug, title, description, status, publishedOn, service, image, imageAlt, body };
}

// Vite bundles the Markdown text at build time. No runtime filesystem, CMS or database.
const sources = import.meta.glob<string>("../content/blog/*.md", { query: "?raw", import: "default", eager: true });
export const BLOG_ARTICLES = Object.entries(sources)
  .map(([path, source]) => parseArticle(path.split("/").pop()!.replace(/\.md$/, ""), source))
  .sort((a, b) => (b.publishedOn ?? "").localeCompare(a.publishedOn ?? "") || a.slug.localeCompare(b.slug));

export function articleHref(slug: string) {
  return `/blog/${slug}/`;
}

export function publicArticles() {
  return BLOG_ARTICLES.filter(article => article.status === "published");
}

export function visibleArticles(production: boolean) {
  return production ? publicArticles() : BLOG_ARTICLES;
}

export function findArticle(slug: string, production: boolean) {
  return visibleArticles(production).find(article => article.slug === slug);
}

export function formatArticleDate(date: string) {
  return new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" }).format(new Date(date));
}
