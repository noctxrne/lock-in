import { DayNoteRecord } from "@/types";
import { toIso } from "@/utils/formatters";
import { getDb, withTransaction } from "./client";

export async function listDayNotesByMonth(monthKey: string) {
  const db = await getDb();
  return db.getAllAsync<DayNoteRecord>(
    "SELECT * FROM day_notes WHERE date >= ? AND date <= ? ORDER BY date DESC",
    [`${monthKey}-01`, `${monthKey}-31`],
  );
}

export async function getDayNoteByDate(date: string) {
  const db = await getDb();
  return db.getFirstAsync<DayNoteRecord>("SELECT * FROM day_notes WHERE date = ?", [date]);
}

export async function saveDayNote(date: string, note: string) {
  const normalized = note.trim();
  const nowIso = toIso(new Date());

  await withTransaction(async (db) => {
    if (!normalized) {
      await db.runAsync("DELETE FROM day_notes WHERE date = ?", [date]);
      return;
    }

    await db.runAsync(
      `INSERT INTO day_notes (date, note, created_at, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(date) DO UPDATE SET note = excluded.note, updated_at = excluded.updated_at`,
      [date, normalized, nowIso, nowIso],
    );
  });
}
