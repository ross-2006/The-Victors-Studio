import { NextRequest, NextResponse } from "next/server";
import {
  expireOverdueBookings,
  getBookingById,
  getBookingByRef,
  getDb,
} from "@/lib/db";
import { saveUploadedImage } from "@/lib/uploads";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ ref: string }> }
) {
  const { ref } = await context.params;
  const normalizedRef = decodeURIComponent(ref).trim().toUpperCase();

  try {
    const db = await getDb();
    await expireOverdueBookings(db);

    const existing = await getBookingByRef(normalizedRef, db);
    if (!existing) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }

    if (existing.status === "EXPIRED" || existing.status === "CANCELLED") {
      return NextResponse.json(
        { error: "Cannot upload receipt for an expired or cancelled booking." },
        { status: 400 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json(
        { error: "Please select a screenshot image to upload." },
        { status: 400 }
      );
    }

    const { url } = await saveUploadedImage(file, "receipts", existing.reference_code);

    await db.execute({
      sql: "UPDATE bookings SET payment_screenshot = ? WHERE id = ?",
      args: [url, existing.id],
    });

    const updated = await getBookingById(existing.id, db);
    return NextResponse.json({ booking: updated }, { status: 200 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to upload payment screenshot.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
