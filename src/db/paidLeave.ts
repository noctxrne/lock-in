import { DayCreditRecord, LeaveType } from "@/types";
import { toIso } from "@/utils/formatters";
import { getDb, withTransaction } from "./client";

export async function listPaidLeaveDays() {
  const db = await getDb();
  return db.getAllAsync<DayCreditRecord>("SELECT * FROM paid_leave_days ORDER BY date DESC");
}

export async function listPaidLeaveDaysByMonth(monthKey: string) {
  const db = await getDb();
  return db.getAllAsync<DayCreditRecord>(
    "SELECT * FROM paid_leave_days WHERE date >= ? AND date <= ? ORDER BY date DESC",
    [`${monthKey}-01`, `${monthKey}-31`],
  );
}

export async function listPaidLeaveDaysByYear(year: number) {
  const db = await getDb();
  return db.getAllAsync<DayCreditRecord>(
    "SELECT * FROM paid_leave_days WHERE date >= ? AND date <= ? ORDER BY date DESC",
    [`${year}-01-01`, `${year}-12-31`],
  );
}

export async function getPaidLeaveByDate(date: string) {
  const db = await getDb();
  return db.getFirstAsync<DayCreditRecord>("SELECT * FROM paid_leave_days WHERE date = ?", [date]);
}

export async function markPaidLeave(date: string, leaveType: LeaveType) {
  await withTransaction(async (db) => {
    await db.runAsync(
      "INSERT OR REPLACE INTO paid_leave_days (date, leave_type, created_at) VALUES (?, ?, ?)",
      [date, leaveType, toIso(new Date())],
    );
  });
}

export async function unmarkPaidLeave(date: string) {
  await withTransaction(async (db) => {
    await db.runAsync("DELETE FROM paid_leave_days WHERE date = ?", [date]);
  });
}
