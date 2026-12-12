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
import { getManilaTodayISO } from "@/lib/time";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const db = await getDb();
    const expiredCount = await expireOverdueBookings(db);

    const { searchParams } = new URL(request.url);
    const statusFilter = searchParams.get("status");

    const [allBookings, blockedSlots, qrSettings, heroSlides] = await Promise.all([
      getAllBookings(db),
      getAllBlockedSlots(db),
      getQrSettings(db),
      getHeroSlides(db),
    ]);

    const todayISO = getManilaTodayISO();
    const currentMonthPrefix = todayISO.slice(0, 7);

    const pendingCount = allBookings.filter((b) => b.status === "PENDING_PAYMENT").length;
    const todayConfirmedCount = allBookings.filter(
      (b) => b.status === "CONFIRMED" && b.booking_date === todayISO
    ).length;
    const monthlyConfirmedRevenue = allBookings
      .filter(
        (b) =>
          b.status === "CONFIRMED" && b.booking_date.startsWith(currentMonthPrefix)
      )
      .reduce((sum, b) => sum + b.total_amount, 0);

    const bookings =
      statusFilter && statusFilter !== "ALL"
        ? allBookings.filter((b) => b.status === statusFilter)
        : allBookings;

    return NextResponse.json({
      bookings,
      blockedSlots,
      qrSettings,
      heroSlides,
      metrics: {
        pendingCount,
        todayConfirmedCount,
        monthlyConfirmedRevenue,
        totalCount: allBookings.length,
        expiredJustNow: expiredCount,
      },
      countsByStatus: {
        ALL: allBookings.length,
        PENDING_PAYMENT: pendingCount,
        CONFIRMED: allBookings.filter((b) => b.status === "CONFIRMED").length,
        EXPIRED: allBookings.filter((b) => b.status === "EXPIRED").length,
        CANCELLED: allBookings.filter((b) => b.status === "CANCELLED").length,
      },
    });
  } catch (err) {
    console.error("Admin fetch bookings error:", err);
    const detail = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { error: `Failed to load admin dashboard data: ${detail}` },
      { status: 500 }
    );
  }
}
