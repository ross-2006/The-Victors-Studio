import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { BlockedSlotRow, getAllBlockedSlots, getDb } from "@/lib/db";
import { addDaysToDateISO, timeToMinutes } from "@/lib/time";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const blockedSlots = await getAllBlockedSlots();
  return NextResponse.json({ blockedSlots });
}

export async function POST(request: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const blockDate = String(body.block_date ?? "").trim();
    const startTime = String(body.start_time ?? "").trim();
    const endTime = String(body.end_time ?? "").trim();
    const reason = String(body.reason ?? "").trim().slice(0, 120);
    const repeatWeeks = Math.min(8, Math.max(1, Number(body.repeat_weeks ?? 1) || 1));

    if (!/^\d{4}-\d{2}-\d{2}$/.test(blockDate)) {
      return NextResponse.json({ error: "Valid date is required." }, { status: 400 });
    }
    if (!/^\d{2}:\d{2}$/.test(startTime) || !/^\d{2}:\d{2}$/.test(endTime)) {
      return NextResponse.json(
        { error: "Valid start and end times are required." },
        { status: 400 }
      );
    }
    if (timeToMinutes(endTime) <= timeToMinutes(startTime)) {
      return NextResponse.json(
        { error: "End time must be after start time." },
        { status: 400 }
      );
    }
    if (!reason) {
      return NextResponse.json(
        { error: "Please enter a reason (e.g., DanzKids Class)." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const createdAt = new Date().toISOString();
    const createdSlots: BlockedSlotRow[] = [];

    for (let w = 0; w < repeatWeeks; w++) {
      const targetDate = addDaysToDateISO(blockDate, w * 7);
      const info = await db.execute({
        sql: `
          INSERT INTO blocked_slots (block_date, start_time, end_time, reason, created_at)
          VALUES (?, ?, ?, ?, ?)
        `,
        args: [targetDate, startTime, endTime, reason, createdAt],
      });
      createdSlots.push({
        id: Number(info.lastInsertRowid),
        block_date: targetDate,
        start_time: startTime,
        end_time: endTime,
        reason,
        created_at: createdAt,
      });
    }

    return NextResponse.json(
      { blockedSlot: createdSlots[0], blockedSlots: createdSlots },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create blocked slot error:", err);
    return NextResponse.json(
      { error: "Failed to create blocked slot." },
      { status: 500 }
    );
  }
}
