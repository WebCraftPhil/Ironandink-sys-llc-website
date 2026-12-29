"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu, Phone, X } from "lucide-react";
import { BRAND } from "@/lib/constants";

const NAV_LINKS = [
  { href: "/#how-it-works", label: "How It Works" },
  { href: "/services/", label: "Services" },
  { href: "/pricing/", label: "Pricing" },
  { href: "/lead-leak-audit/", label: "Lead Leak Audit" },
  { href: "/demo/", label: "Book Demo" },
];

export function SiteHeader({ showBlog }: { showBlog: boolean }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const links = showBlog ? [...NAV_LINKS.slice(0, 2), { href: "/blog/", label: "Blog" }, ...NAV_LINKS.slice(2)] : NAV_LINKS;

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--line)] bg-[var(--white)]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-[var(--ink)] no-underline"
          aria-label="Iron & Ink Systems LLC Home"
        >
          <img
            src="/images/iron-ink-monogram.webp"
            alt="Iron & Ink Systems LLC monogram"
            width={36}
            height={36}
            className="h-9 w-9 rounded-lg bg-[var(--ink)] object-contain p-0.5"
          />
          <span className="flex flex-col leading-none">
            <span className="font-display text-xl font-bold uppercase tracking-wide text-[var(--ink)]">
              Iron &amp; Ink
            </span>
            <span className="text-[11px] font-medium tracking-wider text-[var(--muted)] uppercase">
              Systems LLC
            </span>
          </span>
        </Link>

        <nav className="hidden items-center gap-6 xl:flex" aria-label="Main navigation">
          {links.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-[var(--ink)] transition hover:text-[var(--blue2)]"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-3 xl:flex">
          <a
            href={BRAND.phoneHref}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--navy)] tabular-nums transition hover:text-[var(--blue2)]"
          >
            <Phone className="h-4 w-4 text-[var(--blue)]" aria-hidden="true" />
            {BRAND.phoneDisplay}
          </a>
          <Link
            href="/demo/"
            className="rounded-lg bg-[var(--blue2)] px-4 py-2 text-sm font-semibold text-[var(--white)] shadow-sm transition hover:bg-[var(--blue-hover)]"
          >
            Book 20-Min Demo
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          className="inline-flex items-center justify-center rounded-lg border border-[var(--line)] p-2 text-[var(--ink)] xl:hidden"
          aria-expanded={menuOpen}
          aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
        >
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {menuOpen ? (
        <div className="border-t border-[var(--line)] bg-[var(--white)] px-4 py-4 xl:hidden">
          <nav className="flex flex-col gap-3" aria-label="Mobile navigation">
            {links.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className="rounded-md px-2 py-1.5 text-base font-medium text-[var(--ink)] hover:bg-[var(--paper)]"
              >
                {item.label}
              </Link>
            ))}
            <div className="mt-2 flex flex-col gap-2 border-t border-[var(--line)] pt-3">
              <a
                href={BRAND.phoneHref}
                className="inline-flex items-center gap-2 px-2 py-1.5 text-base font-semibold text-[var(--navy)] tabular-nums"
              >
                <Phone className="h-4 w-4 text-[var(--blue)]" aria-hidden="true" />
                {BRAND.phoneDisplay}
              </a>
              <Link
                href="/demo/"
                onClick={() => setMenuOpen(false)}
                className="rounded-lg bg-[var(--blue2)] px-4 py-2.5 text-center text-sm font-semibold text-[var(--white)]"
              >
                Book 20-Min Demo
              </Link>
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
