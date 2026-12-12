"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  MapPin,
  Clock,
  Star,
  Check,
  ShieldAlert,
  Phone,
  Mail,
  Instagram,
  ExternalLink,
  CalendarCheck,
  Wind,
  Snowflake,
} from "lucide-react";
import {
  DEFAULT_HERO_SLIDES,
  HeroSlide,
  RATE_TIERS,
  RateTier,
  STUDIO,
  STUDIO_GALLERY,
  STUDIO_PROGRAMS,
} from "@/lib/constants";
import { addDaysToDateISO, formatPeso, getManilaTodayISO } from "@/lib/time";
import { Navbar, BrandMark } from "./Navbar";
import { StudioCalendar } from "./StudioCalendar";
import { BookingEngine } from "./BookingEngine";

export function LandingPageClient() {
  const [selectedTier, setSelectedTier] = useState<RateTier>("WITH_AC");
  const [bookingDate, setBookingDate] = useState<string>(() =>
    addDaysToDateISO(getManilaTodayISO(), 1)
  );
  const [heroSlides, setHeroSlides] = useState<HeroSlide[]>(DEFAULT_HERO_SLIDES);
  const [heroIndex, setHeroIndex] = useState(0);

  useEffect(() => {
    fetch("/api/hero-slides", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.slides) && data.slides.length > 0) {
          setHeroSlides(data.slides);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % heroSlides.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [heroSlides.length]);

  function handleSelectTierFromCard(tier: RateTier) {
    setSelectedTier(tier);
    const el = document.getElementById("book");
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function handleSelectDateFromCalendar(dateISO: string) {
    setBookingDate(dateISO);
    const el = document.getElementById("book");
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const activeSlide = heroSlides[heroIndex] ?? heroSlides[0];

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      <Navbar />

      <main className="flex-1">
        {/* HERO SECTION */}
        <section className="border-b border-ink/10 bg-canvas">
          <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
              <div className="lg:col-span-6 space-y-6">
                <div className="inline-flex items-center gap-2 rounded-full bg-ink px-3.5 py-1.5 text-xs font-semibold text-white">
                  <span className="h-1.5 w-1.5 rounded-full bg-bronze-light" />
                  {STUDIO.operatingHoursLabel} · Iligan City
                </div>

                <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.25rem] font-extrabold tracking-tight text-ink leading-[1.08]">
                  A safe &amp; creative space for{" "}
                  <span className="text-bronze">Dance, Training,</span> and Movement.
                </h1>

                <p className="text-base sm:text-lg text-ink/70 leading-relaxed max-w-xl">
                  {STUDIO.about}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <a
                    href="#book"
                    className="inline-flex items-center gap-2 rounded-xl bg-ink px-6 py-3.5 text-sm font-semibold text-white hover:bg-ink/85 transition-colors"
                  >
                    Book Now
                    <ArrowRight className="h-4 w-4" />
                  </a>
                  <a
                    href="#calendar"
                    className="inline-flex items-center gap-2 rounded-xl border border-ink/20 bg-white px-5 py-3.5 text-sm font-semibold text-ink hover:bg-beige transition-colors"
                  >
                    View Calendar
                  </a>
                  <Link
                    href="/track"
                    className="inline-flex items-center gap-1.5 px-2 py-2 text-sm font-semibold text-ink/70 hover:text-ink transition-colors"
                  >
                    <CalendarCheck className="h-4 w-4 text-bronze" />
                    My Bookings
                  </Link>
                </div>

                {/* Trust Strip */}
                <div className="grid grid-cols-3 gap-4 border-t border-beige-dark pt-5 max-w-md">
                  <div>
                    <p className="font-display text-xl font-extrabold text-ink tabular-nums">
                      ₱250<span className="text-xs font-medium text-ink/55">/hr</span>
                    </p>
                    <p className="text-xs text-ink/60">Starting Rate</p>
                  </div>
                  <div>
                    <p className="font-display text-xl font-extrabold text-ink tabular-nums">
                      11:30 PM
                    </p>
                    <p className="text-xs text-ink/60">Open Daily Until</p>
                  </div>
                  <div>
                    <p className="font-display text-xl font-extrabold text-ink inline-flex items-center gap-1 tabular-nums">
                      5.0 <Star className="h-4 w-4 fill-bronze text-bronze" />
                    </p>
                    <p className="text-xs text-ink/60">Top-Rated Space</p>
                  </div>
                </div>
              </div>

              {/* Curated Multi-Frame Hero Showcase */}
              <div className="lg:col-span-6 space-y-3">
                <div className="relative overflow-hidden rounded-2xl border border-ink/15 bg-beige shadow-sm aspect-[4/3]">
                  <img
                    key={activeSlide.src}
                    src={activeSlide.src}
                    alt={activeSlide.caption}
                    className="h-full w-full object-cover transition-opacity duration-500"
                  />

                  {/* Top-left editorial pill */}
                  <div className="absolute top-3 left-3 inline-flex items-center gap-2 rounded-full bg-ink/85 backdrop-blur-sm px-3 py-1 text-[11px] font-semibold text-white">
                    <span className="h-1.5 w-1.5 rounded-full bg-bronze-light" />
                    {activeSlide.tag}
                  </div>

                  {/* Bottom location bar */}
                  <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/95 backdrop-blur-sm border border-ink/10 px-4 py-2.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                      <MapPin className="h-3.5 w-3.5 text-bronze shrink-0" />
                      <span>2F Alco Bldg, Quezon Ave. Ext., Pala-o, Iligan</span>
                    </div>
                    <a
                      href={STUDIO.address.mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-semibold text-bronze-hover hover:text-ink inline-flex items-center gap-1"
                    >
                      Maps <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>

                {/* Curated Thumbnail Strip (6 real studio photos, editable in /admin) */}
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {heroSlides.map((slide, idx) => {
                    const active = idx === heroIndex;
                    return (
                      <button
                        key={`${slide.src}-${idx}`}
                        type="button"
                        onClick={() => setHeroIndex(idx)}
                        className={`group relative overflow-hidden rounded-xl border aspect-[4/3] transition-all ${
                          active
                            ? "border-ink ring-2 ring-ink/80"
                            : "border-ink/15 opacity-75 hover:opacity-100 hover:border-bronze"
                        }`}
                      >
                        <img
                          src={slide.src}
                          alt={slide.tag}
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/85 to-transparent px-1.5 py-1 text-[9px] font-semibold text-white text-left truncate">
                          {slide.tag}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* STUDIO GALLERY */}
        <section id="gallery" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-bronze">
                Inside The Space
              </span>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
                Bright, Architectural, Built for Movement
              </h2>
            </div>
            <p className="text-sm text-ink/60 max-w-sm">
              Gallery-white walls, warm oak flooring, fluted wood accents, full-length
              mirrors, and matte-black track lighting.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {STUDIO_GALLERY.map((photo) => (
              <figure
                key={photo.fileName}
                className={`group relative overflow-hidden rounded-2xl border border-ink/10 bg-beige ${photo.span} min-h-[200px]`}
              >
                <img
                  src={photo.src}
                  alt={photo.title}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
                <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/80 via-ink/35 to-transparent p-4 text-white">
                  <p className="font-display text-sm font-bold">{photo.title}</p>
                  <p className="text-xs text-white/80 mt-0.5">{photo.caption}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>

        {/* RATES & PROGRAMS */}
        <section
          id="rates"
          className="border-y border-ink/10 bg-white py-14 sm:py-16"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-12">
            <div>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
                <div>
                  <span className="text-xs font-bold uppercase tracking-widest text-bronze">
                    Transparent Studio Rates
                  </span>
                  <h2 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
                    Simple Hourly Pricing, Zero Hidden Fees
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-beige px-3.5 py-1.5 text-xs font-semibold text-ink">
                  <Clock className="h-3.5 w-3.5 text-bronze" />
                  Minimum of 2 hours per booking
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {(["NON_AC", "WITH_AC"] as RateTier[]).map((tierKey) => {
                  const tier = RATE_TIERS[tierKey];
                  const isFeatured = tierKey === "WITH_AC";
                  return (
                    <div
                      key={tierKey}
                      className={`rounded-2xl border p-6 sm:p-7 flex flex-col justify-between transition-all ${
                        isFeatured
                          ? "border-ink bg-canvas shadow-sm"
                          : "border-ink/15 bg-white"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 font-display text-lg font-bold text-ink">
                            {isFeatured ? (
                              <Snowflake className="h-5 w-5 text-bronze" />
                            ) : (
                              <Wind className="h-5 w-5 text-bronze" />
                            )}
                            {tier.name}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              isFeatured
                                ? "bg-ink text-white"
                                : "bg-beige text-ink"
                            }`}
                          >
                            {tier.badge}
                          </span>
                        </div>

                        <div className="mt-4 flex items-baseline gap-1.5">
                          <span className="font-display text-4xl font-extrabold text-ink tabular-nums">
                            {formatPeso(tier.pricePerHour)}
                          </span>
                          <span className="text-sm font-medium text-ink/55">
                            / hour · min. {formatPeso(tier.pricePerHour * 2)} (2 hrs)
                          </span>
                        </div>

                        <p className="mt-3 text-sm text-ink/70 leading-relaxed">
                          {tier.description}
                        </p>

                        <ul className="mt-5 space-y-2.5 border-t border-beige pt-5">
                          {tier.features.map((feat) => (
                            <li
                              key={feat}
                              className="flex items-center gap-2.5 text-sm text-ink/80"
                            >
                              <Check className="h-4 w-4 text-bronze shrink-0" />
                              {feat}
                            </li>
                          ))}
                        </ul>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSelectTierFromCard(tierKey)}
                        className={`mt-6 w-full inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition-colors ${
                          isFeatured
                            ? "bg-ink text-white hover:bg-ink/85"
                            : "border border-ink bg-white text-ink hover:bg-beige"
                        }`}
                      >
                        Select {tier.shortName} &amp; Book
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Compact Programs Strip */}
            <div className="rounded-2xl border border-beige-dark bg-canvas p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                <h3 className="font-display text-base font-bold text-ink">
                  Home of Iligan&apos;s Movement Programs
                </h3>
                <span className="text-xs font-medium text-ink/55">
                  Classes &amp; Open Studio Rentals
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {STUDIO_PROGRAMS.map((prog) => (
                  <div
                    key={prog.name}
                    className="rounded-xl border border-ink/10 bg-white p-4"
                  >
                    <span className="inline-block rounded bg-beige px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-bronze-hover">
                      {prog.tag}
                    </span>
                    <p className="mt-2 font-display text-base font-bold text-ink">
                      {prog.name}
                    </p>
                    <p className="mt-1 text-xs text-ink/65 leading-relaxed">
                      {prog.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* PUBLIC AVAILABILITY CALENDAR */}
        <section id="calendar" className="mx-auto max-w-6xl px-4 pt-14 pb-6 sm:px-6">
          <div className="mb-8">
            <span className="text-xs font-bold uppercase tracking-widest text-bronze">
              Studio Schedule Overview
            </span>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
              Check Open, Booked &amp; Class Slots
            </h2>
            <p className="mt-1.5 text-sm text-ink/65 max-w-2xl">
              Tap any date on the calendar to inspect reserved sessions and studio
              classes, then jump straight into booking an open window.
            </p>
          </div>

          <StudioCalendar
            selectedDate={bookingDate}
            onSelectDateToBook={handleSelectDateFromCalendar}
          />
        </section>

        {/* INTERACTIVE BOOKING ENGINE */}
        <section id="book" className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <div className="mb-8">
            <span className="text-xs font-bold uppercase tracking-widest text-bronze">
              Real-Time Slot Locking
            </span>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
              Reserve Your Studio Slot
            </h2>
            <p className="mt-1.5 text-sm text-ink/65 max-w-2xl">
              Slots update live. Booked sessions, active 4-hour payment holds, and
              studio classes are automatically locked to prevent double bookings.
            </p>
          </div>

          <BookingEngine
            selectedTier={selectedTier}
            onTierChange={setSelectedTier}
            bookingDate={bookingDate}
            onDateChange={setBookingDate}
          />
        </section>

        {/* POLICY & FEATURED 5-STAR REVIEW */}
        <section
          id="policy"
          className="border-t border-ink/10 bg-white py-14 sm:py-16"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Booking Policy Card */}
            <div className="lg:col-span-6 rounded-2xl border border-ink/15 bg-canvas p-6 sm:p-7 space-y-4">
              <div className="flex items-center gap-2.5">
                <ShieldAlert className="h-5 w-5 text-bronze" />
                <h2 className="font-display text-xl font-bold text-ink">
                  Booking &amp; Payment Policy
                </h2>
              </div>

              <ul className="space-y-3 text-sm text-ink/80">
                <li className="flex items-start gap-2.5">
                  <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-ink shrink-0" />
                  <span>
                    <strong>4-Hour Payment Window:</strong> Payment must be settled
                    within <strong>4 hours</strong> after booking. Upload your receipt
                    screenshot on the confirmation page or send via Messenger/SMS.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-ink shrink-0" />
                  <span>
                    <strong>Automatic Slot Release:</strong> Unpaid bookings after 4
                    hours are automatically cancelled and the time slot is released.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-ink shrink-0" />
                  <span>
                    <strong>Cancellation Rule:</strong> Cancellations made within{" "}
                    <strong>4 hours</strong> of the scheduled session are non-refundable.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-ink shrink-0" />
                  <span>
                    <strong>Minimum Booking:</strong> Minimum of 2 hours per session.
                    Studio closes at 11:30 PM daily.
                  </span>
                </li>
              </ul>

              <div className="rounded-xl border border-beige-dark bg-white px-4 py-3 text-xs text-ink/75 flex flex-wrap gap-x-5 gap-y-1 tabular-nums">
                <span>
                  <strong className="text-ink">GCash:</strong> {STUDIO.payment.gcashNumber}
                </span>
                <span>
                  <strong className="text-ink">BDO:</strong> {STUDIO.payment.bdoNumber}
                </span>
              </div>
            </div>

            {/* Featured 5.0 Review Card */}
            <div className="lg:col-span-6 rounded-2xl border border-ink/15 bg-ink text-white p-6 sm:p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-4">
                  <div className="inline-flex items-center gap-1 text-bronze-light">
                    {[...Array(5)].map((_, i) => (
                      <Star
                        key={i}
                        className="h-4 w-4 fill-bronze-light text-bronze-light"
                      />
                    ))}
                  </div>
                  <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-white/85 tabular-nums">
                    {STUDIO.review.rating} ★ Verified Review
                  </span>
                </div>

                <blockquote className="text-base sm:text-[1.05rem] leading-relaxed text-white/90">
                  &ldquo;{STUDIO.review.quote}&rdquo;
                </blockquote>
              </div>

              <div className="mt-6 border-t border-white/15 pt-4 flex items-center justify-between">
                <div>
                  <p className="font-display text-sm font-bold text-white">
                    {STUDIO.review.author}
                  </p>
                  <p className="text-xs text-white/60">Regular Studio Renter · Iligan City</p>
                </div>
                <a
                  href="#book"
                  className="text-xs font-semibold text-bronze-light hover:text-white transition-colors"
                >
                  Book a session →
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ARCHITECTURAL DARK FOOTER */}
      <footer className="bg-ink text-white border-t border-white/10">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
            {/* Brand */}
            <div className="md:col-span-4 space-y-3">
              <div className="flex items-center gap-3">
                <BrandMark size="lg" />
                <div>
                  <p className="font-display text-base font-bold text-white">
                    {STUDIO.name}
                  </p>
                  <p className="text-[11px] uppercase tracking-wider text-white/55">
                    Iligan City, Philippines
                  </p>
                </div>
              </div>
              <p className="text-sm text-white/70 leading-relaxed">
                {STUDIO.tagline} Home of DanzKids, DanzTeens, DanzVibe &amp; Open Studio
                Rentals.
              </p>
            </div>

            {/* Location */}
            <div className="md:col-span-4 space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-widest text-bronze-light">
                Studio Location
              </h3>
              <p className="text-sm text-white/90 font-medium">
                {STUDIO.address.line1}
                <br />
                {STUDIO.address.line2}
              </p>
              <p className="text-xs text-white/60 leading-relaxed">
                {STUDIO.address.landmarks}
              </p>
              <a
                href={STUDIO.address.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex items-center gap-2 rounded-lg bg-bronze px-4 py-2 text-xs font-semibold text-white hover:bg-bronze-hover transition-colors"
              >
                <MapPin className="h-3.5 w-3.5" />
                Open in Google Maps
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            {/* Contact */}
            <div className="md:col-span-4 space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-widest text-bronze-light">
                Contact &amp; Hours
              </h3>
              <ul className="space-y-2 text-sm text-white/80">
                <li className="flex items-center gap-2 tabular-nums">
                  <Phone className="h-4 w-4 text-bronze-light shrink-0" />
                  <span>{STUDIO.contact.primaryPhone} (Booking / GCash)</span>
                </li>
                <li className="flex items-center gap-2 tabular-nums">
                  <Phone className="h-4 w-4 text-bronze-light shrink-0" />
                  <span>{STUDIO.contact.secondaryPhone}</span>
                </li>
                <li className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-bronze-light shrink-0" />
                  <a
                    href={`mailto:${STUDIO.contact.email}`}
                    className="hover:text-white underline-offset-2 hover:underline"
                  >
                    {STUDIO.contact.email}
                  </a>
                </li>
                <li className="flex items-center gap-2">
                  <Instagram className="h-4 w-4 text-bronze-light shrink-0" />
                  <a
                    href={STUDIO.contact.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-white"
                  >
                    {STUDIO.contact.instagram}
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 border-t border-white/10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-white/50">
            <p>© {new Date().getFullYear()} {STUDIO.name}. All rights reserved.</p>
            <div className="flex items-center gap-5">
              <Link href="/track" className="hover:text-white transition-colors">
                My Bookings
              </Link>
              <Link
                href="/admin"
                className="text-white/35 hover:text-white/75 transition-colors"
              >
                Admin Portal
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
