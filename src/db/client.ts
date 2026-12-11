import * as SQLite from "expo-sqlite";
import { DRACHMA_SCHEMA_SQL } from "@/drachma/db/schema";
import { SCHEMA_SQL } from "./schema";

let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;
let transactionQueue = Promise.resolve();

export async function getDb() {
  if (!databasePromise) {
    databasePromise = (async () => {
      const db = await SQLite.openDatabaseAsync("lock-in.db");
      await db.execAsync("PRAGMA foreign_keys = ON;");
      try {
        await db.execAsync("PRAGMA journal_mode = WAL;");
        await db.execAsync("PRAGMA cache_size = -2000;");
        await db.execAsync("PRAGMA temp_store = MEMORY;");
      } catch {
        // Ignore unsupported pragmas on web wa-sqlite
      }
      for (const statement of SCHEMA_SQL) {
        await db.execAsync(statement);
      }
      for (const statement of DRACHMA_SCHEMA_SQL) {
        await db.execAsync(statement);
      }
      const paidLeaveColumns = await db.getAllAsync<{ name: string }>("PRAGMA table_info(paid_leave_days)");
      if (!paidLeaveColumns.some((column) => column.name === "leave_type")) {
        await db.execAsync("ALTER TABLE paid_leave_days ADD COLUMN leave_type TEXT DEFAULT 'sick';");
      }
      const accountColumns = await db.getAllAsync<{ name: string }>("PRAGMA table_info(drachma_accounts)");
      if (!accountColumns.some((column) => column.name === "sync_token")) {
        await db.execAsync("ALTER TABLE drachma_accounts ADD COLUMN sync_token TEXT;");
      }
      if (!accountColumns.some((column) => column.name === "last_pulled_at")) {
        await db.execAsync("ALTER TABLE drachma_accounts ADD COLUMN last_pulled_at TEXT;");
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
