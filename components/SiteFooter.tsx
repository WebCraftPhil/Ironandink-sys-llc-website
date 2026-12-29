"use client";

import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import { BRAND } from "@/lib/constants";

export function SiteFooter({ showBlog }: { showBlog: boolean }) {
  return (
    <footer className="border-t border-slate-800 bg-[var(--ink)] text-slate-300">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-4">
        <div className="space-y-3 md:col-span-2">
          <Link href="/" className="inline-block" aria-label={BRAND.name}>
            <img
              src="/images/iron-ink-logo.webp"
              alt={BRAND.name}
              width={220}
              height={56}
              className="h-12 w-auto object-contain"
            />
          </Link>
          <p className="max-w-md text-sm leading-relaxed text-slate-300">
            Practical missed-call text-back, lead capture, and automated follow-up systems built
            for New Hampshire and New England service businesses.
          </p>
          <ul className="space-y-2 pt-2 text-sm">
            <li className="flex items-center gap-2">
              <MapPin className="h-4 w-4 shrink-0 text-[var(--blue)]" aria-hidden="true" />
              <span>{BRAND.cityState}</span>
            </li>
            <li className="flex items-center gap-2">
              <Phone className="h-4 w-4 shrink-0 text-[var(--blue)]" aria-hidden="true" />
              <a href={BRAND.phoneHref} className="tabular-nums hover:text-[var(--white)]">
                {BRAND.phoneDisplay}
              </a>
            </li>
            <li className="flex items-center gap-2">
              <Mail className="h-4 w-4 shrink-0 text-[var(--blue)]" aria-hidden="true" />
              <a href={BRAND.emailHref} className="hover:text-[var(--white)]">
                {BRAND.email}
              </a>
            </li>
          </ul>
        </div>

        <div className="space-y-3">
          <p className="font-display text-sm font-bold uppercase tracking-wider text-[var(--white)]">
            Solutions
          </p>
          <ul className="space-y-2 text-sm">
            <li>
              <Link href="/services/missed-call-text-back/" className="hover:text-[var(--white)]">
                Missed-Call Text-Back
              </Link>
            </li>
            <li>
              <Link href="/services/" className="hover:text-[var(--white)]">
                All services
              </Link>
            </li>
            {showBlog && <li><Link href="/blog/" className="hover:text-[var(--white)]">Blog &amp; practical guides</Link></li>}
            <li>
              <Link href="/pricing/" className="hover:text-[var(--white)]">
                Pricing &amp; Plans
              </Link>
            </li>
            <li>
              <Link href="/lead-leak-audit/" className="hover:text-[var(--white)]">
                Lead Leak Audit
              </Link>
            </li>
            <li>
              <Link href="/demo/" className="hover:text-[var(--white)]">
                Book a 20-Min Demo
              </Link>
            </li>
          </ul>
        </div>

        <div className="space-y-3">
          <p className="font-display text-sm font-bold uppercase tracking-wider text-[var(--white)]">
            Legal &amp; Privacy
          </p>
          <ul className="space-y-2 text-sm">
            <li>
              <Link href="/privacy/" className="hover:text-[var(--white)]">
                Privacy Policy
              </Link>
            </li>
            <li>
              <Link href="/terms/" className="hover:text-[var(--white)]">
                Terms of Service
              </Link>
            </li>
            <li>
              <Link href="/cookies/" className="hover:text-[var(--white)]">
                Cookie Policy
              </Link>
            </li>
            <li>
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event("ironink:open-cookie-settings"))}
                className="text-left text-sm text-slate-300 underline decoration-slate-600 underline-offset-4 hover:text-[var(--white)]"
              >
                Cookie Settings
              </button>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-800/80 bg-[#0b1117]">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>&copy; {new Date().getFullYear()} {BRAND.name}. All rights reserved.</p>
          <p>Built in Manchester, NH</p>
        </div>
      </div>
    </footer>
  );
}
