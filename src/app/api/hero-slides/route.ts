import { NextResponse } from "next/server";
import { getHeroSlides } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const slides = await getHeroSlides();
    return NextResponse.json({ slides });
  } catch (err) {
    console.error("Get hero slides error:", err);
    return NextResponse.json({ error: "Failed to load hero slides." }, { status: 500 });
  }
}
