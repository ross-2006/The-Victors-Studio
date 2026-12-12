import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { setQrSetting } from "@/lib/db";
import { saveUploadedImage } from "@/lib/uploads";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const provider = String(formData.get("provider") ?? "").toLowerCase();
    const file = formData.get("file");

    if (provider !== "gcash" && provider !== "bdo") {
      return NextResponse.json(
        { error: "Provider must be 'gcash' or 'bdo'." },
        { status: 400 }
      );
    }

    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json(
        { error: "Please choose a QR image file." },
        { status: 400 }
      );
    }

    const { url } = await saveUploadedImage(file, "qr", `${provider}-qr`);
    const qrSettings = await setQrSetting(provider, url);

    return NextResponse.json({ qrSettings });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to upload QR code.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const provider = String(searchParams.get("provider") ?? "").toLowerCase();
  if (provider !== "gcash" && provider !== "bdo") {
    return NextResponse.json(
      { error: "Provider must be 'gcash' or 'bdo'." },
      { status: 400 }
    );
  }

  const qrSettings = await setQrSetting(provider, null);
  return NextResponse.json({ qrSettings });
}
