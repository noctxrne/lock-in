import { DayCreditRecord } from "@/types";
import { toIso } from "@/utils/formatters";
import { getDb, withTransaction } from "./client";

export async function listWorkFromHomeDays() {
  const db = await getDb();
  return db.getAllAsync<DayCreditRecord>("SELECT * FROM work_from_home_days ORDER BY date DESC");
}

export async function listWorkFromHomeDaysByMonth(monthKey: string) {
  const db = await getDb();
  return db.getAllAsync<DayCreditRecord>(
    "SELECT * FROM work_from_home_days WHERE date >= ? AND date <= ? ORDER BY date DESC",
    [`${monthKey}-01`, `${monthKey}-31`],
  );
}

export async function listWorkFromHomeDaysByYear(year: number) {
  const db = await getDb();
  return db.getAllAsync<DayCreditRecord>(
    "SELECT * FROM work_from_home_days WHERE date >= ? AND date <= ? ORDER BY date DESC",
    [`${year}-01-01`, `${year}-12-31`],
  );
}

export async function getWorkFromHomeByDate(date: string) {
  const db = await getDb();
  return db.getFirstAsync<DayCreditRecord>("SELECT * FROM work_from_home_days WHERE date = ?", [date]);
}

export async function markWorkFromHome(date: string) {
  await withTransaction(async (db) => {
    await db.runAsync(
      "INSERT OR IGNORE INTO work_from_home_days (date, created_at) VALUES (?, ?)",
      [date, toIso(new Date())],
    );
  });
}

export async function unmarkWorkFromHome(date: string) {
  await withTransaction(async (db) => {
    await db.runAsync("DELETE FROM work_from_home_days WHERE date = ?", [date]);
  });
}
