import { AuditLogRecord } from "@/types";
import { toIso } from "@/utils/formatters";
import { getDb, withTransaction } from "./client";

export async function appendAuditLog(payload: {
  eventType: string;
  sessionId?: number | null;
  description: string;
  oldValue?: unknown;
  newValue?: unknown;
}) {
  await withTransaction(async (db) => {
    await db.runAsync(
      `INSERT INTO audit_log (event_type, session_id, description, old_value, new_value, timestamp)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        payload.eventType,
        payload.sessionId ?? null,
        payload.description,
        payload.oldValue ? JSON.stringify(payload.oldValue) : null,
        payload.newValue ? JSON.stringify(payload.newValue) : null,
        toIso(new Date()),
      ],
    );
  });
}

export async function listAuditLogs(limit = 100): Promise<AuditLogRecord[]> {
  const db = await getDb();
  return db.getAllAsync<AuditLogRecord>(
    "SELECT * FROM audit_log ORDER BY timestamp DESC LIMIT ?",
    [limit],
  );
}
