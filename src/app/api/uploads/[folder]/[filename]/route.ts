import { NextRequest, NextResponse } from "next/server";
import { getUploadedMedia } from "@/lib/uploads";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ folder: string; filename: string }> }
) {
  const { folder, filename } = await context.params;
  const media = await getUploadedMedia(folder, filename);

  if (!media) {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }

  return new NextResponse(Buffer.from(media.bytes), {
    status: 200,
    headers: {
      "Content-Type": media.mimeType,
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
