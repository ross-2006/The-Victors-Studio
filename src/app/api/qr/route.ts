import { NextResponse } from "next/server";
import { getQrSettings } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const qr = await getQrSettings();
    return NextResponse.json(qr);
  } catch (err) {
    console.error("Get QR settings error:", err);
    return NextResponse.json({ gcashQrUrl: null, bdoQrUrl: null });
  }
}
