import * as SQLite from "expo-sqlite";
import { SCHEMA_SQL } from "./schema";

let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;
let transactionQueue = Promise.resolve();

export async function getDb() {
  if (!databasePromise) {
    databasePromise = (async () => {
      const db = await SQLite.openDatabaseAsync("lock-in.db");
      await db.execAsync([
        "PRAGMA journal_mode = WAL;",
        "PRAGMA synchronous = NORMAL;",
        "PRAGMA foreign_keys = ON;",
        ...SCHEMA_SQL,
      ].join("\n"));
      const paidLeaveColumns = await db.getAllAsync<{ name: string }>("PRAGMA table_info(paid_leave_days)");
      if (!paidLeaveColumns.some((column) => column.name === "leave_type")) {
        await db.execAsync("ALTER TABLE paid_leave_days ADD COLUMN leave_type TEXT DEFAULT 'sick';");
      }
      return db;
    })();
  }

  return databasePromise;
}

export async function withTransaction<T>(action: (db: SQLite.SQLiteDatabase) => Promise<T>) {
  const run = async () => {
    const db = await getDb();
    await db.execAsync("BEGIN IMMEDIATE TRANSACTION;");
    try {
      const result = await action(db);
      await db.execAsync("COMMIT;");
      return result;
    } catch (error) {
      await db.execAsync("ROLLBACK;");
      throw error;
    }
  };

  const pending = transactionQueue.then(run, run);
  transactionQueue = pending.then(() => undefined, () => undefined);
  return pending;
}
