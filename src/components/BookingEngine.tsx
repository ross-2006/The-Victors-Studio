"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Calendar,
  Clock,
  CheckCircle2,
  Wind,
  Snowflake,
  AlertCircle,
  Loader2,
  Lock,
  ArrowRight,
} from "lucide-react";
import {
  BOOKING_PURPOSES,
  RATE_TIERS,
  RateTier,
  STUDIO,
} from "@/lib/constants";
import {
  addDaysToDateISO,
  computeEndTime,
  formatDateReadable,
  formatPeso,
  formatTime12h,
  getAllOperatingSlotOptions,
  getAvailableDurations,
  getManilaTodayISO,
  timeToMinutes,
} from "@/lib/time";
import { BookingRow } from "@/lib/db";
import { PaymentConfirmation } from "./PaymentConfirmation";

interface BusyInterval {
  startTime: string;
  endTime: string;
  startMinutes: number;
  endMinutes: number;
  source: "CONFIRMED" | "PENDING_PAYMENT" | "BLOCKED";
  reason?: string;
}

interface BookingEngineProps {
  selectedTier: RateTier;
  onTierChange: (tier: RateTier) => void;
  bookingDate: string;
  onDateChange: (dateISO: string) => void;
}

export function BookingEngine({
  selectedTier,
  onTierChange,
  bookingDate,
  onDateChange,
}: BookingEngineProps) {
  const [todayISO, setTodayISO] = useState<string>(() => getManilaTodayISO());
  const [nowMinutes, setNowMinutes] = useState<number>(0);

  const [purpose, setPurpose] = useState<string>(BOOKING_PURPOSES[0]);
  const [startTime, setStartTime] = useState<string>("");
  const [durationHours, setDurationHours] = useState<number>(2);

  const [busyIntervals, setBusyIntervals] = useState<BusyInterval[]>([]);
  const [loadingSlots, setLoadingSlots] = useState<boolean>(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);

  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [clientFb, setClientFb] = useState("");
  const [notes, setNotes] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [privacyConsent, setPrivacyConsent] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdBooking, setCreatedBooking] = useState<BookingRow | null>(null);

  const allOperatingSlots = useMemo(() => getAllOperatingSlotOptions(), []);

  const fetchAvailability = useCallback(async (date: string) => {
    setLoadingSlots(true);
    setSlotsError(null);
    try {
      const res = await fetch(`/api/availability?date=${encodeURIComponent(date)}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setSlotsError(data.error || "Could not load availability.");
        setBusyIntervals([]);
      } else {
        setTodayISO(data.todayISO);
        setNowMinutes(data.nowMinutes);
        setBusyIntervals(data.busyIntervals || []);
      }
    } catch {
      setSlotsError("Network error while checking available slots.");
    } finally {
      setLoadingSlots(false);
    }
  }, []);

  useEffect(() => {
    fetchAvailability(bookingDate);
  }, [bookingDate, fetchAvailability]);

  // Compute availability & exact visual state for each 30-min operating slot (8:00 AM – 11:00 PM)
  const slotOptions = useMemo(() => {
    const isToday = bookingDate === todayISO;
    return allOperatingSlots.map((time) => {
      const mins = timeToMinutes(time);
      const isPast = isToday && mins <= nowMinutes;
      const isOccupied = busyIntervals.some(
        (b) => mins >= b.startMinutes && mins < b.endMinutes
      );
      const validDurations = isPast
        ? []
        : getAvailableDurations(time, busyIntervals);
      return {
        time,
        mins,
        isPast,
        isOccupied,
        // Open floor time, but fewer than 2 hours remain before the next booking/class or 11:30 PM close
        tooShortToStart: !isPast && !isOccupied && validDurations.length === 0,
        available: validDurations.length > 0,
        validDurations,
      };
    });
  }, [allOperatingSlots, bookingDate, todayISO, nowMinutes, busyIntervals]);

  // Keep selected startTime & duration valid when date/availability changes
  useEffect(() => {
    const current = slotOptions.find((s) => s.time === startTime);
    if (!current || !current.available) {
      const firstAvailable = slotOptions.find((s) => s.available);
      if (firstAvailable) {
        setStartTime(firstAvailable.time);
        setDurationHours(firstAvailable.validDurations[0]);
      } else {
        setStartTime("");
        setDurationHours(2);
      }
    } else if (!current.validDurations.includes(durationHours)) {
      setDurationHours(current.validDurations[0]);
    }
  }, [slotOptions, startTime, durationHours]);

  const activeSlot = slotOptions.find((s) => s.time === startTime);
  const availableDurations = activeSlot?.validDurations ?? [];

  const tierInfo = RATE_TIERS[selectedTier];
  const totalAmount = tierInfo.pricePerHour * durationHours;
  const endTime = startTime ? computeEndTime(startTime, durationHours) : "";

  const quickDates = useMemo(() => {
    return [0, 1, 2, 3].map((offset) => {
      const iso = addDaysToDateISO(todayISO, offset);
      const label =
        offset === 0
          ? "Today"
          : offset === 1
          ? "Tomorrow"
          : formatDateReadable(iso).split(",")[0];
      return { iso, label, shortDate: iso.slice(5) };
    });
  }, [todayISO]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);

    if (!startTime) {
      setSubmitError("Please select an available start time.");
      return;
    }

    if (!privacyConsent) {
      setSubmitError(
        "Please check the Data Privacy consent box before submitting your booking."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client_name: clientName,
          client_phone: clientPhone,
          client_fb: clientFb,
          purpose,
          tier: selectedTier,
          booking_date: bookingDate,
          start_time: startTime,
          duration_hours: durationHours,
          notes,
          website: honeypot,
          privacy_consent: privacyConsent,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setSubmitError(data.error || "Could not complete booking.");
        // Refresh availability in case another dancer just took the slot
        fetchAvailability(bookingDate);
        return;
      }

      setCreatedBooking(data.booking);
      const bookEl = document.getElementById("book");
      bookEl?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch {
      setSubmitError("Network error while submitting your booking. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function handleResetForNewBooking() {
    setCreatedBooking(null);
    setSubmitError(null);
    setClientName("");
    setClientPhone("");
    setClientFb("");
    setNotes("");
    setHoneypot("");
    setPrivacyConsent(false);
    fetchAvailability(bookingDate);
  }

  if (createdBooking) {
    return (
      <PaymentConfirmation
        booking={createdBooking}
        onBookingUpdated={(updated) => setCreatedBooking(updated)}
        onBookAnother={handleResetForNewBooking}
      />
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
    >
      {/* Left 8 cols: 3-Step Form */}
      <div className="lg:col-span-8 space-y-6">
        {/* STEP 1: Tier & Purpose */}
        <div className="rounded-2xl border border-ink/10 bg-white p-5 sm:p-6 shadow-sm">
          <div className="flex items-center gap-2.5 mb-4">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-ink text-xs font-bold text-white tabular-nums">
              1
            </span>
            <h3 className="font-display text-lg font-bold text-ink">
              Choose Rate Tier &amp; Purpose
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(["NON_AC", "WITH_AC"] as RateTier[]).map((tierKey) => {
              const info = RATE_TIERS[tierKey];
              const active = selectedTier === tierKey;
              return (
                <button
                  key={tierKey}
                  type="button"
                  onClick={() => onTierChange(tierKey)}
                  className={`text-left rounded-xl border p-4 transition-all ${
                    active
                      ? "border-ink bg-beige/60 ring-1 ring-ink"
                      : "border-ink/15 bg-canvas/60 hover:border-ink/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-sm font-bold text-ink">
                      {tierKey === "WITH_AC" ? (
                        <Snowflake className="h-4 w-4 text-bronze" />
                      ) : (
                        <Wind className="h-4 w-4 text-bronze" />
                      )}
                      {info.name}
                    </span>
                    {active && <CheckCircle2 className="h-4 w-4 text-ink shrink-0" />}
                  </div>
                  <p className="mt-2 font-display text-2xl font-extrabold text-ink tabular-nums">
                    {formatPeso(info.pricePerHour)}
                    <span className="text-xs font-medium text-ink/55"> / hour</span>
                  </p>
                  <p className="mt-1 text-xs text-ink/60">
                    {tierKey === "NON_AC"
                      ? "Industrial stand fans · Min 2 hrs"
                      : "Split-type aircon · Min 2 hrs"}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="mt-5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-ink/60 mb-2">
              Session Purpose
            </label>
            <div className="flex flex-wrap gap-2">
              {BOOKING_PURPOSES.map((item) => {
                const active = purpose === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setPurpose(item)}
                    className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
                      active
                        ? "border-ink bg-ink text-white"
                        : "border-ink/15 bg-canvas text-ink/80 hover:border-ink/40"
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* STEP 2: Date, Time & Duration */}
        <div className="rounded-2xl border border-ink/10 bg-white p-5 sm:p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-ink text-xs font-bold text-white tabular-nums">
                2
              </span>
              <h3 className="font-display text-lg font-bold text-ink">
                Select Date, Start Time &amp; Duration
              </h3>
            </div>
            <span className="text-xs font-medium text-ink/55">
              Open daily · 8:00 AM – 11:30 PM
            </span>
          </div>

          {/* Date Row */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="relative sm:w-52">
              <Calendar className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-bronze" />
              <input
                type="date"
                min={todayISO}
                value={bookingDate}
                onChange={(e) => {
                  if (e.target.value) onDateChange(e.target.value);
                }}
                className="w-full rounded-xl border border-ink/20 bg-canvas pl-9 pr-3 py-2.5 text-sm font-semibold text-ink tabular-nums focus:border-bronze focus:outline-none focus:ring-2 focus:ring-bronze/20"
                required
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {quickDates.map((d) => {
                const active = bookingDate === d.iso;
                return (
                  <button
                    key={d.iso}
                    type="button"
                    onClick={() => onDateChange(d.iso)}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                      active
                        ? "border-bronze bg-beige text-ink"
                        : "border-ink/10 bg-white text-ink/70 hover:border-ink/30"
                    }`}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Locked / Reserved Intervals Notice for Selected Date */}
          {busyIntervals.length > 0 && (
            <div className="mt-4 rounded-xl border border-beige-dark bg-canvas px-3.5 py-2.5 text-xs text-ink/75">
              <div className="flex items-center gap-1.5 font-semibold text-ink mb-1">
                <Lock className="h-3.5 w-3.5 text-bronze" />
                Reserved / Blocked on {formatDateReadable(bookingDate)}:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {busyIntervals.map((b, idx) => (
                  <span
                    key={`${b.startTime}-${b.endTime}-${idx}`}
                    className="inline-flex items-center gap-1 rounded-md bg-beige px-2 py-0.5 font-medium text-ink tabular-nums"
                  >
                    {formatTime12h(b.startTime)}–{formatTime12h(b.endTime)}
                    <span className="text-[10px] text-ink/55">
                      (
                      {b.source === "BLOCKED"
                        ? b.reason || "Studio Class"
                        : b.source === "CONFIRMED"
                        ? "Booked"
                        : "4h Hold"}
                      )
                    </span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Start Time Grid */}
          <div className="mt-5">
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-ink/60">
                Available Start Times (2-hr minimum)
              </label>
              {loadingSlots && (
                <span className="inline-flex items-center gap-1 text-xs text-ink/55">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Checking live slots...
                </span>
              )}
            </div>

            {slotsError && (
              <p className="mb-2 text-xs font-medium text-red-700">{slotsError}</p>
            )}

            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
              {slotOptions.map((slot) => {
                const selectedStart = startTime === slot.time && slot.available;
                const selectedStartMins = startTime ? timeToMinutes(startTime) : -1;
                const selectedEndMins =
                  selectedStartMins >= 0
                    ? selectedStartMins + durationHours * 60
                    : -1;
                const inSelectedSession =
                  selectedStartMins >= 0 &&
                  slot.mins > selectedStartMins &&
                  slot.mins < selectedEndMins;

                let pillStyle =
                  "border-ink/15 bg-white text-ink hover:border-bronze hover:bg-beige/40";
                let titleText = "Available start time";

                if (selectedStart) {
                  pillStyle = "border-ink bg-ink text-white shadow-sm";
                  titleText = `Session starts at ${formatTime12h(slot.time)}`;
                } else if (inSelectedSession) {
                  pillStyle =
                    "border-bronze bg-bronze/20 text-ink ring-1 ring-bronze/40";
                  titleText = `Included in your ${formatTime12h(
                    startTime
                  )}–${formatTime12h(endTime)} session`;
                } else if (slot.isOccupied) {
                  pillStyle =
                    "border-red-200/80 bg-red-50/70 text-red-400 line-through cursor-not-allowed";
                  titleText = "Booked or blocked slot";
                } else if (slot.isPast) {
                  pillStyle =
                    "border-ink/5 bg-stone-100 text-ink/30 line-through cursor-not-allowed";
                  titleText = "Time already passed";
                } else if (slot.tooShortToStart) {
                  pillStyle =
                    "border-dashed border-ink/15 bg-canvas text-ink/40 cursor-not-allowed";
                  titleText =
                    "Open studio time, but less than 2 hours left before the next lock or 11:30 PM closing (can still be part of an earlier booking)";
                }

                return (
                  <button
                    key={slot.time}
                    type="button"
                    disabled={!slot.available}
                    onClick={() => setStartTime(slot.time)}
                    title={titleText}
                    className={`rounded-lg border px-2 py-2 text-xs font-semibold tabular-nums transition-all ${pillStyle}`}
                  >
                    {formatTime12h(slot.time)}
                  </button>
                );
              })}
            </div>

            {/* Clear Slot Legend */}
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-ink/60">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-ink" />
                Start time
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm border border-bronze bg-bronze/25" />
                Your session window
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm border border-dashed border-ink/30 bg-canvas" />
                &lt; 2 hrs before next lock / 11:30 PM close
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm border border-red-200 bg-red-50" />
                Booked / Blocked
              </span>
            </div>

            {!loadingSlots && slotOptions.every((s) => !s.available) && (
              <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                No remaining 2-hour slots are available on {formatDateReadable(bookingDate)}.
                Please select another date.
              </div>
            )}
          </div>

          {/* Duration Selector */}
          {startTime && availableDurations.length > 0 && (
            <div className="mt-5 border-t border-beige pt-4">
              <label className="block text-xs font-semibold uppercase tracking-wider text-ink/60 mb-2">
                Duration (Ends {formatTime12h(endTime)} · Latest close 11:30 PM)
              </label>
              <div className="flex flex-wrap gap-2">
                {availableDurations.map((hrs) => {
                  const active = durationHours === hrs;
                  return (
                    <button
                      key={hrs}
                      type="button"
                      onClick={() => setDurationHours(hrs)}
                      className={`rounded-lg border px-4 py-2 text-xs font-semibold tabular-nums transition-colors ${
                        active
                          ? "border-bronze bg-bronze text-white"
                          : "border-ink/15 bg-canvas text-ink hover:border-ink/40"
                      }`}
                    >
                      {hrs} Hours · {formatPeso(tierInfo.pricePerHour * hrs)}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* STEP 3: Client Details */}
        <div className="rounded-2xl border border-ink/10 bg-white p-5 sm:p-6 shadow-sm">
          <div className="flex items-center gap-2.5 mb-4">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-ink text-xs font-bold text-white tabular-nums">
              3
            </span>
            <h3 className="font-display text-lg font-bold text-ink">
              Your Contact Details
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="client_name"
                className="block text-xs font-semibold text-ink/75 mb-1.5"
              >
                Full Name *
              </label>
              <input
                id="client_name"
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="e.g., Andrea Santos"
                className="w-full rounded-xl border border-ink/20 bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink/40 focus:border-bronze focus:outline-none focus:ring-2 focus:ring-bronze/20"
              />
            </div>

            <div>
              <label
                htmlFor="client_phone"
                className="block text-xs font-semibold text-ink/75 mb-1.5"
              >
                Mobile Number *
              </label>
              <input
                id="client_phone"
                type="tel"
                required
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                placeholder="0917 000 0000"
                className="w-full rounded-xl border border-ink/20 bg-canvas px-3.5 py-2.5 text-sm text-ink tabular-nums placeholder:text-ink/40 focus:border-bronze focus:outline-none focus:ring-2 focus:ring-bronze/20"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="client_fb"
                className="block text-xs font-semibold text-ink/75 mb-1.5"
              >
                Facebook / Messenger Name *
              </label>
              <input
                id="client_fb"
                type="text"
                required
                value={clientFb}
                onChange={(e) => setClientFb(e.target.value)}
                placeholder="Name used when sending payment screenshot"
                className="w-full rounded-xl border border-ink/20 bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink/40 focus:border-bronze focus:outline-none focus:ring-2 focus:ring-bronze/20"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="notes"
                className="block text-xs font-semibold text-ink/75 mb-1.5"
              >
                Optional Notes (group size, equipment, requests)
              </label>
              <textarea
                id="notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g., 5 dancers rehearsing for competition"
                className="w-full rounded-xl border border-ink/20 bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink/40 focus:border-bronze focus:outline-none focus:ring-2 focus:ring-bronze/20"
              />
            </div>

            {/* Invisible honeypot field to block automated spam bots */}
            <div className="hidden" aria-hidden="true">
              <label htmlFor="website_url">Website</label>
              <input
                id="website_url"
                name="website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Right 4 cols: Sticky Live Summary */}
      <div className="lg:col-span-4 lg:sticky lg:top-24">
        <div className="rounded-2xl border border-ink/15 bg-white p-5 sm:p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between border-b border-beige pb-3.5">
            <h3 className="font-display text-base font-bold text-ink">
              Booking Summary
            </h3>
            <span className="rounded-full bg-beige px-2.5 py-0.5 text-[11px] font-semibold text-ink">
              4-Hour Hold
            </span>
          </div>

          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-2">
              <dt className="text-ink/60">Studio Tier</dt>
              <dd className="font-semibold text-ink text-right">{tierInfo.name}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-ink/60">Purpose</dt>
              <dd className="font-semibold text-ink text-right">{purpose}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-ink/60">Date</dt>
              <dd className="font-semibold text-ink text-right">
                {formatDateReadable(bookingDate)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-ink/60">Time</dt>
              <dd className="font-semibold text-ink text-right tabular-nums">
                {startTime
                  ? `${formatTime12h(startTime)} – ${formatTime12h(endTime)}`
                  : "Select a slot"}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-ink/60">Rate</dt>
              <dd className="font-medium text-ink/80 text-right tabular-nums">
                {formatPeso(tierInfo.pricePerHour)} × {durationHours} hrs
              </dd>
            </div>
          </dl>

          <div className="border-t border-beige pt-4 flex items-baseline justify-between">
            <span className="text-sm font-semibold text-ink">Total Due</span>
            <span className="font-display text-3xl font-extrabold text-ink tabular-nums">
              {formatPeso(totalAmount)}
            </span>
          </div>

          {submitError && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          {/* Philippine Data Privacy Act (RA 10173) Consent */}
          <label className="flex items-start gap-2.5 cursor-pointer text-[11px] leading-relaxed text-ink/75">
            <input
              type="checkbox"
              required
              checked={privacyConsent}
              onChange={(e) => setPrivacyConsent(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-ink/30 accent-ink shrink-0 cursor-pointer"
            />
            <span>
              I agree that my name, mobile number, and Messenger details will be used
              solely to process and verify my studio booking (Data Privacy Act · RA 10173).
            </span>
          </label>

          <button
            type="submit"
            disabled={submitting || !startTime || !privacyConsent}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-ink px-5 py-3.5 text-sm font-semibold text-white hover:bg-ink/85 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Reserving Slot...
              </>
            ) : (
              <>
                Hold Slot &amp; View Payment Info
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>

          <div className="rounded-xl bg-canvas border border-beige-dark p-3 text-[11px] leading-relaxed text-ink/65 space-y-1">
            <p className="font-semibold text-ink flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-bronze" />
              How manual payment works:
            </p>
            <p>
              Your slot is held for <strong>{STUDIO.paymentHoldHours} hours</strong>. Pay
              via GCash or BDO and send your screenshot on Messenger/SMS. Unpaid holds
              expire automatically.
            </p>
          </div>
        </div>
      </div>
    </form>
  );
}
