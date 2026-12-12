import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import {
  expireOverdueBookings,
  getBookingById,
  getDb,
  hasScheduleConflict,
} from "@/lib/db";
import { RATE_TIERS, RateTier, STUDIO } from "@/lib/constants";
import { timeToMinutes } from "@/lib/time";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const bookingId = Number(id);
  if (!Number.isInteger(bookingId) || bookingId <= 0) {
    return NextResponse.json({ error: "Invalid booking ID." }, { status: 400 });
  }

  try {
    const body = await request.json();
    const action = String(body.action ?? "").toUpperCase();

    const db = await getDb();
    await expireOverdueBookings(db);

    const existing = await getBookingById(bookingId, db);
    if (!existing) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }

    if (action === "CONFIRM" || action === "CANCEL") {
      const nextStatus = action === "CONFIRM" ? "CONFIRMED" : "CANCELLED";
      await db.execute({
        sql: "UPDATE bookings SET status = ? WHERE id = ?",
        args: [nextStatus, bookingId],
      });
      const updated = await getBookingById(bookingId, db);
      return NextResponse.json({ booking: updated });
    }

    if (action === "RESCHEDULE") {
      const bookingDate = String(body.booking_date ?? existing.booking_date).trim();
      const startTime = String(body.start_time ?? existing.start_time).trim();
      const durationHours = Number(body.duration_hours ?? existing.duration_hours);
      const tier = String(body.tier ?? existing.tier).trim() as RateTier;

      if (!/^\d{4}-\d{2}-\d{2}$/.test(bookingDate)) {
        return NextResponse.json({ error: "Invalid date format." }, { status: 400 });
      }
      if (!/^\d{2}:\d{2}$/.test(startTime)) {
        return NextResponse.json({ error: "Invalid start time." }, { status: 400 });
      }
      if (!Number.isInteger(durationHours) || durationHours < STUDIO.minDurationHours) {
        return NextResponse.json(
          { error: `Minimum duration is ${STUDIO.minDurationHours} hours.` },
          { status: 400 }
        );
      }
      if (!RATE_TIERS[tier]) {
        return NextResponse.json({ error: "Invalid rate tier." }, { status: 400 });
      }

      const startMins = timeToMinutes(startTime);
      const endMins = startMins + durationHours * 60;
      if (startMins < STUDIO.openHourMinutes || endMins > STUDIO.closeHourMinutes) {
        return NextResponse.json(
          { error: "Schedule must stay within 8:00 AM – 11:30 PM." },
          { status: 400 }
        );
      }

      if (await hasScheduleConflict(bookingDate, startTime, durationHours, bookingId)) {
        return NextResponse.json(
          { error: "That time range conflicts with another booking or blocked slot." },
          { status: 409 }
        );
      }

      const totalAmount = RATE_TIERS[tier].pricePerHour * durationHours;
      await db.execute({
        sql: `
          UPDATE bookings
          SET booking_date = ?, start_time = ?, duration_hours = ?, tier = ?, total_amount = ?
          WHERE id = ?
        `,
        args: [bookingDate, startTime, durationHours, tier, totalAmount, bookingId],
      });

      const updated = await getBookingById(bookingId, db);
      return NextResponse.json({ booking: updated });
    }

    return NextResponse.json(
      { error: "Invalid action. Expected CONFIRM, CANCEL, or RESCHEDULE." },
      { status: 400 }
    );
  } catch (err) {
    console.error("Admin update booking error:", err);
    return NextResponse.json(
      { error: "Failed to update booking." },
      { status: 500 }
    );
  }
}
