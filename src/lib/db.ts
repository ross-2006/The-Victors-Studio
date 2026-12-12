import crypto from "node:crypto";
import { createClient as createWebClient, Client, Row } from "@libsql/client/web";
import { getEnv } from "./env";
import {
  BookingStatus,
  DEFAULT_HERO_SLIDES,
  HeroSlide,
  RATE_TIERS,
  RateTier,
  STUDIO,
} from "./constants";
import {
  addDaysToDateISO,
  computeEndTime,
  getManilaTodayISO,
  rangesOverlap,
  timeToMinutes,
} from "./time";

export interface BookingRow {
  id: number;
  reference_code: string;
  client_name: string;
  client_phone: string;
  client_fb: string;
  purpose: string;
  tier: RateTier;
  booking_date: string;
  start_time: string;
  duration_hours: number;
  total_amount: number;
  status: BookingStatus;
  payment_ref_no: string | null;
  payment_screenshot: string | null;
  notes: string | null;
  created_at: string;
  payment_deadline: string;
}

export interface BlockedSlotRow {
  id: number;
  block_date: string;
  start_time: string;
  end_time: string;
  reason: string;
  created_at: string;
}

export interface QrSettings {
  gcashQrUrl: string | null;
  bdoQrUrl: string | null;
}

const globalForDb = globalThis as unknown as {
  __tvsLocalClient?: Client;
  __tvsLocalReady?: Promise<Client>;
  __tvsRemoteSchemaReady?: boolean;
};

function mapBookingRow(row: Row): BookingRow {
  return {
    id: Number(row.id),
    reference_code: String(row.reference_code),
    client_name: String(row.client_name),
    client_phone: String(row.client_phone),
    client_fb: String(row.client_fb),
    purpose: String(row.purpose),
    tier: String(row.tier) as RateTier,
    booking_date: String(row.booking_date),
    start_time: String(row.start_time),
    duration_hours: Number(row.duration_hours),
    total_amount: Number(row.total_amount),
    status: String(row.status) as BookingStatus,
    payment_ref_no: row.payment_ref_no == null ? null : String(row.payment_ref_no),
    payment_screenshot:
      row.payment_screenshot == null ? null : String(row.payment_screenshot),
    notes: row.notes == null ? null : String(row.notes),
    created_at: String(row.created_at),
    payment_deadline: String(row.payment_deadline),
  };
}

function mapBlockedSlotRow(row: Row): BlockedSlotRow {
  return {
    id: Number(row.id),
    block_date: String(row.block_date),
    start_time: String(row.start_time),
    end_time: String(row.end_time),
    reason: String(row.reason),
    created_at: String(row.created_at),
  };
}

async function createLibsqlClient(): Promise<Client> {
  const remoteUrl = getEnv("TURSO_DATABASE_URL");
  const authToken = getEnv("TURSO_AUTH_TOKEN");

  if (remoteUrl) {
    // Use stateless HTTPS fetch for Turso so Cloudflare Workers never hit cross-request WebSocket I/O issues
    const httpUrl = remoteUrl.startsWith("libsql://")
      ? remoteUrl.replace(/^libsql:\/\//, "https://")
      : remoteUrl;

    return createWebClient({
      url: httpUrl,
      authToken: authToken || undefined,
    });
  }

  const isCloudflareWorker =
    typeof (globalThis as Record<string, unknown>).WebSocketPair !== "undefined" ||
    process.env.CF_PAGES === "1" ||
    process.env.WORKERS_CI === "1";

  if (isCloudflareWorker || process.env.VERCEL === "1") {
    throw new Error(
      "TURSO_DATABASE_URL is not configured. Add TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in your Cloudflare Workers Variables & Secrets."
    );
  }

  // Local development only: lazy-load Node SQLite so Cloudflare bundler never pulls native binaries
  const [{ default: fs }, { default: path }, libsqlNode] = await Promise.all([
    import(/* webpackIgnore: true */ "node:fs"),
    import(/* webpackIgnore: true */ "node:path"),
    import(/* webpackIgnore: true */ "@libsql/client"),
  ]);

  const dataDir = path.join(process.cwd(), "data");
  fs.mkdirSync(dataDir, { recursive: true });
  return libsqlNode.createClient({
    url: "file:data/victors-studio.db",
  });
}

async function initSchema(client: Client) {
  await client.batch(
    [
      `CREATE TABLE IF NOT EXISTS bookings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        reference_code TEXT NOT NULL UNIQUE,
        client_name TEXT NOT NULL,
        client_phone TEXT NOT NULL,
        client_fb TEXT NOT NULL,
        purpose TEXT NOT NULL,
        tier TEXT NOT NULL CHECK (tier IN ('NON_AC', 'WITH_AC')),
        booking_date TEXT NOT NULL,
        start_time TEXT NOT NULL,
        duration_hours INTEGER NOT NULL,
        total_amount INTEGER NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('PENDING_PAYMENT', 'CONFIRMED', 'CANCELLED', 'EXPIRED')),
        payment_ref_no TEXT,
        payment_screenshot TEXT,
        notes TEXT,
        created_at TEXT NOT NULL,
        payment_deadline TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_bookings_date_status ON bookings (booking_date, status)`,
      `CREATE INDEX IF NOT EXISTS idx_bookings_ref ON bookings (reference_code)`,
      `CREATE TABLE IF NOT EXISTS blocked_slots (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        block_date TEXT NOT NULL,
        start_time TEXT NOT NULL,
        end_time TEXT NOT NULL,
        reason TEXT NOT NULL,
        created_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_blocked_slots_date ON blocked_slots (block_date)`,
      `CREATE TABLE IF NOT EXISTS studio_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS media_files (
        folder TEXT NOT NULL,
        file_name TEXT NOT NULL,
        mime_type TEXT NOT NULL,
        data BLOB NOT NULL,
        created_at TEXT NOT NULL,
        PRIMARY KEY (folder, file_name)
      )`,
    ],
    "write"
  );

  // Safe migration for any pre-existing SQLite DB missing payment_screenshot
  const colsRes = await client.execute("PRAGMA table_info(bookings)");
  const hasScreenshot = colsRes.rows.some((r) => String(r.name) === "payment_screenshot");
  if (!hasScreenshot) {
    await client.execute("ALTER TABLE bookings ADD COLUMN payment_screenshot TEXT");
  }

  // Clean up any duplicate blocked_slots created by concurrent cold-start seeding
  await client.execute(`
    DELETE FROM blocked_slots
    WHERE id NOT IN (
      SELECT MIN(id)
      FROM blocked_slots
      GROUP BY block_date, start_time, end_time, reason
    )
  `);
}

async function seedIfEmpty(client: Client) {
  // Atomic seed lock so concurrent cold-start requests never duplicate seed rows
  const lockRes = await client.execute({
    sql: `
      INSERT OR IGNORE INTO studio_settings (key, value, updated_at)
      VALUES ('seeded_v1', '1', ?)
    `,
    args: [new Date().toISOString()],
  });
  if (Number(lockRes.rowsAffected ?? 0) === 0) return;

  const bRes = await client.execute("SELECT COUNT(*) AS count FROM bookings");
  const blRes = await client.execute("SELECT COUNT(*) AS count FROM blocked_slots");
  const bookingCount = Number(bRes.rows[0]?.count ?? 0);
  const blockedCount = Number(blRes.rows[0]?.count ?? 0);

  if (bookingCount > 0 || blockedCount > 0) return;

  const today = getManilaTodayISO();
  const tomorrow = addDaysToDateISO(today, 1);
  const inTwoDays = addDaysToDateISO(today, 2);
  const now = new Date();

  const createdEarlier = new Date(now.getTime() - 45 * 60 * 1000).toISOString();
  const activeDeadline = new Date(
    now.getTime() + (STUDIO.paymentHoldHours * 60 - 45) * 60 * 1000
  ).toISOString();
  const confirmedCreated = new Date(now.getTime() - 6 * 60 * 60 * 1000).toISOString();
  const confirmedDeadline = new Date(now.getTime() - 2 * 60 * 60 * 1000).toISOString();

  const insertSql = `
    INSERT OR IGNORE INTO bookings (
      reference_code, client_name, client_phone, client_fb, purpose, tier,
      booking_date, start_time, duration_hours, total_amount, status,
      payment_ref_no, payment_screenshot, notes, created_at, payment_deadline
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  await client.batch(
    [
      {
        sql: insertSql,
        args: [
          "TVS-26-1042",
          "Kyla Mendoza",
          "0917 442 8910",
          "Kyla Mendoza",
          "Dance Rehearsal",
          "WITH_AC",
          today,
          "15:00",
          2,
          RATE_TIERS.WITH_AC.pricePerHour * 2,
          "CONFIRMED",
          "GCASH-804921773",
          null,
          "6 dancers, bringing tripod for choreo video.",
          confirmedCreated,
          confirmedDeadline,
        ],
      },
      {
        sql: insertSql,
        args: [
          "TVS-26-1048",
          "Marco Villanueva",
          "0954 319 6620",
          "Marco V. Pageantry",
          "Pageant Training",
          "NON_AC",
          tomorrow,
          "17:00",
          3,
          RATE_TIERS.NON_AC.pricePerHour * 3,
          "PENDING_PAYMENT",
          "BDO-55910284",
          null,
          "Pasarela & Q&A walk practice.",
          createdEarlier,
          activeDeadline,
        ],
      },
      {
        sql: insertSql,
        args: [
          "TVS-26-1051",
          "Aries Entertainment PH",
          "0917 889 2314",
          "Aries Entertainment PH",
          "Content Shoot",
          "WITH_AC",
          inTwoDays,
          "18:00",
          2,
          RATE_TIERS.WITH_AC.pricePerHour * 2,
          "CONFIRMED",
          "GCASH-771294008",
          null,
          "Regular weekly practice & reel filming.",
          confirmedCreated,
          confirmedDeadline,
        ],
      },
      {
        sql: `
          INSERT INTO blocked_slots (block_date, start_time, end_time, reason, created_at)
          VALUES (?, ?, ?, ?, ?)
        `,
        args: [
          tomorrow,
          "10:00",
          "12:00",
          "DanzKids & DanzTeens Studio Class",
          confirmedCreated,
        ],
      },
    ],
    "write"
  );
}

export async function getDb(): Promise<Client> {
  const remoteUrl = getEnv("TURSO_DATABASE_URL");

  // Remote Turso (Cloudflare Workers / serverless): always create a fresh
  // stateless HTTP client per request so we never share I/O objects across requests.
  if (remoteUrl) {
    const client = await createLibsqlClient();
    if (!globalForDb.__tvsRemoteSchemaReady) {
      await initSchema(client);
      await seedIfEmpty(client);
      globalForDb.__tvsRemoteSchemaReady = true;
    }
    return client;
  }

  // Local Node development (file:data/victors-studio.db)
  if (!globalForDb.__tvsLocalReady) {
    globalForDb.__tvsLocalReady = (async () => {
      const client = globalForDb.__tvsLocalClient ?? (await createLibsqlClient());
      globalForDb.__tvsLocalClient = client;
      await initSchema(client);
      await seedIfEmpty(client);
      return client;
    })().catch((err) => {
      globalForDb.__tvsLocalReady = undefined;
      throw err;
    });
  }
  return globalForDb.__tvsLocalReady;
}

export async function expireOverdueBookings(db?: Client): Promise<number> {
  const client = db ?? (await getDb());
  const nowISO = new Date().toISOString();
  const res = await client.execute({
    sql: `
      UPDATE bookings
      SET status = 'EXPIRED'
      WHERE status = 'PENDING_PAYMENT' AND payment_deadline <= ?
    `,
    args: [nowISO],
  });
  return Number(res.rowsAffected ?? 0);
}

export async function generateReferenceCode(db?: Client): Promise<string> {
  const client = db ?? (await getDb());
  const yearShort = new Date().getFullYear().toString().slice(-2);

  for (let i = 0; i < 20; i++) {
    const num = crypto.randomInt(1000, 9999);
    const code = `TVS-${yearShort}-${num}`;
    const existing = await client.execute({
      sql: "SELECT 1 FROM bookings WHERE reference_code = ?",
      args: [code],
    });
    if (existing.rows.length === 0) {
      return code;
    }
  }
  const fallback = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `TVS-${yearShort}-${fallback}`;
}

export async function getBookingById(id: number, db?: Client): Promise<BookingRow | null> {
  const client = db ?? (await getDb());
  const res = await client.execute({
    sql: "SELECT * FROM bookings WHERE id = ?",
    args: [id],
  });
  return res.rows[0] ? mapBookingRow(res.rows[0]) : null;
}

export async function getBookingByRef(ref: string, db?: Client): Promise<BookingRow | null> {
  const client = db ?? (await getDb());
  const res = await client.execute({
    sql: "SELECT * FROM bookings WHERE UPPER(reference_code) = ?",
    args: [ref.trim().toUpperCase()],
  });
  return res.rows[0] ? mapBookingRow(res.rows[0]) : null;
}

export async function getAllBookings(db?: Client): Promise<BookingRow[]> {
  const client = db ?? (await getDb());
  const res = await client.execute(`
    SELECT * FROM bookings
    ORDER BY
      CASE status
        WHEN 'PENDING_PAYMENT' THEN 0
        WHEN 'CONFIRMED' THEN 1
        WHEN 'EXPIRED' THEN 2
        WHEN 'CANCELLED' THEN 3
      END,
      booking_date ASC,
      start_time ASC
  `);
  return res.rows.map(mapBookingRow);
}

export async function getAllBlockedSlots(db?: Client): Promise<BlockedSlotRow[]> {
  const client = db ?? (await getDb());
  const res = await client.execute(
    "SELECT * FROM blocked_slots ORDER BY block_date ASC, start_time ASC"
  );
  return res.rows.map(mapBlockedSlotRow);
}

export async function getQrSettings(db?: Client): Promise<QrSettings> {
  const client = db ?? (await getDb());
  const res = await client.execute(
    "SELECT key, value FROM studio_settings WHERE key IN ('gcash_qr_url', 'bdo_qr_url')"
  );
  const map = new Map(res.rows.map((r) => [String(r.key), String(r.value)]));
  return {
    gcashQrUrl: map.get("gcash_qr_url") || null,
    bdoQrUrl: map.get("bdo_qr_url") || null,
  };
}

export async function setQrSetting(
  provider: "gcash" | "bdo",
  url: string | null,
  db?: Client
): Promise<QrSettings> {
  const client = db ?? (await getDb());
  const key = provider === "gcash" ? "gcash_qr_url" : "bdo_qr_url";
  if (!url) {
    await client.execute({
      sql: "DELETE FROM studio_settings WHERE key = ?",
      args: [key],
    });
  } else {
    await client.execute({
      sql: `
        INSERT INTO studio_settings (key, value, updated_at)
        VALUES (?, ?, ?)
        ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
      `,
      args: [key, url, new Date().toISOString()],
    });
  }
  return getQrSettings(client);
}

export async function getHeroSlides(db?: Client): Promise<HeroSlide[]> {
  const client = db ?? (await getDb());
  const res = await client.execute(
    "SELECT value FROM studio_settings WHERE key = 'hero_slides'"
  );
  const row = res.rows[0];
  if (!row) return DEFAULT_HERO_SLIDES.map((s) => ({ ...s }));

  try {
    const parsed = JSON.parse(String(row.value)) as Partial<HeroSlide>[];
    if (!Array.isArray(parsed)) return DEFAULT_HERO_SLIDES.map((s) => ({ ...s }));
    return DEFAULT_HERO_SLIDES.map((def, idx) => {
      const custom = parsed[idx];
      return {
        src: custom?.src || def.src,
        tag: custom?.tag || def.tag,
        caption: custom?.caption || def.caption,
      };
    });
  } catch {
    return DEFAULT_HERO_SLIDES.map((s) => ({ ...s }));
  }
}

export async function updateHeroSlide(
  index: number,
  patch: Partial<HeroSlide>,
  db?: Client
): Promise<HeroSlide[]> {
  const client = db ?? (await getDb());
  const slides = await getHeroSlides(client);
  if (index < 0 || index >= slides.length) {
    throw new Error("Invalid slide index.");
  }
  slides[index] = {
    src: patch.src ?? slides[index].src,
    tag: patch.tag?.trim() || slides[index].tag,
    caption: patch.caption?.trim() || slides[index].caption,
  };

  await client.execute({
    sql: `
      INSERT INTO studio_settings (key, value, updated_at)
      VALUES ('hero_slides', ?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
    `,
    args: [JSON.stringify(slides), new Date().toISOString()],
  });

  return slides;
}

export async function resetHeroSlide(
  index: number,
  db?: Client
): Promise<HeroSlide[]> {
  const client = db ?? (await getDb());
  const slides = await getHeroSlides(client);
  if (index < 0 || index >= slides.length) {
    throw new Error("Invalid slide index.");
  }
  slides[index] = { ...DEFAULT_HERO_SLIDES[index] };

  await client.execute({
    sql: `
      INSERT INTO studio_settings (key, value, updated_at)
      VALUES ('hero_slides', ?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
    `,
    args: [JSON.stringify(slides), new Date().toISOString()],
  });

  return slides;
}

export async function getBusyIntervalsForDate(
  dateISO: string,
  excludeBookingId?: number
) {
  const client = await getDb();
  await expireOverdueBookings(client);

  const bookingsRes = excludeBookingId
    ? await client.execute({
        sql: `
          SELECT id, reference_code, start_time, duration_hours, status
          FROM bookings
          WHERE booking_date = ?
            AND status IN ('CONFIRMED', 'PENDING_PAYMENT')
            AND id != ?
          ORDER BY start_time ASC
        `,
        args: [dateISO, excludeBookingId],
      })
    : await client.execute({
        sql: `
          SELECT id, reference_code, start_time, duration_hours, status
          FROM bookings
          WHERE booking_date = ?
            AND status IN ('CONFIRMED', 'PENDING_PAYMENT')
          ORDER BY start_time ASC
        `,
        args: [dateISO],
      });

  const blocksRes = await client.execute({
    sql: `
      SELECT id, start_time, end_time, reason
      FROM blocked_slots
      WHERE block_date = ?
      ORDER BY start_time ASC
    `,
    args: [dateISO],
  });

  const intervals: Array<{
    startTime: string;
    endTime: string;
    startMinutes: number;
    endMinutes: number;
    source: "CONFIRMED" | "PENDING_PAYMENT" | "BLOCKED";
    reason?: string;
  }> = [];

  for (const row of bookingsRes.rows) {
    const startTime = String(row.start_time);
    const durationHours = Number(row.duration_hours);
    const startMinutes = timeToMinutes(startTime);
    const endMinutes = startMinutes + durationHours * 60;
    intervals.push({
      startTime,
      endTime: computeEndTime(startTime, durationHours),
      startMinutes,
      endMinutes,
      source: String(row.status) as "CONFIRMED" | "PENDING_PAYMENT",
    });
  }

  for (const row of blocksRes.rows) {
    const startTime = String(row.start_time);
    const endTime = String(row.end_time);
    intervals.push({
      startTime,
      endTime,
      startMinutes: timeToMinutes(startTime),
      endMinutes: timeToMinutes(endTime),
      source: "BLOCKED",
      reason: String(row.reason),
    });
  }

  return intervals;
}

export async function hasScheduleConflict(
  dateISO: string,
  startTime: string,
  durationHours: number,
  excludeBookingId?: number
): Promise<boolean> {
  const intervals = await getBusyIntervalsForDate(dateISO, excludeBookingId);
  const startMinutes = timeToMinutes(startTime);
  const endMinutes = startMinutes + durationHours * 60;

  return intervals.some((item) =>
    rangesOverlap(startMinutes, endMinutes, item.startMinutes, item.endMinutes)
  );
}

export async function getPublicScheduleForMonth(yearMonth: string) {
  const client = await getDb();
  await expireOverdueBookings(client);
  const likePattern = `${yearMonth}-%`;

  const bookingsRes = await client.execute({
    sql: `
      SELECT booking_date, start_time, duration_hours, status, tier
      FROM bookings
      WHERE booking_date LIKE ?
        AND status IN ('CONFIRMED', 'PENDING_PAYMENT')
      ORDER BY booking_date ASC, start_time ASC
    `,
    args: [likePattern],
  });

  const blocksRes = await client.execute({
    sql: `
      SELECT block_date, start_time, end_time, reason
      FROM blocked_slots
      WHERE block_date LIKE ?
      ORDER BY block_date ASC, start_time ASC
    `,
    args: [likePattern],
  });

  const items: Array<{
    date: string;
    startTime: string;
    endTime: string;
    source: "CONFIRMED" | "PENDING_PAYMENT" | "BLOCKED";
    label: string;
  }> = [];

  for (const row of bookingsRes.rows) {
    const status = String(row.status) as "CONFIRMED" | "PENDING_PAYMENT";
    const startTime = String(row.start_time);
    const durationHours = Number(row.duration_hours);
    items.push({
      date: String(row.booking_date),
      startTime,
      endTime: computeEndTime(startTime, durationHours),
      source: status,
      label: status === "CONFIRMED" ? "Booked Session" : "4-Hour Payment Hold",
    });
  }

  for (const row of blocksRes.rows) {
    items.push({
      date: String(row.block_date),
      startTime: String(row.start_time),
      endTime: String(row.end_time),
      source: "BLOCKED",
      label: String(row.reason),
    });
  }

  return items;
}
