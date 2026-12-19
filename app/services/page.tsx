import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SERVICES, serviceHref } from "@/lib/services";
import { JsonLd } from "@/components/JsonLd";
import { serviceDirectoryStructuredData } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Website and Automation Services for Contractors",
  description: "Explore lead capture, missed-call text-back, review request systems, local SEO and website design from Iron & Ink Systems in Manchester, NH.",
  alternates: { canonical: "https://ironandinksystems.com/services/" },
};

export default function ServicesPage() {
  return (
    <div>
      <JsonLd data={serviceDirectoryStructuredData()} />
      <section className="bg-[var(--ink)] py-16 text-white sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h1 className="font-display text-5xl font-extrabold uppercase sm:text-6xl">Website &amp; automation services for local trades</h1>
          <p className="mt-4 max-w-3xl text-lg leading-relaxed text-slate-200">Practical systems for contractors and local service businesses in Manchester, New Hampshire and beyond. Start with the problem you need to solve, not a bundle of tools.</p>
          <Link href="/lead-leak-audit/" className="mt-6 inline-flex rounded-lg bg-[var(--blue2)] px-5 py-3 text-sm font-semibold text-white hover:bg-[var(--blue-hover)]">Find where leads are slipping through</Link>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16" aria-label="Available services">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICES.map((service) => (
            <article key={service.slug} className="flex flex-col rounded-2xl border border-[var(--line)] bg-white p-6">
              <h2 className="font-display text-3xl font-bold uppercase">{service.name}</h2>
              <p className="mt-3 flex-1 leading-relaxed text-[var(--muted)]">{service.intro}</p>
              <Link href={serviceHref(service.slug)} className="mt-6 inline-flex items-center gap-2 font-semibold text-[var(--blue2)] hover:underline">Explore {service.name.toLowerCase()} <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
