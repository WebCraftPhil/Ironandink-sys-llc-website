import { BRAND } from "@/lib/constants";
import { SERVICES, serviceHref, type ServiceContent } from "@/lib/services";

declare const __IRONINK_INDEXABLE__: boolean;

// Set by vite.config.ts from the same environment that selects the Worker.
export const IS_INDEXABLE = typeof __IRONINK_INDEXABLE__ !== "undefined" && __IRONINK_INDEXABLE__;
export const SITE_URL = "https://ironandinksystems.com";

export function canonicalUrl(path: string): string {
  return SITE_URL + path;
}

export function indexingMetadata(indexable: boolean) {
  return { index: indexable, follow: true };
}

export const PUBLIC_PATHS = [
  "/", "/services/", ...SERVICES.map(({ slug }) => serviceHref(slug)),
  "/pricing/", "/demo/", "/lead-leak-audit/", "/review-calculator/", "/privacy/", "/terms/", "/cookies/",
];

export function robotsText(indexable: boolean): string {
  // Let the crawler see noindex on non-production pages instead of blocking them.
  return [
    "User-agent: *",
    "Allow: /",
    "Disallow: /api/",
    ...(indexable ? [`Sitemap: ${canonicalUrl("/sitemap.xml")}`] : []),
    "",
  ].join("\n");
}

export function sitemapXml(): string {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...PUBLIC_PATHS.map(path => `  <url><loc>${canonicalUrl(path)}</loc></url>`),
    "</urlset>",
  ].join("\n");
}

const organizationId = canonicalUrl("/#organization");
const websiteId = canonicalUrl("/#website");
const areaServed = [
  { "@type": "City", name: "Manchester", containedInPlace: { "@type": "State", name: "New Hampshire" } },
  { "@type": "AdministrativeArea", name: "New England" },
];

export function homeStructuredData() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": organizationId,
        name: BRAND.name,
        url: canonicalUrl("/"),
        logo: canonicalUrl("/images/iron-ink-logo.webp"),
        description: "Lead capture, follow-up automation, and website services for local contractors and service businesses.",
        telephone: BRAND.phoneHref.replace("tel:", ""),
        email: BRAND.email,
        areaServed,
      },
      {
        "@type": "WebSite",
        "@id": websiteId,
        name: BRAND.name,
        url: canonicalUrl("/"),
        publisher: { "@id": organizationId },
        inLanguage: "en-US",
      },
    ],
  };
}

export function serviceStructuredData(service: ServiceContent) {
  const url = canonicalUrl(serviceHref(service.slug));
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Service",
        "@id": url + "#service",
        name: service.name,
        serviceType: service.title,
        description: service.description,
        url,
        provider: { "@id": organizationId, "@type": "Organization", name: BRAND.name, url: canonicalUrl("/") },
        areaServed,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: canonicalUrl("/") },
          { "@type": "ListItem", position: 2, name: "Services", item: canonicalUrl("/services/") },
          { "@type": "ListItem", position: 3, name: service.name, item: url },
        ],
      },
    ],
  };
}

export function serviceDirectoryStructuredData() {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Iron & Ink Systems services",
    itemListElement: SERVICES.map((service, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: service.name,
      url: canonicalUrl(serviceHref(service.slug)),
    })),
  };
}

// Escape HTML-sensitive characters; no user-generated values are inserted here.
export function serializeJsonLd(data: object): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
