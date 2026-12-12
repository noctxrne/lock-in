import * as SQLite from "expo-sqlite";
import { getDb, withTransaction } from "@/db/client";
import { DEFAULT_ACCOUNT_ID, DEFAULT_MEAL_TEMPLATES } from "../constants";
import {
  CategoryBudget,
  CurrencyCode,
  DrachmaAccount,
  DrachmaDayNote,
  DrachmaSettings,
  EmiInstallment,
  EmiPlan,
  ExpenseRecord,
  MealLog,
  MealSettlement,
  MealTemplate,
  SyncQueueItem,
} from "../types";
import { cleanupOrphanedReceipts } from "./expenses";
import { createId, enqueueSync, hashPassword, nowIso } from "./helpers";

const ACCOUNT_SELECT_SQL =
  "SELECT id, name, email, is_active, sync_endpoint, sync_token, last_synced_at, last_pulled_at, created_at, updated_at FROM drachma_accounts";

async function seedAccountDefaults(
  tx: SQLite.SQLiteDatabase,
  accountId: string,
  currencyCode: CurrencyCode = "INR",
  seedTemplates: boolean = true,
) {
  const timestamp = nowIso();
  await tx.runAsync(
    `INSERT OR IGNORE INTO drachma_settings (account_id, currency_code, monthly_meal_budget, updated_at)
     VALUES (?, ?, 0, ?)`,
    [accountId, currencyCode, timestamp],
  );

  if (!seedTemplates) {
    return;
  }

  const existingTemplates = await tx.getFirstAsync<{ count: number }>(
    "SELECT COUNT(*) as count FROM drachma_meal_templates WHERE account_id = ?",
    [accountId],
  );
  if ((existingTemplates?.count ?? 0) === 0) {
    for (let i = 0; i < DEFAULT_MEAL_TEMPLATES.length; i += 1) {
      const tpl = DEFAULT_MEAL_TEMPLATES[i];
      await tx.runAsync(
        `INSERT INTO drachma_meal_templates (id, account_id, name, price, sort_order, is_active, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 1, ?, ?)`,
        [createId("tpl"), accountId, tpl.name, tpl.price, i, timestamp, timestamp],
      );
    }
  }
}

export async function ensureDefaultAccount(): Promise<DrachmaAccount> {
  const db = await getDb();
  const existing = await db.getAllAsync<DrachmaAccount>(
    `${ACCOUNT_SELECT_SQL} ORDER BY created_at ASC`,
  );

  if (existing.length === 0) {
    const timestamp = nowIso();
    await withTransaction(async (tx) => {
      await tx.runAsync(
        `INSERT INTO drachma_accounts (id, name, email, password_hash, is_active, sync_endpoint, sync_token, last_synced_at, last_pulled_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, 1, NULL, NULL, NULL, NULL, ?, ?)`,
        [
          DEFAULT_ACCOUNT_ID,
          "Personal",
          "personal@drachma.local",
          hashPassword("personal@drachma.local", ""),
          timestamp,
          timestamp,
        ],
      );
      await seedAccountDefaults(tx, DEFAULT_ACCOUNT_ID, "INR");
    });

    const created = await db.getFirstAsync<DrachmaAccount>(
      `${ACCOUNT_SELECT_SQL} WHERE id = ?`,
      [DEFAULT_ACCOUNT_ID],
    );
    return created!;
  }

  const active = existing.find((item) => item.is_active === 1);
  if (active) {
    await withTransaction((tx) => seedAccountDefaults(tx, active.id));
    return active;
  }

  return existing[0];
}

export async function getActiveAccount(): Promise<DrachmaAccount | null> {
  const db = await getDb();
  const active = await db.getFirstAsync<DrachmaAccount>(
    `${ACCOUNT_SELECT_SQL} WHERE is_active = 1 LIMIT 1`,
  );
  return active ?? null;
}

export async function listAccounts(): Promise<DrachmaAccount[]> {
  const db = await getDb();
  return db.getAllAsync<DrachmaAccount>(
    `${ACCOUNT_SELECT_SQL} ORDER BY created_at ASC`,
  );
}

export async function createAccount(params: {
  name: string;
  email: string;
  password: string;
  currencyCode?: CurrencyCode;
}): Promise<DrachmaAccount> {
  const name = params.name.trim();
  const email = params.email.trim().toLowerCase();
  if (!name) {
    throw new Error("Enter your display name.");
  }
  if (!email || !email.includes("@")) {
    throw new Error("Enter a valid email address.");
  }
  if (params.password.length < 4) {
    throw new Error("Password must be at least 4 characters.");
  }

  const db = await getDb();
  const existing = await db.getFirstAsync<{ id: string }>(
    "SELECT id FROM drachma_accounts WHERE lower(email) = ?",
    [email],
  );
  if (existing) {
    throw new Error("An account with this email already exists on this device.");
  }

  const id = createId("acct");
  const timestamp = nowIso();
  await withTransaction(async (tx) => {
    await tx.runAsync("UPDATE drachma_accounts SET is_active = 0");
    await tx.runAsync(
      `INSERT INTO drachma_accounts (id, name, email, password_hash, is_active, sync_endpoint, sync_token, last_synced_at, last_pulled_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, 1, NULL, NULL, NULL, NULL, ?, ?)`,
      [id, name, email, hashPassword(email, params.password), timestamp, timestamp],
    );
    await seedAccountDefaults(tx, id, params.currencyCode ?? "INR");
  });

  return (await getActiveAccount())!;
}

export async function signInAccount(params: {
  email: string;
  password: string;
}): Promise<DrachmaAccount> {
  const email = params.email.trim().toLowerCase();
  const db = await getDb();
  const row = await db.getFirstAsync<{ id: string; password_hash: string }>(
    "SELECT id, password_hash FROM drachma_accounts WHERE lower(email) = ?",
    [email],
  );
  if (!row) {
    throw new Error("No local account found for that email. Create a new account instead.");
  }
  const expected = hashPassword(email, params.password);
  if (row.password_hash !== expected) {
    throw new Error("Incorrect password for this account.");
  }

  await withTransaction(async (tx) => {
    await tx.runAsync("UPDATE drachma_accounts SET is_active = 0");
    await tx.runAsync("UPDATE drachma_accounts SET is_active = 1, updated_at = ? WHERE id = ?", [
      nowIso(),
      row.id,
    ]);
  });

  return (await getActiveAccount())!;
}

export async function switchAccount(accountId: string): Promise<DrachmaAccount> {
  await withTransaction(async (tx) => {
    await tx.runAsync("UPDATE drachma_accounts SET is_active = 0");
    await tx.runAsync("UPDATE drachma_accounts SET is_active = 1, updated_at = ? WHERE id = ?", [
      nowIso(),
      accountId,
    ]);
  });
  const active = await getActiveAccount();
  if (!active) {
    throw new Error("Selected account could not be activated.");
  }
  return active;
}

export async function signOutAccount(): Promise<void> {
  await withTransaction(async (tx) => {
    await tx.runAsync("UPDATE drachma_accounts SET is_active = 0");
  });
}

export async function updateAccountSyncConfig(
  accountId: string,
  syncEndpoint: string | null,
  syncToken?: string | null,
): Promise<void> {
  const cleanedEndpoint = syncEndpoint?.trim() ? syncEndpoint.trim() : null;
  if (cleanedEndpoint && !/^https?:\/\/.+/i.test(cleanedEndpoint)) {
    throw new Error("Enter a valid http:// or https:// sync URL.");
  }
  const normalizedToken = syncToken?.trim().replace(/^Bearer\s+/i, "").trim();
  const cleanedToken = normalizedToken ? normalizedToken : null;
  await withTransaction(async (tx) => {
    await tx.runAsync(
      "UPDATE drachma_accounts SET sync_endpoint = ?, sync_token = ?, updated_at = ? WHERE id = ?",
      [cleanedEndpoint, cleanedToken, nowIso(), accountId],
    );
  });
}

export async function connectWithSyncEndpoint(params: {
  syncEndpoint: string;
  syncToken?: string | null;
  email?: string | null;
  currencyCode?: CurrencyCode;
}): Promise<{ account: DrachmaAccount; syncResult: SyncExecutionResult }> {
  const cleanedEndpoint = params.syncEndpoint.trim();
  if (!/^https?:\/\/.+/i.test(cleanedEndpoint)) {
    throw new Error("Enter a valid http:// or https:// sync URL.");
  }
  const normalizedToken = params.syncToken?.trim().replace(/^Bearer\s+/i, "").trim();
  const cleanedToken = normalizedToken ? normalizedToken : null;
  const providedEmail = params.email?.trim().toLowerCase() ?? "";
  if (providedEmail && !providedEmail.includes("@")) {
    throw new Error("Enter a valid account email address.");
  }
  let hostLabel = "Drachma Cloud";
  let hostEmail = `cloud-${Date.now().toString(36)}@drachma.sync`;
  try {
    const parsed = new URL(cleanedEndpoint);
    if (parsed.hostname) {
      hostLabel = parsed.hostname;
      hostEmail = `sync@${parsed.hostname}`;
    }
  } catch {
    throw new Error("Enter a valid sync endpoint URL.");
  }

  const targetEmail = providedEmail || hostEmail;
  const targetName = providedEmail ? providedEmail.split("@")[0] || hostLabel : hostLabel;

  const db = await getDb();
  const existing = providedEmail
    ? await db.getFirstAsync<DrachmaAccount>(
        `${ACCOUNT_SELECT_SQL} WHERE lower(email) = ? LIMIT 1`,
        [targetEmail],
      )
    : await db.getFirstAsync<DrachmaAccount>(
        `${ACCOUNT_SELECT_SQL} WHERE sync_endpoint = ? LIMIT 1`,
        [cleanedEndpoint],
      );

  if (existing) {
    await withTransaction(async (tx) => {
      await tx.runAsync("UPDATE drachma_accounts SET is_active = 0");
      await tx.runAsync(
        "UPDATE drachma_accounts SET is_active = 1, sync_endpoint = ?, sync_token = ?, updated_at = ? WHERE id = ?",
        [cleanedEndpoint, cleanedToken, nowIso(), existing.id],
      );
    });
    const syncResult = await syncAccountData(existing.id);
    const updated = (await getActiveAccount())!;
    return { account: updated, syncResult };
  }

  const id = createId("acct");
  const timestamp = nowIso();
  await withTransaction(async (tx) => {
    await tx.runAsync("UPDATE drachma_accounts SET is_active = 0");
    await tx.runAsync(
      `INSERT INTO drachma_accounts (id, name, email, password_hash, is_active, sync_endpoint, sync_token, last_synced_at, last_pulled_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, 1, ?, ?, NULL, NULL, ?, ?)`,
      [
        id,
        targetName,
        targetEmail,
        hashPassword(targetEmail, ""),
        cleanedEndpoint,
        cleanedToken,
        timestamp,
        timestamp,
      ],
    );
    await seedAccountDefaults(tx, id, params.currencyCode ?? "INR", false);
  });

  try {
    const syncResult = await syncAccountData(id);
    const created = (await getActiveAccount())!;
    return { account: created, syncResult };
  } catch (error) {
    await withTransaction(async (tx) => {
      await tx.runAsync("DELETE FROM drachma_accounts WHERE id = ?", [id]);
    });
    throw error;
  }
}

export async function getDrachmaSettings(accountId: string): Promise<DrachmaSettings> {
  const db = await getDb();
  const row = await db.getFirstAsync<DrachmaSettings>(
    "SELECT * FROM drachma_settings WHERE account_id = ?",
    [accountId],
  );
  if (row) {
    return row;
  }
  await withTransaction((tx) => seedAccountDefaults(tx, accountId, "INR", false));
  return (await db.getFirstAsync<DrachmaSettings>(
    "SELECT * FROM drachma_settings WHERE account_id = ?",
    [accountId],
  ))!;
}

export async function updateDrachmaSettings(
  accountId: string,
  patch: Partial<Pick<DrachmaSettings, "currency_code" | "monthly_meal_budget">>,
): Promise<DrachmaSettings> {
  const current = await getDrachmaSettings(accountId);
  const next: DrachmaSettings = {
    account_id: accountId,
    currency_code: patch.currency_code ?? current.currency_code,
    monthly_meal_budget: patch.monthly_meal_budget ?? current.monthly_meal_budget,
    updated_at: nowIso(),
  };

  await withTransaction(async (tx) => {
    await tx.runAsync(
      `INSERT INTO drachma_settings (account_id, currency_code, monthly_meal_budget, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(account_id) DO UPDATE SET
         currency_code = excluded.currency_code,
         monthly_meal_budget = excluded.monthly_meal_budget,
         updated_at = excluded.updated_at`,
      [next.account_id, next.currency_code, next.monthly_meal_budget, next.updated_at],
    );
    await enqueueSync(tx, accountId, "settings", accountId, "upsert", next);
  });

  return next;
}

export async function getPendingSyncCount(accountId: string): Promise<number> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ count: number }>(
    "SELECT COUNT(*) as count FROM drachma_sync_queue WHERE account_id = ? AND synced = 0",
    [accountId],
  );
  return row?.count ?? 0;
}

type RemoteSyncChange = {
  entityType: string;
  entityId: string;
  operation: "upsert" | "delete";
  payload?: Record<string, unknown> | null;
};

async function applyRemoteChange(
  tx: SQLite.SQLiteDatabase,
  accountId: string,
  change: RemoteSyncChange,
  fallbackTimestamp: string,
) {
  const p = change.payload ?? null;

  if (change.operation === "delete") {
    switch (change.entityType) {
      case "meal_template":
        await tx.runAsync("DELETE FROM drachma_meal_templates WHERE id = ? AND account_id = ?", [change.entityId, accountId]);
        break;
      case "meal_log":
        await tx.runAsync("DELETE FROM drachma_meal_logs WHERE id = ? AND account_id = ?", [change.entityId, accountId]);
        break;
      case "meal_note":
        await tx.runAsync("DELETE FROM drachma_day_notes WHERE id = ? AND account_id = ?", [change.entityId, accountId]);
        break;
      case "meal_settlement":
        await tx.runAsync("DELETE FROM drachma_meal_settlements WHERE id = ? AND account_id = ?", [change.entityId, accountId]);
        break;
      case "expense":
        await tx.runAsync("DELETE FROM drachma_expenses WHERE id = ? AND account_id = ?", [change.entityId, accountId]);
        break;
      case "emi_plan":
        await tx.runAsync("DELETE FROM drachma_emi_plans WHERE id = ? AND account_id = ?", [change.entityId, accountId]);
        break;
      case "emi_installment":
        await tx.runAsync("DELETE FROM drachma_emi_installments WHERE id = ? AND account_id = ?", [change.entityId, accountId]);
        break;
      case "budget":
        await tx.runAsync("DELETE FROM drachma_budgets WHERE id = ? AND account_id = ?", [change.entityId, accountId]);
        break;
      default:
        break;
    }
    return;
  }

  if (!p) return;

  switch (change.entityType) {
    case "settings": {
      const s = p as unknown as DrachmaSettings;
      await tx.runAsync(
        `INSERT OR REPLACE INTO drachma_settings (account_id, currency_code, monthly_meal_budget, updated_at)
         VALUES (?, ?, ?, ?)`,
        [accountId, s.currency_code ?? "INR", s.monthly_meal_budget ?? 0, s.updated_at ?? fallbackTimestamp],
      );
      break;
    }
    case "meal_template": {
      const t = p as unknown as MealTemplate;
      await tx.runAsync(
        `INSERT OR REPLACE INTO drachma_meal_templates (id, account_id, name, price, sort_order, is_active, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [t.id, accountId, t.name, t.price, t.sort_order ?? 0, t.is_active ?? 1, t.created_at ?? fallbackTimestamp, t.updated_at ?? fallbackTimestamp],
      );
      break;
    }
    case "meal_log": {
      const l = p as unknown as MealLog;
      await tx.runAsync(
        `INSERT OR REPLACE INTO drachma_meal_logs (id, account_id, date, template_id, template_name, unit_price, quantity, is_settled, settlement_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [l.id, accountId, l.date, l.template_id, l.template_name, l.unit_price, l.quantity ?? 1, l.is_settled ?? 0, l.settlement_id ?? null, l.created_at ?? fallbackTimestamp, l.updated_at ?? fallbackTimestamp],
      );
      break;
    }
    case "meal_note": {
      const n = p as unknown as DrachmaDayNote;
      await tx.runAsync(
        `INSERT OR REPLACE INTO drachma_day_notes (id, account_id, date, note, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [n.id, accountId, n.date, n.note, n.created_at ?? fallbackTimestamp, n.updated_at ?? fallbackTimestamp],
      );
      break;
    }
    case "meal_settlement": {
      const m = p as unknown as MealSettlement;
      await tx.runAsync(
        `INSERT OR REPLACE INTO drachma_meal_settlements (id, account_id, settled_up_to_date, amount, meal_count, note, settled_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [m.id, accountId, m.settled_up_to_date, m.amount, m.meal_count, m.note ?? null, m.settled_at ?? fallbackTimestamp],
      );
      break;
    }
    case "expense": {
      const e = p as unknown as ExpenseRecord;
      await tx.runAsync(
        `INSERT OR REPLACE INTO drachma_expenses (id, account_id, date, title, amount, category, note, receipt_uri, emi_installment_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [e.id, accountId, e.date, e.title, e.amount, e.category, e.note ?? null, e.receipt_uri ?? null, e.emi_installment_id ?? null, e.created_at ?? fallbackTimestamp, e.updated_at ?? fallbackTimestamp],
      );
      break;
    }
    case "emi_plan": {
      const plan = p as unknown as EmiPlan;
      await tx.runAsync(
        `INSERT OR REPLACE INTO drachma_emi_plans (id, account_id, title, lender, monthly_amount, total_installments, start_date, due_day, sync_to_expenses, is_archived, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [plan.id, accountId, plan.title, plan.lender ?? null, plan.monthly_amount, plan.total_installments, plan.start_date, plan.due_day ?? 5, plan.sync_to_expenses ?? 1, plan.is_archived ?? 0, plan.created_at ?? fallbackTimestamp, plan.updated_at ?? fallbackTimestamp],
      );
      break;
    }
    case "emi_installment": {
      const inst = p as unknown as EmiInstallment;
      await tx.runAsync(
        `INSERT OR REPLACE INTO drachma_emi_installments (id, account_id, plan_id, installment_number, due_date, amount, is_paid, paid_at, synced_expense_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [inst.id, accountId, inst.plan_id, inst.installment_number, inst.due_date, inst.amount, inst.is_paid ?? 0, inst.paid_at ?? null, inst.synced_expense_id ?? null, inst.created_at ?? fallbackTimestamp, inst.updated_at ?? fallbackTimestamp],
      );
      break;
    }
    case "budget": {
      const b = p as unknown as CategoryBudget;
      await tx.runAsync(
        `INSERT OR REPLACE INTO drachma_budgets (id, account_id, month_key, category, amount, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [b.id, accountId, b.month_key, b.category, b.amount, b.created_at ?? fallbackTimestamp, b.updated_at ?? fallbackTimestamp],
      );
      break;
    }
    default:
      break;
  }
}

export type SyncExecutionResult = {
  mode: "remote" | "local";
  pushedCount: number;
  pulledCount: number;
  lastSyncedAt: string;
  message: string;
};

export async function syncAccountData(accountId: string): Promise<SyncExecutionResult> {
  const db = await getDb();
  const account = await db.getFirstAsync<DrachmaAccount>(
    `${ACCOUNT_SELECT_SQL} WHERE id = ?`,
    [accountId],
  );
  if (!account) {
    throw new Error("Active account not found.");
  }

  const pending = await db.getAllAsync<SyncQueueItem>(
    "SELECT * FROM drachma_sync_queue WHERE account_id = ? AND synced = 0 ORDER BY id ASC",
    [accountId],
  );
  const maxPendingId = pending.length > 0 ? pending[pending.length - 1].id : 0;
  const timestamp = nowIso();

  if (account.sync_endpoint) {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (account.sync_token) {
      headers.Authorization = `Bearer ${account.sync_token}`;
    }

    const response = await fetch(account.sync_endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify({
        account: { id: account.id, email: account.email, name: account.name },
        lastPulledAt: account.last_pulled_at,
        mutations: pending.map((item) => ({
          id: item.id,
          entityType: item.entity_type,
          entityId: item.entity_id,
          operation: item.operation,
          payload: item.payload_json ? JSON.parse(item.payload_json) : null,
          createdAt: item.created_at,
        })),
      }),
    });

    if (!response.ok) {
      let detail = "";
      try {
        const errText = await response.text();
        if (errText.trim()) {
          try {
            const parsed = JSON.parse(errText) as { error?: string; message?: string };
            detail = parsed.error ?? parsed.message ?? errText.trim();
          } catch {
            detail = errText.trim();
          }
        }
      } catch {
        // Ignore body read error
      }
      throw new Error(
        detail
          ? `Sync endpoint returned HTTP ${response.status}: ${detail.slice(0, 140)}`
          : `Sync endpoint returned HTTP ${response.status}.`,
      );
    }

    let serverTime = timestamp;
    let remoteChanges: RemoteSyncChange[] = [];
    const rawBody = await response.text();
    if (rawBody.trim().length > 0) {
      let data: { serverTime?: string; changes?: RemoteSyncChange[] };
      try {
        data = JSON.parse(rawBody) as {
          serverTime?: string;
          changes?: RemoteSyncChange[];
        };
      } catch {
        throw new Error("Sync endpoint returned invalid JSON.");
      }
      if (data.serverTime) {
        serverTime = data.serverTime;
      }
      if (Array.isArray(data.changes)) {
        remoteChanges = data.changes;
      }
    }

    await withTransaction(async (tx) => {
      if (maxPendingId > 0) {
        await tx.runAsync("DELETE FROM drachma_sync_queue WHERE account_id = ? AND id <= ?", [
          accountId,
          maxPendingId,
        ]);
      }
      await tx.runAsync("DELETE FROM drachma_sync_queue WHERE account_id = ? AND synced = 1", [accountId]);

      for (const change of remoteChanges) {
        await applyRemoteChange(tx, accountId, change, serverTime);
      }

      await tx.runAsync(
        "UPDATE drachma_accounts SET last_synced_at = ?, last_pulled_at = ?, updated_at = ? WHERE id = ?",
        [timestamp, serverTime, timestamp, accountId],
      );
    });

    return {
      mode: "remote",
      pushedCount: pending.length,
      pulledCount: remoteChanges.length,
      lastSyncedAt: timestamp,
      message: `Synced: pushed ${pending.length}, pulled ${remoteChanges.length}.`,
    };
  }

  // Offline-first local checkpoint: purge completed queue rows so SQLite stays compact
  await withTransaction(async (tx) => {
    await tx.runAsync("DELETE FROM drachma_sync_queue WHERE account_id = ?", [accountId]);
    await tx.runAsync("UPDATE drachma_accounts SET last_synced_at = ?, updated_at = ? WHERE id = ?", [
      timestamp,
      timestamp,
      accountId,
    ]);
  });

  return {
    mode: "local",
    pushedCount: pending.length,
    pulledCount: 0,
    lastSyncedAt: timestamp,
    message:
      pending.length > 0
        ? `Checkpoint saved (${pending.length} staged ${pending.length === 1 ? "change" : "changes"} compacted). Connect a sync URL for multi-device cloud sync.`
        : "Database is compact and up to date locally.",
  };
}

export async function compactDrachmaStorage(accountId: string): Promise<{
  removedOrphanReceipts: number;
  purgedQueueRows: number;
}> {
  const db = await getDb();
  const countRow = await db.getFirstAsync<{ count: number }>(
    "SELECT COUNT(*) as count FROM drachma_sync_queue WHERE account_id = ? AND synced = 1",
    [accountId],
  );
  const purgedQueueRows = countRow?.count ?? 0;

  await withTransaction(async (tx) => {
    await tx.runAsync("DELETE FROM drachma_sync_queue WHERE account_id = ? AND synced = 1", [accountId]);
  });

  const removedOrphanReceipts = await cleanupOrphanedReceipts();
  try {
    await db.execAsync("PRAGMA optimize;");
    await db.execAsync("VACUUM;");
  } catch {
    // Ignore VACUUM restrictions in active transactions or web
  }

  return { removedOrphanReceipts, purgedQueueRows };
}
