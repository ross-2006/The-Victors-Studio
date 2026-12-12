import { NextRequest, NextResponse } from "next/server";
import {
  expireOverdueBookings,
  generateReferenceCode,
  getBookingById,
  getDb,
  hasScheduleConflict,
} from "@/lib/db";
import { BOOKING_PURPOSES, RATE_TIERS, RateTier, STUDIO } from "@/lib/constants";
import { validateScheduleWindow } from "@/lib/time";

export const dynamic = "force-dynamic";

const MAX_ACTIVE_HOLDS_PER_PHONE = 2;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Invisible honeypot check to silently reject automated spam bots
    if (body.website && String(body.website).trim().length > 0) {
      return NextResponse.json(
        { error: "Unable to process booking request." },
        { status: 400 }
      );
    }

    if (body.privacy_consent !== true) {
      return NextResponse.json(
        { error: "Please accept the Data Privacy consent before submitting." },
        { status: 400 }
      );
    }

    const clientName = String(body.client_name ?? "").trim();
    const clientPhone = String(body.client_phone ?? "").trim();
    const clientFb = String(body.client_fb ?? "").trim();
    const purpose = String(body.purpose ?? "").trim();
    const tier = String(body.tier ?? "").trim() as RateTier;
    const bookingDate = String(body.booking_date ?? "").trim();
    const startTime = String(body.start_time ?? "").trim();
    const durationHours = Number(body.duration_hours);
    const notes = body.notes ? String(body.notes).trim().slice(0, 500) : null;

    if (!clientName || clientName.length < 2) {
      return NextResponse.json({ error: "Please enter your full name." }, { status: 400 });
    }
    const normalizedPhoneDigits = clientPhone.replace(/\D/g, "");
    if (!clientPhone || normalizedPhoneDigits.length < 10) {
      return NextResponse.json(
        { error: "Please enter a valid mobile number (e.g., 0917 870 0568)." },
        { status: 400 }
      );
    }
    if (!clientFb || clientFb.length < 2) {
      return NextResponse.json(
        { error: "Please enter your Facebook / Messenger name." },
        { status: 400 }
      );
    }
    if (!RATE_TIERS[tier]) {
      return NextResponse.json({ error: "Invalid rate tier selected." }, { status: 400 });
    }
    const validPurpose = BOOKING_PURPOSES.includes(
      purpose as (typeof BOOKING_PURPOSES)[number]
    )
      ? purpose
      : "Other";

    const scheduleError = validateScheduleWindow(bookingDate, startTime, durationHours);
    if (scheduleError) {
      return NextResponse.json({ error: scheduleError }, { status: 400 });
    }

    const db = await getDb();
    await expireOverdueBookings(db);

    // Prevent fake booking spam from locking out the studio calendar
    const pendingRes = await db.execute(
      "SELECT client_phone FROM bookings WHERE status = 'PENDING_PAYMENT'"
    );
    const activeHoldsForPhone = pendingRes.rows.filter(
      (r) => String(r.client_phone).replace(/\D/g, "") === normalizedPhoneDigits
    ).length;

    if (activeHoldsForPhone >= MAX_ACTIVE_HOLDS_PER_PHONE) {
      return NextResponse.json(
        {
          error: `You already have ${MAX_ACTIVE_HOLDS_PER_PHONE} pending unpaid bookings. Please settle an existing hold before reserving another slot.`,
        },
        { status: 429 }
      );
    }

    if (await hasScheduleConflict(bookingDate, startTime, durationHours)) {
      return NextResponse.json(
        {
          error:
            "That time slot was just reserved or blocked. Please choose another available time.",
        },
        { status: 409 }
      );
    }

    const referenceCode = await generateReferenceCode(db);
    const now = new Date();
    const createdAt = now.toISOString();
    const paymentDeadline = new Date(
      now.getTime() + STUDIO.paymentHoldHours * 60 * 60 * 1000
    ).toISOString();
    const totalAmount = RATE_TIERS[tier].pricePerHour * durationHours;

    const res = await db.execute({
      sql: `
        INSERT INTO bookings (
          reference_code, client_name, client_phone, client_fb, purpose, tier,
          booking_date, start_time, duration_hours, total_amount, status,
          payment_ref_no, payment_screenshot, notes, created_at, payment_deadline
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING_PAYMENT', NULL, NULL, ?, ?, ?)
      `,
      args: [
        referenceCode,
        clientName,
        clientPhone,
        clientFb,
        validPurpose,
        tier,
        bookingDate,
        startTime,
        durationHours,
        totalAmount,
        notes,
        createdAt,
        paymentDeadline,
      ],
    });

    const booking = await getBookingById(Number(res.lastInsertRowid), db);
    return NextResponse.json({ booking }, { status: 201 });
  } catch (err) {
    console.error("Create booking error:", err);
    return NextResponse.json(
      { error: "Unable to create booking right now. Please try again." },
      { status: 500 }
    );
  }
}
