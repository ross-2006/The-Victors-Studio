import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { DEFAULT_HERO_SLIDES } from "@/lib/constants";
import { resetHeroSlide, updateHeroSlide } from "@/lib/db";
import { saveUploadedImage } from "@/lib/uploads";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const index = Number(formData.get("index"));
    const tag = formData.get("tag")
      ? String(formData.get("tag")).trim().slice(0, 40)
      : undefined;
    const caption = formData.get("caption")
      ? String(formData.get("caption")).trim().slice(0, 120)
      : undefined;
    const file = formData.get("file");

    if (!Number.isInteger(index) || index < 0 || index >= DEFAULT_HERO_SLIDES.length) {
      return NextResponse.json({ error: "Invalid slide slot." }, { status: 400 });
    }

    let uploadedUrl: string | undefined;
    if (file instanceof File && file.size > 0) {
      const saved = await saveUploadedImage(file, "hero", `slide-${index + 1}`);
      uploadedUrl = saved.url;
    }

    const slides = await updateHeroSlide(index, {
      ...(uploadedUrl ? { src: uploadedUrl } : {}),
      ...(tag ? { tag } : {}),
      ...(caption ? { caption } : {}),
    });

    return NextResponse.json({ slides });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update hero photo.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const index = Number(searchParams.get("index"));
  if (!Number.isInteger(index) || index < 0 || index >= DEFAULT_HERO_SLIDES.length) {
    return NextResponse.json({ error: "Invalid slide slot." }, { status: 400 });
  }

  const slides = await resetHeroSlide(index);
  return NextResponse.json({ slides });
}
