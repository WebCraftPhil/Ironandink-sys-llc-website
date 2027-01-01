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

// A pattern that matches every path: "/" or only "*" wildcards ("/*", "*"), optionally end-anchored
// with "$" ("/*$"). "/$" matches only the home page.
function matchesEveryPath(value: string): boolean {
  const anchored = value.endsWith("$");
  const pattern = anchored ? value.slice(0, -1) : value;
  return anchored ? /^\/?\*+$/.test(pattern) : /^(?:\/|\/?\*+)$/.test(pattern);
}

// RFC 9309: the longest matching rule wins and allow wins a tie, so a whole-site disallow only
// blocks the site when no whole-site allow in the group is at least as long.
function blocksWholeSite(group: RobotsGroup): boolean {
  const longest = (field: RobotsRule["field"]) =>
    Math.max(-1, ...group.rules.filter(rule => rule.field === field && matchesEveryPath(rule.value)).map(rule => rule.value.length));
  const disallow = longest("disallow");
  return disallow >= 0 && longest("allow") < disallow;
}

// Drop XML comments so sample tags inside them aren't read as pages. An unclosed comment drops the
// rest, which then fails the count and URL checks. (Test helper only, not a sanitizer.)
function withoutComments(xml: string): string {
  let out = "";
  let i = 0;
  while (i < xml.length) {
    const start = xml.indexOf("<!--", i);
    if (start === -1) return out + xml.slice(i);
    out += xml.slice(i, start);
    const end = xml.indexOf("-->", start + 4);
    if (end === -1) return out;
    i = end + 3;
  }
  return out;
}

// Every <loc> element outside XML comments. Allows any namespace prefix (Unicode included) as long as
// the closing tag uses the same one, and whitespace inside the tags.
function sitemapLocations(xml: string): string[] {
  return [...withoutComments(xml).matchAll(/<((?:[^\s<>\/:!?]+:)?)loc(?:\s[^>]*)?>([\s\S]*?)<\/\1loc\s*>/g)].map(match => match[2].trim());
}

// Every opening or self-closing <loc> tag outside XML comments, well-formed or not.
function countLocationTags(xml: string): number {
  return withoutComments(xml).match(/<(?:[^\s<>\/:!?]+:)?loc[\s\/>]/g)?.length ?? 0;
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
    expect(parseRobots("User-agent: *\nDisallow: /\nAllow: /\n").filter(blocksWholeSite)).toEqual([]);
    expect(parseRobots("User-agent: *\nDisallow: /*\nAllow: /\n").filter(blocksWholeSite)).toHaveLength(1);
    const xml = '<urlset><url><loc>https://a.test/</loc></url><url><loc >https://a.test/</loc></url><url><s:loc>https://a.test/x/</s:loc></url></urlset>';
    expect(sitemapLocations(xml)).toEqual(["https://a.test/", "https://a.test/", "https://a.test/x/"]);
    expect(countLocationTags(xml)).toBe(3);
    expect(countLocationTags(`${xml}<loc/><s:loc />`)).toBe(5);
    const commented = `<!-- e.g. <loc>https://a.test/old/</loc> -->${xml}<é:loc>https://a.test/y/</é:loc>`;
    expect(sitemapLocations(commented)).toEqual(["https://a.test/", "https://a.test/", "https://a.test/x/", "https://a.test/y/"]);
    expect(countLocationTags(commented)).toBe(4);
    const mismatched = "<urlset><a:loc>https://a.test/</b:loc></urlset>";
    expect(sitemapLocations(mismatched)).toEqual([]);
    expect(countLocationTags(mismatched)).toBe(1);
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
