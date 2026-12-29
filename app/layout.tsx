import type { Metadata } from "next";
import "./globals.css";
import { CookieConsent } from "@/components/CookieConsent";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { visibleArticles } from "@/lib/blog";
import { BRAND } from "@/lib/constants";
import { SITE_URL, indexingMetadata, IS_INDEXABLE } from "@/lib/seo";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  robots: indexingMetadata(IS_INDEXABLE),
  title: {
    default: `${BRAND.name} | Missed-Call Text-Back & Lead Capture`,
    template: `%s | ${BRAND.name}`,
  },
  description:
    "Lead capture and follow-up systems for contractors in Manchester, NH and New England, with missed-call messaging subject to setup and approval.",
  icons: {
    icon: "/images/iron-ink-monogram.webp",
    shortcut: "/images/iron-ink-monogram.webp",
    apple: "/images/iron-ink-monogram.webp",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const showBlog = visibleArticles(IS_INDEXABLE).length > 0;
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,400..700;1,9..40,400..700&display=swap"
        />
      </head>
      <body className="flex min-h-screen flex-col bg-[var(--paper)] text-[var(--ink)]">
        <SiteHeader showBlog={showBlog} />
        <main className="flex-1">{children}</main>
        <SiteFooter showBlog={showBlog} />
        <CookieConsent />
      </body>
    </html>
  );
}
