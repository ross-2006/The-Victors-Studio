"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu, X, CalendarCheck } from "lucide-react";

export function BrandMark({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const dims =
    size === "sm"
      ? "h-8 w-8"
      : size === "lg"
      ? "h-11 w-11"
      : "h-9 w-9";
  return (
    <span
      className={`inline-flex ${dims} items-center justify-center rounded-full bg-ink overflow-hidden shrink-0 ring-1 ring-ink/15`}
    >
      <img
        src="/images/logo.png"
        alt="The Victors Studio Logo"
        className="h-full w-full object-cover"
      />
    </span>
  );
}

export function Navbar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-ink/10 bg-canvas/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 group">
          <BrandMark />
          <div className="leading-tight">
            <span className="block font-display text-sm sm:text-base font-bold tracking-tight text-ink">
              The Victors Studio
            </span>
            <span className="block text-[11px] font-medium text-ink/55 tracking-wide uppercase">
              Iligan City
            </span>
          </div>
        </Link>

        {/* Desktop Nav — Strictly Public / Client-Focused */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-ink/75">
          <Link href="/#gallery" className="hover:text-ink transition-colors">
            Space
          </Link>
          <Link href="/#rates" className="hover:text-ink transition-colors">
            Rates
          </Link>
          <Link href="/#calendar" className="hover:text-ink transition-colors">
            Calendar
          </Link>
          <Link
            href="/track"
            className="inline-flex items-center gap-1.5 hover:text-ink transition-colors"
          >
            <CalendarCheck className="h-3.5 w-3.5 text-bronze" />
            My Bookings
          </Link>
          <Link
            href="/#book"
            className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-ink/85 transition-colors"
          >
            Book Now
          </Link>
        </nav>

        {/* Mobile menu button */}
        <div className="flex items-center gap-2 md:hidden">
          <Link
            href="/#book"
            className="rounded-lg bg-ink px-3.5 py-2 text-xs font-semibold text-white"
          >
            Book Now
          </Link>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-ink/15 bg-white text-ink"
            aria-label="Toggle navigation"
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown */}
      {open && (
        <div className="border-t border-ink/10 bg-white px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3 text-sm font-medium text-ink">
            <Link href="/#gallery" onClick={() => setOpen(false)} className="py-1">
              Studio Space
            </Link>
            <Link href="/#rates" onClick={() => setOpen(false)} className="py-1">
              Rates &amp; Programs
            </Link>
            <Link href="/#calendar" onClick={() => setOpen(false)} className="py-1">
              Availability Calendar
            </Link>
            <Link href="/#policy" onClick={() => setOpen(false)} className="py-1">
              Booking Policy &amp; Location
            </Link>
            <Link
              href="/track"
              onClick={() => setOpen(false)}
              className="inline-flex items-center gap-2 py-1 text-bronze-hover font-semibold border-t border-beige pt-3"
            >
              <CalendarCheck className="h-4 w-4" />
              My Bookings
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
