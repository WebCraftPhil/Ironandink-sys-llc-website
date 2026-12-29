import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BlogMarkdown } from "@/components/BlogMarkdown";
import { ArrowRight } from "lucide-react";
import { JsonLd } from "@/components/JsonLd";
import { findArticle, formatArticleDate } from "@/lib/blog";
import { articleStructuredData, articleMetadata, IS_INDEXABLE } from "@/lib/seo";
import { getService, serviceHref } from "@/lib/services";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const article = findArticle((await params).slug, IS_INDEXABLE);
  if (!article) return { title: "Article not found", robots: { index: false, follow: false } };
  return articleMetadata(article, IS_INDEXABLE);
}

export default async function ArticlePage({ params }: Props) {
  const article = findArticle((await params).slug, IS_INDEXABLE);
  if (!article) notFound();
  const service = getService(article.service);
  return (
    <article className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-16">
      {article.status === "published" && <JsonLd data={articleStructuredData(article)} />}
      <nav aria-label="Breadcrumb" className="mb-7 text-sm text-[var(--muted)]">
        <Link href="/" className="hover:underline">Home</Link>{" / "}
        <Link href="/blog/" className="hover:underline">Blog</Link>{" / "}
        <span aria-current="page">{article.title}</span>
      </nav>
      <header>
        {article.status === "preview" && <p className="mb-4 inline-block rounded-md border border-[var(--line)] bg-white px-3 py-1 text-sm font-semibold text-[var(--muted)]">Staging preview — not approved for publication</p>}
        <h1 className="font-display text-5xl font-extrabold leading-[1.02] tracking-tight sm:text-6xl">{article.title}</h1>
        <p className="mt-5 text-lg leading-relaxed text-[var(--muted)]">{article.description}</p>
        <p className="mt-5 text-sm font-medium text-[var(--muted)]">
          Iron &amp; Ink Systems LLC{article.publishedOn && <> · <time dateTime={article.publishedOn}>{formatArticleDate(article.publishedOn)}</time></>}
        </p>
      </header>
      {article.image && <img src={article.image} alt={article.imageAlt} width={960} height={540} className="mt-8 aspect-video w-full rounded-xl object-cover" />}
      <BlogMarkdown body={article.body} />
      <aside className="mt-12 rounded-2xl bg-[var(--navy)] p-6 text-white sm:p-8" aria-label="Related service">
        <h2 className="font-display text-3xl font-bold">Ready to improve your lead capture?</h2>
        <p className="mt-3 leading-relaxed text-slate-200">Explore {service.name.toLowerCase()} or check where inquiries may be slipping through your current process.</p>
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <Link href="/lead-leak-audit/" className="inline-flex items-center gap-2 rounded-lg bg-[var(--blue2)] px-5 py-3 text-sm font-semibold text-white hover:bg-[var(--blue-hover)]">Run the free Lead Leak Audit <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
          <Link href={serviceHref(service.slug)} className="font-semibold underline underline-offset-4">Explore {service.name.toLowerCase()}</Link>
          <Link href="/demo/" className="font-semibold underline underline-offset-4">Book a 20-minute consultation</Link>
        </div>
      </aside>
      <Link href="/blog/" className="mt-8 inline-block font-semibold text-[var(--blue2)] hover:underline">All articles</Link>
    </article>
  );
}
