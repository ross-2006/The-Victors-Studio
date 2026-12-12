import { NextRequest, NextResponse } from "next/server";
import { getBusyIntervalsForDate } from "@/lib/db";
import { getManilaCurrentMinutes, getManilaTodayISO } from "@/lib/time";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const date = searchParams.get("date") || getManilaTodayISO();

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json(
      { error: "Invalid date parameter. Expected YYYY-MM-DD." },
      { status: 400 }
    );
  }

  try {
    const busyIntervals = await getBusyIntervalsForDate(date);
    return NextResponse.json({
      date,
      todayISO: getManilaTodayISO(),
      nowMinutes: getManilaCurrentMinutes(),
      busyIntervals,
    });
  } catch (err) {
    console.error("Availability error:", err);
    return NextResponse.json(
      { error: "Failed to load studio availability." },
      { status: 500 }
    );
  }
}
