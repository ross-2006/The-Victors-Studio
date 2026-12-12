import { STUDIO } from "./constants";

export interface TimeRange {
  startMinutes: number;
  endMinutes: number;
  reason?: string;
  source?: "CONFIRMED" | "PENDING_PAYMENT" | "BLOCKED";
}

/**
 * Returns today's date in YYYY-MM-DD using Philippine Standard Time (UTC+8).
 */
export function getManilaTodayISO(now: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(now);
}

/**
 * Returns current time-of-day in minutes in Asia/Manila (0..1439).
 */
export function getManilaCurrentMinutes(now: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Manila",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return hour * 60 + minute;
}

/**
 * Adds days to a YYYY-MM-DD date string.
 */
export function addDaysToDateISO(dateISO: string, days: number): string {
  const [y, m, d] = dateISO.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/**
 * Converts "HH:MM" to minutes from midnight.
 */
export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

/**
 * Converts minutes from midnight to "HH:MM".
 */
export function minutesToTime(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/**
 * Formats "HH:MM" into "2:30 PM".
 */
export function formatTime12h(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, "0")} ${suffix}`;
}

/**
 * Computes end time "HH:MM" given start time and duration hours.
 */
export function computeEndTime(startTime: string, durationHours: number): string {
  return minutesToTime(timeToMinutes(startTime) + durationHours * 60);
}

/**
 * Formats a YYYY-MM-DD string into "Mon, Dec 14, 2026".
 */
export function formatDateReadable(dateISO: string): string {
  const [y, m, d] = dateISO.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(dt);
}

/**
 * Formats Philippine Peso amount cleanly with tabular readability.
 */
export function formatPeso(amount: number): string {
  return `₱${amount.toLocaleString("en-PH")}`;
}

/**
 * Checks whether [aStart, aEnd) overlaps [bStart, bEnd).
 */
export function rangesOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

/**
 * Generates all valid 30-minute start time strings from 08:00 up to 21:30
 * (since min duration is 2 hours and closing time is 23:30).
 */
export function getAllStartTimeOptions(): string[] {
  const slots: string[] = [];
  const latestStart = STUDIO.closeHourMinutes - STUDIO.minDurationHours * 60;
  for (let mins = STUDIO.openHourMinutes; mins <= latestStart; mins += 30) {
    slots.push(minutesToTime(mins));
  }
  return slots;
}

/**
 * Generates all 30-minute operating slot blocks from 08:00 up to 23:00
 * (where 23:00 represents the final 11:00 PM – 11:30 PM studio block).
 */
export function getAllOperatingSlotOptions(): string[] {
  const slots: string[] = [];
  for (let mins = STUDIO.openHourMinutes; mins < STUDIO.closeHourMinutes; mins += 30) {
    slots.push(minutesToTime(mins));
  }
  return slots;
}

/**
 * Generates all 30-minute boundary times from 08:00 to 23:30 (for admin slot blocker).
 */
export function getAllBoundaryTimeOptions(): string[] {
  const slots: string[] = [];
  for (let mins = STUDIO.openHourMinutes; mins <= STUDIO.closeHourMinutes; mins += 30) {
    slots.push(minutesToTime(mins));
  }
  return slots;
}

/**
 * Returns the maximum bookable integer duration (in hours) from a given startTime
 * without exceeding 23:30 or overlapping any busy ranges.
 */
export function getAvailableDurations(
  startTime: string,
  busyRanges: TimeRange[],
  maxHoursCap: number = 8
): number[] {
  const startMins = timeToMinutes(startTime);
  const maxPossibleByClose = Math.floor((STUDIO.closeHourMinutes - startMins) / 60);
  const upper = Math.min(maxPossibleByClose, maxHoursCap);
  const valid: number[] = [];

  for (let dur = STUDIO.minDurationHours; dur <= upper; dur++) {
    const endMins = startMins + dur * 60;
    const conflict = busyRanges.some((b) =>
      rangesOverlap(startMins, endMins, b.startMinutes, b.endMinutes)
    );
    if (!conflict) {
      valid.push(dur);
    } else {
      break;
    }
  }
  return valid;
}

/**
 * Validates that a booking date/time/duration is within operating hours and not in the past.
 */
export function validateScheduleWindow(
  bookingDate: string,
  startTime: string,
  durationHours: number
): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(bookingDate)) {
    return "Invalid booking date format.";
  }
  if (!/^\d{2}:\d{2}$/.test(startTime)) {
    return "Invalid start time format.";
  }
  if (!Number.isInteger(durationHours) || durationHours < STUDIO.minDurationHours) {
    return `Minimum booking duration is ${STUDIO.minDurationHours} hours.`;
  }

  const todayISO = getManilaTodayISO();
  if (bookingDate < todayISO) {
    return "Past dates cannot be booked.";
  }

  const startMins = timeToMinutes(startTime);
  const endMins = startMins + durationHours * 60;

  if (startMins < STUDIO.openHourMinutes) {
    return "Studio opens at 8:00 AM.";
  }
  if (endMins > STUDIO.closeHourMinutes) {
    return "Sessions must end by 11:30 PM.";
  }
  if (bookingDate === todayISO && startMins <= getManilaCurrentMinutes()) {
    return "Selected start time has already passed today.";
  }

  return null;
}
