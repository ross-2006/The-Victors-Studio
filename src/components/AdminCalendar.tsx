"use client";

import { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Edit3,
  Trash2,
  Plus,
  Image as ImageIcon,
} from "lucide-react";
import { BlockedSlotRow, BookingRow } from "@/lib/db";
import { RATE_TIERS } from "@/lib/constants";
import {
  computeEndTime,
  formatDateReadable,
  formatPeso,
  formatTime12h,
  getManilaTodayISO,
} from "@/lib/time";
import { StatusBadge } from "./StatusBadge";

interface AdminCalendarProps {
  bookings: BookingRow[];
  blockedSlots: BlockedSlotRow[];
  onInspectBooking: (booking: BookingRow) => void;
  onDeleteBlock: (id: number) => void;
  onQuickBlockDate: (dateISO: string) => void;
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

export function AdminCalendar({
  bookings,
  blockedSlots,
  onInspectBooking,
  onDeleteBlock,
  onQuickBlockDate,
}: AdminCalendarProps) {
  const todayISO = getManilaTodayISO();
  const [viewMonth, setViewMonth] = useState(() => todayISO.slice(0, 7));
  const [activeDate, setActiveDate] = useState(todayISO);

  const activeBookings = useMemo(
    () =>
      bookings.filter(
        (b) => b.status === "CONFIRMED" || b.status === "PENDING_PAYMENT"
      ),
    [bookings]
  );

  const bookingsByDate = useMemo(() => {
    const map = new Map<string, BookingRow[]>();
    for (const b of activeBookings) {
      const list = map.get(b.booking_date) || [];
      list.push(b);
      map.set(b.booking_date, list);
    }
    return map;
  }, [activeBookings]);

  const blocksByDate = useMemo(() => {
    const map = new Map<string, BlockedSlotRow[]>();
    for (const bl of blockedSlots) {
      const list = map.get(bl.block_date) || [];
      list.push(bl);
      map.set(bl.block_date, list);
    }
    return map;
  }, [blockedSlots]);

  const calendarCells = useMemo(() => {
    const [y, m] = viewMonth.split("-").map(Number);
    const firstDow = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const cells: Array<{ iso: string; day: number } | null> = [];
    for (let i = 0; i < firstDow; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        iso: `${viewMonth}-${String(d).padStart(2, "0")}`,
        day: d,
      });
    }
    return cells;
  }, [viewMonth]);

  const selectedDayBookings = bookingsByDate.get(activeDate) || [];
  const selectedDayBlocks = blocksByDate.get(activeDate) || [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Monthly Grid */}
      <div className="lg:col-span-7 rounded-2xl border border-ink/15 bg-white p-5 sm:p-6 shadow-sm">
        <div className="flex items-center justify-between gap-2 mb-5">
          <div className="flex items-center gap-2">
            <CalendarIcon className="h-5 w-5 text-bronze" />
            <h2 className="font-display text-lg font-bold text-ink">
              {getMonthLabel(viewMonth)}
            </h2>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setViewMonth((m) => shiftMonth(m, -1))}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-ink/15 bg-canvas text-ink hover:bg-beige"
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
              className="rounded-lg border border-ink/15 bg-canvas px-2.5 py-1 text-xs font-semibold text-ink hover:bg-beige"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setViewMonth((m) => shiftMonth(m, 1))}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-ink/15 bg-canvas text-ink hover:bg-beige"
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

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

        <div className="grid grid-cols-7 gap-1.5">
          {calendarCells.map((cell, idx) => {
            if (!cell) return <div key={`empty-${idx}`} className="h-16" />;

            const dayBookings = bookingsByDate.get(cell.iso) || [];
            const dayBlocks = blocksByDate.get(cell.iso) || [];
            const isSelected = cell.iso === activeDate;
            const isToday = cell.iso === todayISO;

            const confirmedCount = dayBookings.filter(
              (b) => b.status === "CONFIRMED"
            ).length;
            const pendingCount = dayBookings.filter(
              (b) => b.status === "PENDING_PAYMENT"
            ).length;

            return (
              <button
                key={cell.iso}
                type="button"
                onClick={() => setActiveDate(cell.iso)}
                className={`flex flex-col items-center justify-between rounded-xl border p-1.5 h-16 transition-all ${
                  isSelected
                    ? "border-ink bg-ink text-white shadow-sm"
                    : isToday
                    ? "border-bronze bg-beige/60 text-ink"
                    : "border-ink/10 bg-canvas/60 text-ink hover:border-bronze"
                }`}
              >
                <span className="text-xs font-bold tabular-nums">{cell.day}</span>
                <div className="flex flex-wrap items-center justify-center gap-1">
                  {confirmedCount > 0 && (
                    <span
                      className={`rounded px-1 text-[10px] font-bold tabular-nums ${
                        isSelected
                          ? "bg-emerald-400 text-ink"
                          : "bg-emerald-100 text-emerald-900"
                      }`}
                      title={`${confirmedCount} confirmed`}
                    >
                      {confirmedCount}C
                    </span>
                  )}
                  {pendingCount > 0 && (
                    <span
                      className="rounded bg-amber-200 px-1 text-[10px] font-bold text-amber-950 tabular-nums"
                      title={`${pendingCount} pending`}
                    >
                      {pendingCount}P
                    </span>
                  )}
                  {dayBlocks.length > 0 && (
                    <span
                      className="rounded bg-bronze px-1 text-[10px] font-bold text-white tabular-nums"
                      title={`${dayBlocks.length} blocked`}
                    >
                      {dayBlocks.length}B
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-beige pt-3 text-[11px] text-ink/60">
          <span>
            <strong className="text-emerald-800">C</strong> = Confirmed
          </span>
          <span>
            <strong className="text-amber-800">P</strong> = Pending Verification
          </span>
          <span>
            <strong className="text-bronze-hover">B</strong> = Blocked Class / Event
          </span>
        </div>
      </div>

      {/* Selected Day Schedule & Quick Edit */}
      <div className="lg:col-span-5 rounded-2xl border border-ink/15 bg-white p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-beige pb-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-bronze">
              Day Schedule
            </span>
            <h3 className="font-display text-lg font-bold text-ink">
              {formatDateReadable(activeDate)}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => onQuickBlockDate(activeDate)}
            className="inline-flex items-center gap-1 rounded-lg bg-beige px-3 py-1.5 text-xs font-semibold text-ink hover:bg-beige-dark transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            Block Slot
          </button>
        </div>

        {selectedDayBookings.length === 0 && selectedDayBlocks.length === 0 ? (
          <p className="py-6 text-center text-sm text-ink/55">
            No bookings or class blocks on this date.
          </p>
        ) : (
          <div className="space-y-3">
            {selectedDayBookings.map((b) => {
              const endTime = computeEndTime(b.start_time, b.duration_hours);
              return (
                <div
                  key={b.id}
                  className="rounded-xl border border-ink/15 bg-canvas p-3.5 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-ink tabular-nums">
                        {formatTime12h(b.start_time)} – {formatTime12h(endTime)} (
                        {b.duration_hours}h)
                      </p>
                      <p className="text-xs font-semibold text-ink/80 mt-0.5">
                        {b.client_name} · {RATE_TIERS[b.tier].shortName} ·{" "}
                        {formatPeso(b.total_amount)}
                      </p>
                      <p className="text-[11px] text-ink/55 font-mono">
                        {b.reference_code} · {b.purpose}
                      </p>
                    </div>
                    <StatusBadge status={b.status} />
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-beige">
                    <span className="text-[11px] text-ink/60 inline-flex items-center gap-1">
                      {b.payment_screenshot ? (
                        <>
                          <ImageIcon className="h-3.5 w-3.5 text-emerald-700" />
                          <span className="font-semibold text-emerald-800">
                            Receipt uploaded
                          </span>
                        </>
                      ) : b.payment_ref_no ? (
                        <span>Ref: {b.payment_ref_no}</span>
                      ) : (
                        <span>Awaiting proof</span>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => onInspectBooking(b)}
                      className="inline-flex items-center gap-1 rounded-lg bg-ink px-2.5 py-1 text-xs font-semibold text-white hover:bg-ink/85 transition-colors"
                    >
                      <Edit3 className="h-3 w-3" />
                      Inspect / Edit
                    </button>
                  </div>
                </div>
              );
            })}

            {selectedDayBlocks.map((bl) => (
              <div
                key={bl.id}
                className="rounded-xl border border-bronze/35 bg-beige/55 p-3.5 flex items-center justify-between gap-3"
              >
                <div>
                  <span className="inline-block rounded bg-bronze px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                    Blocked Class / Event
                  </span>
                  <p className="mt-1 text-sm font-bold text-ink">{bl.reason}</p>
                  <p className="text-xs text-ink/65 tabular-nums">
                    {formatTime12h(bl.start_time)} – {formatTime12h(bl.end_time)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteBlock(bl.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-ink/15 bg-white px-2.5 py-1.5 text-xs font-semibold text-ink/75 hover:border-red-300 hover:bg-red-50 hover:text-red-800 transition-colors shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Unblock
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
