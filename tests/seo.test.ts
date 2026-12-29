import { describe, expect, it } from "vitest";
import { canonicalUrl, homeStructuredData, indexingMetadata, PUBLIC_PATHS, robotsText, serializeJsonLd, serviceDirectoryStructuredData, serviceStructuredData, sitemapXml } from "@/lib/seo";
import { publicArticles } from "@/lib/blog";
import { SERVICES } from "@/lib/services";

describe("SEO configuration", () => {
  it("indexes only production and lets crawlers read noindex on staging", () => {
    expect(indexingMetadata(true)).toEqual({ index: true, follow: true });
    expect(indexingMetadata(false)).toEqual({ index: false, follow: true });
    expect(robotsText(true)).toContain("Sitemap: https://ironandinksystems.com/sitemap.xml");
    expect(robotsText(false)).not.toContain("Sitemap:");
    expect(robotsText(false)).toContain("Allow: /");
    expect(robotsText(false)).not.toContain("Disallow: /\n");
  });
  it("lists unique canonical public pages without API routes or staging hosts", () => {
    expect(new Set(PUBLIC_PATHS).size).toBe(PUBLIC_PATHS.length);
    const published = publicArticles();
    expect(PUBLIC_PATHS).toHaveLength(14 + (published.length ? published.length + 1 : 0));
    const xml = sitemapXml();
    expect(xml).not.toContain("workers.dev");
    expect(xml).not.toContain("/api/");
    for (const path of PUBLIC_PATHS) expect(xml).toContain(`<loc>${canonicalUrl(path)}</loc>`);
  });
  it("uses verified organization details and no private address, reviews, or rating claims", () => {
    const graph = homeStructuredData()["@graph"];
    expect(graph.map(item => item["@type"])).toEqual(["Organization", "WebSite"]);
    const json = serializeJsonLd(homeStructuredData());
    expect(json).not.toMatch(/streetAddress|aggregateRating|reviewCount|priceRange/);
  });
  it("links each service and visible breadcrumb to the canonical URL", () => {
    for (const service of SERVICES) {
      const graph = serviceStructuredData(service)["@graph"];
      expect(graph[0]["@type"]).toBe("Service");
      expect(graph[1]["@type"]).toBe("BreadcrumbList");
      const url = canonicalUrl(`/services/${service.slug}/`);
      expect(graph[0].url).toBe(url);
      expect(graph[1].itemListElement?.[2]?.item).toBe(url);
    }
    expect(serviceDirectoryStructuredData().itemListElement).toHaveLength(5);
  });
  it("escapes a potential closing script sequence", () => {
    const serialized = serializeJsonLd({ text: "</script>" });
    expect(serialized).not.toContain("<");
    expect(JSON.parse(serialized).text).toBe("</script>");
  });
});
