import { NextRequest, NextResponse } from "next/server";
import { getPublicScheduleForMonth } from "@/lib/db";
import { getManilaTodayISO } from "@/lib/time";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const todayISO = getManilaTodayISO();
  const month = searchParams.get("month") || todayISO.slice(0, 7);

  if (!/^\d{4}-\d{2}$/.test(month)) {
    return NextResponse.json(
      { error: "Invalid month parameter. Expected YYYY-MM." },
      { status: 400 }
    );
  }

  try {
    const items = await getPublicScheduleForMonth(month);
    return NextResponse.json({
      month,
      todayISO,
      items,
    });
  } catch (err) {
    console.error("Schedule month error:", err);
    return NextResponse.json(
      { error: "Failed to load studio schedule." },
      { status: 500 }
    );
  }
}
