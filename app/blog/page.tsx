import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { articleHref, formatArticleDate, publicArticles, visibleArticles } from "@/lib/blog";
import { canonicalUrl, IS_INDEXABLE, indexingMetadata } from "@/lib/seo";
import { getService } from "@/lib/services";

const title = "Practical guides for contractors";
const description = "Straightforward advice about missed calls, lead capture, Google reviews, local SEO and better websites for local service businesses.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: canonicalUrl("/blog/") },
  robots: indexingMetadata(IS_INDEXABLE && publicArticles().length > 0),
  openGraph: { title, description, url: canonicalUrl("/blog/"), type: "website", images: [{ url: canonicalUrl("/images/iron-ink-logo.webp"), alt: "Iron & Ink Systems LLC" }] },
  twitter: { card: "summary_large_image", title, description, images: [canonicalUrl("/images/iron-ink-logo.webp")] },
};

export default function BlogPage() {
  const articles = visibleArticles(IS_INDEXABLE);
  return (
    <div>
      <section className="bg-[var(--ink)] py-14 text-white sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h1 className="font-display text-5xl font-extrabold uppercase sm:text-6xl">{title}</h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-slate-200">{description}</p>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16" aria-label="Articles">
        {articles.length ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {articles.map(article => (
              <article key={article.slug} className="flex flex-col overflow-hidden rounded-2xl border border-[var(--line)] bg-white">
                {article.image && <img src={article.image} alt={article.imageAlt} width={640} height={360} className="aspect-video w-full object-cover" loading="lazy" />}
                <div className="flex flex-1 flex-col p-6">
                  <p className="text-sm font-medium text-[var(--muted)]">
                    {getService(article.service).name}
                    {article.status === "preview" ? " · Staging preview" : article.publishedOn ? ` · ${formatArticleDate(article.publishedOn)}` : ""}
                  </p>
                  <h2 className="mt-3 font-display text-3xl font-bold leading-tight">
                    <Link href={articleHref(article.slug)} className="hover:text-[var(--blue2)]">{article.title}</Link>
                  </h2>
                  <p className="mt-3 flex-1 leading-relaxed text-[var(--muted)]">{article.description}</p>
                  <Link href={articleHref(article.slug)} className="mt-6 inline-flex items-center gap-2 font-semibold text-[var(--blue2)] hover:underline" aria-label={`Read ${article.title}`}>
                    Read guide <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="text-[var(--muted)]">New guides are coming soon. In the meantime, explore our <Link href="/services/" className="font-semibold text-[var(--blue2)] underline">services</Link>.</p>
        )}
      </section>
    </div>
  );
}
