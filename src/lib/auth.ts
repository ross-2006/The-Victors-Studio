import crypto from "node:crypto";
import { cookies } from "next/headers";
import { getEnv } from "./env";

export const ADMIN_COOKIE_NAME = "tvs_admin_session";

function getPasscode(): string {
  return getEnv("ADMIN_PASSCODE") || "victors2026";
}

function getSecret(): string {
  return getEnv("ADMIN_SESSION_SECRET") || "tvs-iligan-studio-session-secret-2026";
}

export function verifyPasscode(input: string): boolean {
  const expected = Buffer.from(getPasscode(), "utf8");
  const provided = Buffer.from(input.trim(), "utf8");
  if (expected.length !== provided.length) return false;
  return crypto.timingSafeEqual(expected, provided);
}

export function createSessionToken(): string {
  const payload = `admin:${Date.now()}`;
  const sig = crypto.createHmac("sha256", getSecret()).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined): boolean {
  if (!token) return false;
  const lastDot = token.lastIndexOf(".");
  if (lastDot === -1) return false;
  const payload = token.slice(0, lastDot);
  const sig = token.slice(lastDot + 1);
  const expectedSig = crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("hex");

  const sigBuf = Buffer.from(sig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expectedBuf);
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}
