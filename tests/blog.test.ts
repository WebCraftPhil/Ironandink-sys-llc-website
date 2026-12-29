import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BlogMarkdown } from "@/components/BlogMarkdown";
import { BLOG_ARTICLES, articleHref, findArticle, formatArticleDate, parseArticle, publicArticles, visibleArticles } from "@/lib/blog";
import { articleMetadata, articleStructuredData, PUBLIC_PATHS, sitemapXml } from "@/lib/seo";

const source = (fields: Record<string, unknown> = {}, body = "## Useful advice\n\nRead this.") =>
  `---\n${JSON.stringify({ title: "A real title", description: "A real description", status: "published", publishedOn: "2026-12-28", service: "lead-capture", ...fields })}\n---\n${body}\n`;

describe("Markdown blog", () => {
  it("parses valid metadata and wraps canonical slugs", () => {
    const article = parseArticle("lead-guide", source());
    expect(article.body).toBe("## Useful advice\n\nRead this.");
    expect(articleHref(article.slug)).toBe("/blog/lead-guide/");
    expect(formatArticleDate(article.publishedOn!)).toBe("December 28, 2026");
  });
  it.each([
    [{ status: "draft" }, "status"],
    [{ title: "" }, "nonempty"],
    [{ description: " " }, "nonempty"],
    [{ service: "unknown" }, "unknown related service"],
    [{ publishedOn: undefined }, "require publishedOn"],
    [{ publishedOn: "2026-02-30" }, "invalid publishedOn"],
    [{ image: "https://example.com/x.png" }, "local /images/"],
    [{ image: "/images/hello.png" }, "imageAlt"],
  ])("rejects invalid metadata %j", (fields, message) => {
    expect(() => parseArticle("lead-guide", source(fields))).toThrow(message);
  });
  it("rejects malformed front matter, empty body and unsafe slugs", () => {
    expect(() => parseArticle("lead-guide", "invalid")).toThrow("front matter");
    expect(() => parseArticle("lead-guide", "---\n{invalid}\n---\ntext")).toThrow("invalid JSON");
    expect(() => parseArticle("lead-guide", source({}, " "))).toThrow("empty");
    expect(() => parseArticle("../secret", source())).toThrow("invalid URL slug");
  });
  it("only exposes preview articles outside production and excludes them from the sitemap", () => {
    const preview = BLOG_ARTICLES.find(article => article.status === "preview")!;
    expect(preview).toBeDefined();
    expect(findArticle(preview.slug, false)).toEqual(preview);
    expect(findArticle(preview.slug, true)).toBeUndefined();
    expect(visibleArticles(true)).toEqual(publicArticles());
    expect(findArticle("unknown-article", false)).toBeUndefined();
    expect(sitemapXml()).not.toContain(articleHref(preview.slug));
    expect(PUBLIC_PATHS.includes("/blog/")).toBe(publicArticles().length > 0);
    for (const article of publicArticles()) expect(PUBLIC_PATHS).toContain(articleHref(article.slug));
  });
  it("provides canonical SEO, staged noindex, social metadata and truthful structured data", () => {
    const article = parseArticle("lead-guide", source());
    const url = "https://ironandinksystems.com/blog/lead-guide/";
    expect(articleMetadata(article, true).alternates?.canonical).toBe(url);
    expect(articleMetadata(article, true).robots).toEqual({ index: true, follow: true });
    expect(articleMetadata(article, false).robots).toEqual({ index: false, follow: true });
    expect(articleMetadata({ ...article, status: "preview" }, true).robots).toEqual({ index: false, follow: true });
    expect(articleMetadata(article, true).openGraph).toMatchObject({ type: "article", url, publishedTime: "2026-12-28" });
    const graph = articleStructuredData(article)["@graph"];
    expect(graph[0]).toMatchObject({ "@type": "BlogPosting", url, datePublished: "2026-12-28", headline: article.title });
    expect(graph[1].itemListElement?.[2]).toMatchObject({ item: url });
  });
  it("renders semantic Markdown without executable HTML, unsafe URLs, body images or extra H1", () => {
    const html = renderToStaticMarkup(createElement(BlogMarkdown, { body:
      "# Extra heading\n\n**Strong** and [safe](/services/)\n\n[bad](javascript:alert%281%29)\n\n<img src=x onerror=alert(1)>\n\n![remote](https://example.com/track.gif)\n\n<script>alert(1)</script>"
    }));
    expect(html).toContain("<h2>Extra heading</h2>");
    expect(html).toContain("<strong>Strong</strong>");
    expect(html).toContain('href="/services/"');
    expect(html).not.toMatch(/<h1|<script|<img|onerror|javascript:|track\.gif/);
  });
});
