import { OvertimeOffsetRecord } from "@/types";
import { toIso } from "@/utils/formatters";
import { getDb, withTransaction } from "./client";

export async function listOvertimeOffsets() {
  const db = await getDb();
  return db.getAllAsync<OvertimeOffsetRecord>(
    "SELECT * FROM overtime_offsets ORDER BY created_at DESC",
  );
}

export async function addOvertimeOffset(payload: {
  targetDate: string;
  sourceYear: number;
  appliedSeconds: number;
  note?: string;
}) {
  await withTransaction(async (db) => {
    await db.runAsync(
      `INSERT INTO overtime_offsets (target_date, source_year, applied_seconds, note, created_at)
       VALUES (?, ?, ?, ?, ?)`,
      [payload.targetDate, payload.sourceYear, payload.appliedSeconds, payload.note ?? null, toIso(new Date())],
    );
  });
}
