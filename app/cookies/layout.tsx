import type { Metadata } from "next";
import { canonicalUrl } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Cookie & Consent Policy",
  description:
    "Learn how Iron & Ink Systems LLC uses essential cookies, Cloudflare Turnstile security checks, and optional GA4 analytics consent settings.",
  alternates: { canonical: canonicalUrl("/cookies/") },
};

export default function CookiesLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
