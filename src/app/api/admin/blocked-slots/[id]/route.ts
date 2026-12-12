import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const slotId = Number(id);
  if (!Number.isInteger(slotId) || slotId <= 0) {
    return NextResponse.json({ error: "Invalid slot ID." }, { status: 400 });
  }

  const db = await getDb();
  const result = await db.execute({
    sql: "DELETE FROM blocked_slots WHERE id = ?",
    args: [slotId],
  });
  if (Number(result.rowsAffected ?? 0) === 0) {
    return NextResponse.json({ error: "Blocked slot not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
