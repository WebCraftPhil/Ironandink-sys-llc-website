import { describe, expect, it } from "vitest";
import { canonicalUrl, homeStructuredData, indexingMetadata, PUBLIC_PATHS, robotsText, serializeJsonLd, serviceDirectoryStructuredData, serviceStructuredData, sitemapXml } from "@/lib/seo";
import { SERVICES } from "@/lib/services";

type RobotsRule = { field: "allow" | "disallow"; value: string };
type RobotsGroup = { agents: string[]; rules: RobotsRule[] };

// Parse robots.txt into user-agent groups as crawlers read it (RFC 9309):
// inline comments are dropped and field names are case-insensitive.
function parseRobots(text: string): RobotsGroup[] {
  const groups: RobotsGroup[] = [];
  let current: RobotsGroup | undefined;
  let lastWasAgent = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    const sep = line.indexOf(":");
    if (sep === -1) continue;
    const field = line.slice(0, sep).trim().toLowerCase();
    const value = line.slice(sep + 1).trim();
    if (field === "user-agent") {
      if (!current || !lastWasAgent) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
    } else {
      if ((field === "allow" || field === "disallow") && current) current.rules.push({ field, value });
      lastWasAgent = false;
    }
  }
  return groups;
}

// "/" and any pattern of only "*" wildcards ("/*", "/*$", "*") disallow every path; "/$" blocks only the home page.
function blocksWholeSite(group: RobotsGroup): boolean {
  return group.rules.some(rule => {
    if (rule.field !== "disallow") return false;
    const anchored = rule.value.endsWith("$");
    const pattern = anchored ? rule.value.slice(0, -1) : rule.value;
    return anchored ? /^\/?\*+$/.test(pattern) : /^(?:\/|\/?\*+)$/.test(pattern);
  });
}

// Every <loc> element, allowing a namespace prefix and whitespace inside the tags.
function sitemapLocations(xml: string): string[] {
  return [...xml.matchAll(/<(?:[\w.-]+:)?loc(?:\s[^>]*)?>([\s\S]*?)<\/(?:[\w.-]+:)?loc\s*>/g)].map(match => match[1].trim());
}

function countLocationTags(xml: string): number {
  return xml.match(/<(?:[\w.-]+:)?loc[\s/>]/g)?.length ?? 0;
}

describe("SEO configuration", () => {
  it("indexes only production and lets crawlers read noindex on staging", () => {
    expect(indexingMetadata(true)).toEqual({ index: true, follow: true });
    expect(indexingMetadata(false)).toEqual({ index: false, follow: true });
    expect(robotsText(true)).toContain("Sitemap: https://ironandinksystems.com/sitemap.xml");
    expect(robotsText(false)).not.toContain("Sitemap:");
    for (const indexable of [true, false]) {
      const groups = parseRobots(robotsText(indexable));
      const everyone = groups.filter(group => group.agents.includes("*"));
      expect(everyone).toHaveLength(1);
      expect(everyone[0].rules).toContainEqual({ field: "allow", value: "/" });
      expect(groups.filter(blocksWholeSite)).toEqual([]);
    }
  });
  it("lists unique canonical public pages without API routes or staging hosts", () => {
    expect(new Set(PUBLIC_PATHS).size).toBe(PUBLIC_PATHS.length);
    expect(PUBLIC_PATHS).toHaveLength(14);
    const xml = sitemapXml();
    expect(xml).not.toContain("workers.dev");
    expect(xml).not.toContain("/api/");
    const locs = sitemapLocations(xml);
    expect(countLocationTags(xml)).toBe(locs.length);
    expect(new Set(locs).size).toBe(locs.length);
    expect(locs).toEqual(PUBLIC_PATHS.map(canonicalUrl));
  });
  it("catches robots and sitemap output that would hide pages from search", () => {
    const blocked = parseRobots("User-agent: *\nAllow: /\n\nUser-agent: Googlebot\nDISALLOW: / # no crawl\n");
    expect(blocked.filter(blocksWholeSite).map(group => group.agents)).toEqual([["googlebot"]]);
    for (const rule of ["/*", "/*$", "*"]) {
      expect(parseRobots(`User-agent: Googlebot\nDisallow: ${rule}\n`).filter(blocksWholeSite)).toHaveLength(1);
    }
    expect(parseRobots("User-agent: *\nDisallow: /$\n").filter(blocksWholeSite)).toEqual([]);
    const xml = '<urlset><url><loc>https://a.test/</loc></url><url><loc >https://a.test/</loc></url><url><s:loc>https://a.test/x/</s:loc></url></urlset>';
    expect(sitemapLocations(xml)).toEqual(["https://a.test/", "https://a.test/", "https://a.test/x/"]);
    expect(countLocationTags(xml)).toBe(3);
    expect(countLocationTags(`${xml}<loc/><s:loc />`)).toBe(5);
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
