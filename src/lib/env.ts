import { getCloudflareContext } from "@opennextjs/cloudflare";

type EnvKey =
  | "TURSO_DATABASE_URL"
  | "TURSO_AUTH_TOKEN"
  | "ADMIN_PASSCODE"
  | "ADMIN_SESSION_SECRET";

/**
 * Reads runtime variables/secrets reliably in BOTH Cloudflare Workers
 * (via getCloudflareContext().env) and local Node.js (via process.env).
 */
export function getEnv(key: EnvKey): string | undefined {
  try {
    const ctx = getCloudflareContext();
    const cfEnv = ctx?.env as Record<string, unknown> | undefined;
    const cfVal = cfEnv?.[key];
    if (typeof cfVal === "string" && cfVal.trim().length > 0) {
      return cfVal.trim();
    }
  } catch {
    // Not running inside Cloudflare Workers (e.g., local next dev / next build)
  }

  const nodeVal = process.env[key];
  if (typeof nodeVal === "string" && nodeVal.trim().length > 0) {
    return nodeVal.trim();
  }
  return undefined;
}
