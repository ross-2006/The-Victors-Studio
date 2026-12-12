import { NextRequest, NextResponse } from "next/server";
import {
  expireOverdueBookings,
  getBookingById,
  getBookingByRef,
  getDb,
} from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ ref: string }> }
) {
  const { ref } = await context.params;
  const normalizedRef = decodeURIComponent(ref).trim().toUpperCase();

  if (!normalizedRef) {
    return NextResponse.json({ error: "Reference ID is required." }, { status: 400 });
  }

  try {
    const db = await getDb();
    await expireOverdueBookings(db);

    const booking = await getBookingByRef(normalizedRef, db);
    if (!booking) {
      return NextResponse.json(
        { error: "No booking found with that Reference ID." },
        { status: 404 }
      );
    }

    return NextResponse.json({ booking });
  } catch (err) {
    console.error("Get booking error:", err);
    return NextResponse.json({ error: "Failed to fetch booking." }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ ref: string }> }
) {
  const { ref } = await context.params;
  const normalizedRef = decodeURIComponent(ref).trim().toUpperCase();

  try {
    const body = await request.json();
    const paymentRefNo = String(body.payment_ref_no ?? "").trim().slice(0, 80);

    if (!paymentRefNo || paymentRefNo.length < 4) {
      return NextResponse.json(
        { error: "Please enter a valid GCash or BDO reference number." },
        { status: 400 }
      );
    }

    const db = await getDb();
    await expireOverdueBookings(db);

    const existing = await getBookingByRef(normalizedRef, db);
    if (!existing) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }

    if (existing.status !== "PENDING_PAYMENT") {
      return NextResponse.json(
        {
          error: `Cannot update payment reference because this booking is already ${existing.status
            .toLowerCase()
            .replace("_", " ")}.`,
        },
        { status: 400 }
      );
    }

    await db.execute({
      sql: "UPDATE bookings SET payment_ref_no = ? WHERE id = ?",
      args: [paymentRefNo, existing.id],
    });

    const updated = await getBookingById(existing.id, db);
    return NextResponse.json({ booking: updated });
  } catch (err) {
    console.error("Update payment ref error:", err);
    return NextResponse.json(
      { error: "Failed to save payment reference number." },
      { status: 500 }
    );
  }
}
