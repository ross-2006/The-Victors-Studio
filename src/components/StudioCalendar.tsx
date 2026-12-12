"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Clock,
  ArrowRight,
  Loader2,
  CheckCircle2,
  Lock,
} from "lucide-react";
import {
  formatDateReadable,
  formatTime12h,
  getManilaTodayISO,
} from "@/lib/time";

interface PublicScheduleItem {
  date: string;
  startTime: string;
  endTime: string;
  source: "CONFIRMED" | "PENDING_PAYMENT" | "BLOCKED";
  label: string;
}

interface StudioCalendarProps {
  selectedDate: string;
  onSelectDateToBook: (dateISO: string) => void;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function getMonthLabel(yearMonth: string): string {
  const [y, m] = yearMonth.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  }).format(new Date(Date.UTC(y, m - 1, 1)));
}

function shiftMonth(yearMonth: string, delta: number): string {
  const [y, m] = yearMonth.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function StudioCalendar({
  selectedDate,
  onSelectDateToBook,
}: StudioCalendarProps) {
  const [todayISO, setTodayISO] = useState(() => getManilaTodayISO());
  const [viewMonth, setViewMonth] = useState(() => selectedDate.slice(0, 7));
  const [activeDate, setActiveDate] = useState<string>(selectedDate);
  const [items, setItems] = useState<PublicScheduleItem[]>([]);
  const [loading, setLoading] = useState(false);

  const loadMonth = useCallback(async (ym: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/schedule?month=${encodeURIComponent(ym)}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (res.ok) {
        setTodayISO(data.todayISO);
        setItems(data.items || []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMonth(viewMonth);
  }, [viewMonth, loadMonth]);

  const itemsByDate = useMemo(() => {
    const map = new Map<string, PublicScheduleItem[]>();
    for (const item of items) {
      const arr = map.get(item.date) || [];
      arr.push(item);
      map.set(item.date, arr);
    }
    return map;
  }, [items]);

  const calendarCells = useMemo(() => {
    const [y, m] = viewMonth.split("-").map(Number);
    const firstDow = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const cells: Array<{ iso: string; day: number } | null> = [];

    for (let i = 0; i < firstDow; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${viewMonth}-${String(d).padStart(2, "0")}`;
      cells.push({ iso, day: d });
    }
    return cells;
  }, [viewMonth]);

  const activeDayItems = itemsByDate.get(activeDate) || [];
  const isPastActive = activeDate < todayISO;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Month Grid (7 cols) */}
      <div className="lg:col-span-7 rounded-2xl border border-ink/15 bg-white p-5 sm:p-6 shadow-sm">
        <div className="flex items-center justify-between gap-2 mb-5">
          <div className="flex items-center gap-2">
            <CalendarIcon className="h-5 w-5 text-bronze" />
            <h3 className="font-display text-lg font-bold text-ink">
              {getMonthLabel(viewMonth)}
            </h3>
            {loading && <Loader2 className="h-4 w-4 animate-spin text-ink/40" />}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setViewMonth((m) => shiftMonth(m, -1))}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-ink/15 bg-canvas text-ink hover:bg-beige transition-colors"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMonth(todayISO.slice(0, 7));
                setActiveDate(todayISO);
              }}
              className="rounded-lg border border-ink/15 bg-canvas px-2.5 py-1 text-xs font-semibold text-ink hover:bg-beige transition-colors"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setViewMonth((m) => shiftMonth(m, 1))}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-ink/15 bg-canvas text-ink hover:bg-beige transition-colors"
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Weekday Headers */}
        <div className="grid grid-cols-7 gap-1.5 mb-2 text-center">
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="text-[11px] font-bold uppercase tracking-wider text-ink/45 py-1"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Days */}
        <div className="grid grid-cols-7 gap-1.5">
          {calendarCells.map((cell, idx) => {
            if (!cell) return <div key={`empty-${idx}`} className="h-14 sm:h-16" />;

            const dayItems = itemsByDate.get(cell.iso) || [];
            const isPast = cell.iso < todayISO;
            const isToday = cell.iso === todayISO;
            const isSelected = cell.iso === activeDate;

            const hasConfirmed = dayItems.some((i) => i.source === "CONFIRMED");
            const hasPending = dayItems.some((i) => i.source === "PENDING_PAYMENT");
            const hasBlocked = dayItems.some((i) => i.source === "BLOCKED");

            return (
              <button
                key={cell.iso}
                type="button"
                onClick={() => setActiveDate(cell.iso)}
                className={`relative flex flex-col items-center justify-between rounded-xl border p-1.5 sm:p-2 h-14 sm:h-16 transition-all ${
                  isSelected
                    ? "border-ink bg-ink text-white shadow-sm"
                    : isPast
                    ? "border-transparent bg-stone-100/70 text-ink/35 hover:border-ink/15"
                    : isToday
                    ? "border-bronze bg-beige/60 text-ink"
                    : "border-ink/10 bg-canvas/60 text-ink hover:border-bronze"
                }`}
              >
                <span className="text-xs sm:text-sm font-bold tabular-nums">
                  {cell.day}
                </span>

                {/* Status Dots */}
                <div className="flex items-center gap-1">
                  {dayItems.length === 0 && !isPast && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isSelected ? "bg-emerald-300" : "bg-emerald-500"
                      }`}
                      title="Wide Open"
                    />
                  )}
                  {hasConfirmed && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isSelected ? "bg-white" : "bg-ink"
                      }`}
                      title="Booked"
                    />
                  )}
                  {hasPending && (
                    <span
                      className="h-1.5 w-1.5 rounded-full bg-amber-500"
                      title="4h Hold"
                    />
                  )}
                  {hasBlocked && (
                    <span
                      className="h-1.5 w-1.5 rounded-full bg-bronze"
                      title="Studio Class / Blocked"
                    />
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Legend */}
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-beige pt-4 text-xs text-ink/65">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Wide Open
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-ink" />
            Booked
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-500" />
            4h Hold
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-bronze" />
            Studio Class / Blocked
          </span>
        </div>
      </div>

      {/* Selected Day Agenda (5 cols) */}
      <div className="lg:col-span-5 rounded-2xl border border-ink/15 bg-white p-5 sm:p-6 shadow-sm flex flex-col justify-between space-y-5">
        <div>
          <div className="flex items-center justify-between gap-2 border-b border-beige pb-3.5">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-bronze">
                Daily Schedule
              </span>
              <h4 className="font-display text-lg font-bold text-ink">
                {formatDateReadable(activeDate)}
              </h4>
            </div>
            <span className="rounded-full bg-beige px-2.5 py-0.5 text-[11px] font-semibold text-ink tabular-nums">
              8:00 AM – 11:30 PM
            </span>
          </div>

          <div className="mt-4 space-y-2.5">
            {activeDayItems.length === 0 ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-emerald-950 flex items-start gap-2.5">
                <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                <div className="text-sm">
                  <p className="font-semibold">
                    {isPastActive ? "Past Date" : "Full Day Open!"}
                  </p>
                  <p className="text-xs text-emerald-900/80 mt-0.5">
                    {isPastActive
                      ? "Select today or an upcoming date to reserve a slot."
                      : "All hours from 8:00 AM to 11:30 PM are currently available."}
                  </p>
                </div>
              </div>
            ) : (
              <>
                <p className="text-xs font-medium text-ink/60">
                  Reserved &amp; blocked windows (all other hours are open):
                </p>
                {activeDayItems.map((item, i) => (
                  <div
                    key={`${item.startTime}-${item.endTime}-${i}`}
                    className={`rounded-xl border p-3.5 flex items-center justify-between gap-3 ${
                      item.source === "BLOCKED"
                        ? "border-bronze/35 bg-beige/60"
                        : item.source === "PENDING_PAYMENT"
                        ? "border-amber-200 bg-amber-50/80"
                        : "border-ink/15 bg-canvas"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Lock className="h-4 w-4 text-ink/60 shrink-0" />
                      <div>
                        <p className="text-sm font-bold text-ink tabular-nums">
                          {formatTime12h(item.startTime)} – {formatTime12h(item.endTime)}
                        </p>
                        <p className="text-xs text-ink/65">{item.label}</p>
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                        item.source === "BLOCKED"
                          ? "bg-bronze text-white"
                          : item.source === "PENDING_PAYMENT"
                          ? "bg-amber-200 text-amber-950"
                          : "bg-ink text-white"
                      }`}
                    >
                      {item.source === "BLOCKED"
                        ? "Blocked"
                        : item.source === "PENDING_PAYMENT"
                        ? "4h Hold"
                        : "Booked"}
                    </span>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>

        <button
          type="button"
          disabled={isPastActive}
          onClick={() => onSelectDateToBook(activeDate)}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-ink px-5 py-3 text-sm font-semibold text-white hover:bg-ink/85 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <Clock className="h-4 w-4 text-bronze-light" />
          Book an Open Slot on {formatDateReadable(activeDate).split(",")[1]?.trim()}
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
