import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import {
  expireOverdueBookings,
  getAllBlockedSlots,
  getAllBookings,
  getDb,
  getHeroSlides,
  getQrSettings,
} from "@/lib/db";
import { RATE_TIERS } from "@/lib/constants";
import { computeEndTime, formatTime12h, getManilaTodayISO } from "@/lib/time";

export const dynamic = "force-dynamic";

function csvEscape(value: string | number | null | undefined): string {
  const str = value == null ? "" : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(request: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const format = (searchParams.get("format") || "csv").toLowerCase();
  const todayISO = getManilaTodayISO();

  try {
    const db = await getDb();
    await expireOverdueBookings(db);

    const [bookings, blockedSlots, qrSettings, heroSlides] = await Promise.all([
      getAllBookings(db),
      getAllBlockedSlots(db),
      getQrSettings(db),
      getHeroSlides(db),
    ]);

    if (format === "json") {
      const payload = {
        studio: "The Victors Studio",
        exportedAt: new Date().toISOString(),
        counts: {
          bookings: bookings.length,
          blockedSlots: blockedSlots.length,
        },
        bookings,
        blockedSlots,
        qrSettings,
        heroSlides,
      };

      return new NextResponse(JSON.stringify(payload, null, 2), {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="victors-studio-backup-${todayISO}.json"`,
          "Cache-Control": "no-store",
        },
      });
    }

    // CSV export (UTF-8 BOM so Microsoft Excel renders ₱ and Filipino names cleanly)
    const headers = [
      "Reference ID",
      "Status",
      "Booking Date",
      "Start Time",
      "End Time",
      "Duration (Hrs)",
      "Tier",
      "Purpose",
      "Total (PHP)",
      "Client Name",
      "Mobile Number",
      "Facebook / Messenger",
      "Payment Ref #",
      "Receipt Uploaded",
      "Notes",
      "Created At",
      "Payment Deadline",
    ];

    const lines: string[] = [headers.map(csvEscape).join(",")];

    for (const b of bookings) {
      const endTime = computeEndTime(b.start_time, b.duration_hours);
      lines.push(
        [
          b.reference_code,
          b.status,
          b.booking_date,
          formatTime12h(b.start_time),
          formatTime12h(endTime),
          b.duration_hours,
          RATE_TIERS[b.tier]?.shortName ?? b.tier,
          b.purpose,
          b.total_amount,
          b.client_name,
          b.client_phone,
          b.client_fb,
          b.payment_ref_no ?? "",
          b.payment_screenshot ? "Yes" : "No",
          b.notes ?? "",
          b.created_at,
          b.payment_deadline,
        ]
          .map(csvEscape)
          .join(",")
      );
    }

    if (blockedSlots.length > 0) {
      lines.push("");
      lines.push(
        ["BLOCKED STUDIO SLOTS", "Date", "Start Time", "End Time", "Reason"]
          .map(csvEscape)
          .join(",")
      );
      for (const bl of blockedSlots) {
        lines.push(
          [
            "BLOCKED",
            bl.block_date,
            formatTime12h(bl.start_time),
            formatTime12h(bl.end_time),
            bl.reason,
          ]
            .map(csvEscape)
            .join(",")
        );
      }
    }

    const csvContent = `\uFEFF${lines.join("\r\n")}`;

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="victors-studio-bookings-${todayISO}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("Admin export error:", err);
    return NextResponse.json(
      { error: "Failed to generate backup export." },
      { status: 500 }
    );
  }
}
