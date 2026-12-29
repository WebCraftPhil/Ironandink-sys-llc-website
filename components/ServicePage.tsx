import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { articleHref, visibleArticles } from "@/lib/blog";
import { IS_INDEXABLE, serviceStructuredData } from "@/lib/seo";
import { ArrowRight } from "lucide-react";
import { getService, serviceHref, type ServiceContent } from "@/lib/services";

export function ServicePage({ service }: { service: ServiceContent }) {
  const relatedArticles = visibleArticles(IS_INDEXABLE).filter(article => article.service === service.slug);
  return (
    <div>
      <JsonLd data={serviceStructuredData(service)} />
      <section className="border-b border-[var(--line)] bg-[var(--ink)] py-16 text-white sm:py-20">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <nav aria-label="Breadcrumb" className="mb-6 text-sm text-slate-300">
            <Link href="/" className="hover:underline">Home</Link>{" / "}
            <Link href="/services/" className="hover:underline">Services</Link>{" / "}
            <span aria-current="page">{service.name}</span>
          </nav>
          <h1 className="font-display max-w-4xl text-4xl font-extrabold uppercase tracking-tight sm:text-6xl">{service.title}</h1>
          <p className="mt-5 max-w-3xl text-lg leading-relaxed text-slate-200">{service.intro}</p>
          <Link href="/demo/" className="mt-8 inline-flex items-center gap-2 rounded-lg bg-[var(--blue2)] px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-[var(--blue-hover)]">
            Book a 20-minute consultation <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
        <section className="max-w-3xl">
          <h2 className="font-display text-3xl font-bold uppercase sm:text-4xl">The problem we solve</h2>
          <p className="mt-4 leading-relaxed text-[var(--muted)]">{service.problem}</p>
        </section>
        <section className="mt-12">
          <h2 className="font-display text-3xl font-bold uppercase sm:text-4xl">How we approach it</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {service.steps.map(([title, detail]) => (
              <div key={title} className="rounded-xl border border-[var(--line)] bg-white p-6">
                <h3 className="font-display text-2xl font-bold uppercase">{title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-[var(--muted)]">{detail}</p>
              </div>
            ))}
          </div>
        </section>
        <section className="mt-12 rounded-2xl bg-[var(--navy)] p-6 text-white sm:p-8">
          <h2 className="font-display text-3xl font-bold uppercase">Building Iron &amp; Ink Systems in public</h2>
          <p className="mt-4 max-w-3xl leading-relaxed text-slate-200">{service.proof}</p>
        </section>
        <section className="mt-12">
          <h2 className="font-display text-3xl font-bold uppercase sm:text-4xl">Common questions</h2>
          <dl className="mt-6 divide-y divide-[var(--line)] rounded-xl border border-[var(--line)] bg-white">
            {service.faq.map(([question, answer]) => (
              <div key={question} className="p-5 sm:p-6">
                <dt className="font-semibold">{question}</dt>
                <dd className="mt-2 leading-relaxed text-[var(--muted)]">{answer}</dd>
              </div>
            ))}
          </dl>
        </section>
        {relatedArticles.length > 0 && (
          <section className="mt-12">
            <h2 className="font-display text-3xl font-bold uppercase">Practical guides</h2>
            <ul className="mt-4 space-y-3">
              {relatedArticles.map(article => (
                <li key={article.slug}><Link href={articleHref(article.slug)} className="font-semibold text-[var(--blue2)] hover:underline">{article.title}</Link>{article.status === "preview" && <span className="ml-2 text-sm text-[var(--muted)]">(staging preview)</span>}</li>
              ))}
            </ul>
          </section>
        )}
        <section className="mt-12">
          <h2 className="font-display text-3xl font-bold uppercase">Related services</h2>
          <ul className="mt-4 flex flex-wrap gap-4">
            {service.related.map((slug) => (
              <li key={slug}><Link href={serviceHref(slug)} className="font-semibold text-[var(--blue2)] hover:underline">{getService(slug).name}</Link></li>
            ))}
          </ul>
          <div className="mt-8 flex flex-wrap items-center gap-4 border-t border-[var(--line)] pt-6">
            <Link href="/demo/" className="rounded-lg bg-[var(--blue2)] px-5 py-3 text-sm font-semibold text-white hover:bg-[var(--blue-hover)]">Talk to Phil about your business</Link>
            <Link href="/lead-leak-audit/" className="font-semibold text-[var(--blue2)] hover:underline">Run the free lead leak audit</Link>
          </div>
        </section>
      </div>
    </div>
  );
}
