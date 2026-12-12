import crypto from "node:crypto";
import { getDb } from "./db";

const ALLOWED_MIME: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

// Keep comfortably under Vercel's 4.5 MB serverless body limit
const MAX_BYTES = 4 * 1024 * 1024;

export async function saveUploadedImage(
  file: File,
  folder: "receipts" | "qr" | "hero",
  prefix: string
): Promise<{ url: string; fileName: string }> {
  const mimeType = file.type.toLowerCase();
  const ext = ALLOWED_MIME[mimeType];
  if (!ext) {
    throw new Error("Please upload a JPG, PNG, or WEBP image.");
  }
  if (file.size > MAX_BYTES) {
    throw new Error("Image must be 4 MB or smaller.");
  }

  const arrayBuffer = await file.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);

  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32) || "img";
  const unique = crypto.randomBytes(4).toString("hex");
  const fileName = `${safePrefix}-${Date.now()}-${unique}${ext}`;

  const db = await getDb();
  await db.execute({
    sql: `
      INSERT INTO media_files (folder, file_name, mime_type, data, created_at)
      VALUES (?, ?, ?, ?, ?)
    `,
    args: [
      folder,
      fileName,
      mimeType === "image/jpg" ? "image/jpeg" : mimeType,
      bytes,
      new Date().toISOString(),
    ],
  });

  return {
    fileName,
    url: `/api/uploads/${folder}/${fileName}`,
  };
}

export async function getUploadedMedia(
  folder: string,
  fileName: string
): Promise<{ bytes: Uint8Array; mimeType: string } | null> {
  if (folder !== "receipts" && folder !== "qr" && folder !== "hero") return null;
  if (!/^[a-zA-Z0-9._-]+$/.test(fileName)) return null;

  const db = await getDb();
  const res = await db.execute({
    sql: "SELECT mime_type, data FROM media_files WHERE folder = ? AND file_name = ?",
    args: [folder, fileName],
  });

  const row = res.rows[0];
  if (!row || !row.data) return null;

  const raw = row.data;
  let bytes: Uint8Array;
  if (raw instanceof Uint8Array) {
    bytes = raw;
  } else if (raw instanceof ArrayBuffer) {
    bytes = new Uint8Array(raw);
  } else if (typeof raw === "string") {
    bytes = new Uint8Array(Buffer.from(raw, "base64"));
  } else {
    return null;
  }

  return {
    bytes,
    mimeType: String(row.mime_type || "image/jpeg"),
  };
}
