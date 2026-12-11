import { getDb, withTransaction } from "@/db/client";
import { DrachmaDayNote, MealDaySummary, MealLog, MealSettlement, MealTemplate } from "../types";
import { createId, enqueueSync, nowIso } from "./helpers";

export async function listMealTemplates(accountId: string, activeOnly = false): Promise<MealTemplate[]> {
  const db = await getDb();
  const where = activeOnly ? "WHERE account_id = ? AND is_active = 1" : "WHERE account_id = ?";
  return db.getAllAsync<MealTemplate>(
    `SELECT * FROM drachma_meal_templates ${where} ORDER BY sort_order ASC, created_at ASC`,
    [accountId],
  );
}

export async function saveMealTemplate(
  accountId: string,
  input: {
    id?: string;
    name: string;
    price: number;
    isActive?: boolean;
  },
): Promise<MealTemplate> {
  const name = input.name.trim();
  if (!name) {
    throw new Error("Enter a meal template name.");
  }
  if (!Number.isFinite(input.price) || input.price < 0) {
    throw new Error("Enter a valid non-negative meal price.");
  }

  const timestamp = nowIso();
  const db = await getDb();

  if (input.id) {
    const existing = await db.getFirstAsync<MealTemplate>(
      "SELECT * FROM drachma_meal_templates WHERE id = ? AND account_id = ?",
      [input.id, accountId],
    );
    if (!existing) {
      throw new Error("Meal template not found.");
    }
    const updated: MealTemplate = {
      ...existing,
      name,
      price: Math.round(input.price * 100) / 100,
      is_active: input.isActive !== undefined ? (input.isActive ? 1 : 0) : existing.is_active,
      updated_at: timestamp,
    };
    await withTransaction(async (tx) => {
      await tx.runAsync(
        `UPDATE drachma_meal_templates
         SET name = ?, price = ?, is_active = ?, updated_at = ?
         WHERE id = ? AND account_id = ?`,
        [updated.name, updated.price, updated.is_active, updated.updated_at, updated.id, accountId],
      );
      await enqueueSync(tx, accountId, "meal_template", updated.id, "upsert", updated);
    });
    return updated;
  }

  const maxSortRow = await db.getFirstAsync<{ maxSort: number | null }>(
    "SELECT MAX(sort_order) as maxSort FROM drachma_meal_templates WHERE account_id = ?",
    [accountId],
  );
  const created: MealTemplate = {
    id: createId("tpl"),
    account_id: accountId,
    name,
    price: Math.round(input.price * 100) / 100,
    sort_order: (maxSortRow?.maxSort ?? -1) + 1,
    is_active: input.isActive === false ? 0 : 1,
    created_at: timestamp,
    updated_at: timestamp,
  };
  await withTransaction(async (tx) => {
    await tx.runAsync(
      `INSERT INTO drachma_meal_templates (id, account_id, name, price, sort_order, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        created.id,
        accountId,
        created.name,
        created.price,
        created.sort_order,
        created.is_active,
        created.created_at,
        created.updated_at,
      ],
    );
    await enqueueSync(tx, accountId, "meal_template", created.id, "upsert", created);
  });
  return created;
}

export async function deleteMealTemplate(accountId: string, templateId: string): Promise<void> {
  await withTransaction(async (tx) => {
    await tx.runAsync("DELETE FROM drachma_meal_templates WHERE id = ? AND account_id = ?", [
      templateId,
      accountId,
    ]);
    await enqueueSync(tx, accountId, "meal_template", templateId, "delete");
  });
}

export async function getMealLogsByMonth(accountId: string, monthKey: string): Promise<MealLog[]> {
  const db = await getDb();
  return db.getAllAsync<MealLog>(
    "SELECT * FROM drachma_meal_logs WHERE account_id = ? AND date LIKE ? ORDER BY date ASC, created_at ASC",
    [accountId, `${monthKey}-%`],
  );
}

export async function getMealNotesByMonth(accountId: string, monthKey: string): Promise<DrachmaDayNote[]> {
  const db = await getDb();
  return db.getAllAsync<DrachmaDayNote>(
    "SELECT * FROM drachma_day_notes WHERE account_id = ? AND date LIKE ? ORDER BY date ASC",
    [accountId, `${monthKey}-%`],
  );
}

export function buildMealDaySummaries(
  monthKey: string,
  logs: MealLog[],
  notes: DrachmaDayNote[],
): MealDaySummary[] {
  const [year, month] = monthKey.split("-").map(Number);
  const daysInMonth = new Date(year, month, 0).getDate();
  const logsByDate = new Map<string, MealLog[]>();
  const notesByDate = new Map<string, DrachmaDayNote>();

  for (const log of logs) {
    const list = logsByDate.get(log.date) ?? [];
    list.push(log);
    logsByDate.set(log.date, list);
  }
  for (const note of notes) {
    notesByDate.set(note.date, note);
  }

  const summaries: MealDaySummary[] = [];
  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = `${monthKey}-${String(day).padStart(2, "0")}`;
    const dayLogs = logsByDate.get(date) ?? [];
    let totalAmount = 0;
    let unpaidAmount = 0;
    let settledAmount = 0;
    let totalCount = 0;

    for (const item of dayLogs) {
      const amount = item.unit_price * item.quantity;
      totalAmount += amount;
      totalCount += item.quantity;
      if (item.is_settled === 1) {
        settledAmount += amount;
      } else {
        unpaidAmount += amount;
      }
    }

    summaries.push({
      date,
      logs: dayLogs,
      totalAmount,
      unpaidAmount,
      settledAmount,
      totalCount,
      note: notesByDate.get(date) ?? null,
    });
  }

  return summaries;
}

export async function toggleMealForDate(
  accountId: string,
  date: string,
  template: MealTemplate,
): Promise<{ active: boolean }> {
  const db = await getDb();
  const existing = await db.getFirstAsync<MealLog>(
    "SELECT * FROM drachma_meal_logs WHERE account_id = ? AND date = ? AND template_id = ?",
    [accountId, date, template.id],
  );

  if (existing) {
    if (existing.is_settled === 1) {
      throw new Error(`${existing.template_name} on ${date} is already settled. Unsettle that payment first to edit it.`);
    }
    await withTransaction(async (tx) => {
      await tx.runAsync("DELETE FROM drachma_meal_logs WHERE id = ? AND account_id = ?", [
        existing.id,
        accountId,
      ]);
      await enqueueSync(tx, accountId, "meal_log", existing.id, "delete");
    });
    return { active: false };
  }

  const timestamp = nowIso();
  const log: MealLog = {
    id: createId("meal"),
    account_id: accountId,
    date,
    template_id: template.id,
    template_name: template.name,
    unit_price: template.price,
    quantity: 1,
    is_settled: 0,
    settlement_id: null,
    created_at: timestamp,
    updated_at: timestamp,
  };

  await withTransaction(async (tx) => {
    await tx.runAsync(
      `INSERT INTO drachma_meal_logs
       (id, account_id, date, template_id, template_name, unit_price, quantity, is_settled, settlement_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, NULL, ?, ?)`,
      [
        log.id,
        accountId,
        log.date,
        log.template_id,
        log.template_name,
        log.unit_price,
        log.quantity,
        log.created_at,
        log.updated_at,
      ],
    );
    await enqueueSync(tx, accountId, "meal_log", log.id, "upsert", log);
  });
  return { active: true };
}

export async function setMealQuantityForDate(
  accountId: string,
  date: string,
  template: MealTemplate,
  quantity: number,
): Promise<void> {
  const safeQty = Math.max(0, Math.floor(quantity));
  const db = await getDb();
  const existing = await db.getFirstAsync<MealLog>(
    "SELECT * FROM drachma_meal_logs WHERE account_id = ? AND date = ? AND template_id = ?",
    [accountId, date, template.id],
  );

  if (existing && existing.is_settled === 1) {
    throw new Error(`${existing.template_name} on ${date} is already settled.`);
  }

  if (safeQty === 0) {
    if (!existing) return;
    await withTransaction(async (tx) => {
      await tx.runAsync("DELETE FROM drachma_meal_logs WHERE id = ? AND account_id = ?", [
        existing.id,
        accountId,
      ]);
      await enqueueSync(tx, accountId, "meal_log", existing.id, "delete");
    });
    return;
  }

  const timestamp = nowIso();
  if (existing) {
    const updated: MealLog = { ...existing, quantity: safeQty, updated_at: timestamp };
    await withTransaction(async (tx) => {
      await tx.runAsync(
        "UPDATE drachma_meal_logs SET quantity = ?, updated_at = ? WHERE id = ? AND account_id = ?",
        [safeQty, timestamp, existing.id, accountId],
      );
      await enqueueSync(tx, accountId, "meal_log", existing.id, "upsert", updated);
    });
    return;
  }

  const created: MealLog = {
    id: createId("meal"),
    account_id: accountId,
    date,
    template_id: template.id,
    template_name: template.name,
    unit_price: template.price,
    quantity: safeQty,
    is_settled: 0,
    settlement_id: null,
    created_at: timestamp,
    updated_at: timestamp,
  };
  await withTransaction(async (tx) => {
    await tx.runAsync(
      `INSERT INTO drachma_meal_logs
       (id, account_id, date, template_id, template_name, unit_price, quantity, is_settled, settlement_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, NULL, ?, ?)`,
      [
        created.id,
        accountId,
        created.date,
        created.template_id,
        created.template_name,
        created.unit_price,
        created.quantity,
        created.created_at,
        created.updated_at,
      ],
    );
    await enqueueSync(tx, accountId, "meal_log", created.id, "upsert", created);
  });
}

export async function bulkMarkMeals(
  accountId: string,
  params: {
    startDate: string;
    endDate: string;
    templates: MealTemplate[];
    mode: "mark" | "clear";
    weekdaysOnly?: boolean;
  },
): Promise<{ affectedDays: number; affectedEntries: number }> {
  if (params.startDate > params.endDate) {
    throw new Error("Start date must be on or before end date.");
  }
  if (params.templates.length === 0) {
    throw new Error("Select at least one meal template.");
  }

  const [sy, sm, sd] = params.startDate.split("-").map(Number);
  const [ey, em, ed] = params.endDate.split("-").map(Number);
  const cursor = new Date(sy, sm - 1, sd);
  const end = new Date(ey, em - 1, ed);

  const targetDates: string[] = [];
  while (cursor <= end) {
    const dayOfWeek = cursor.getDay();
    const include = !params.weekdaysOnly || (dayOfWeek !== 0 && dayOfWeek !== 6);
    if (include) {
      const y = cursor.getFullYear();
      const m = String(cursor.getMonth() + 1).padStart(2, "0");
      const d = String(cursor.getDate()).padStart(2, "0");
      targetDates.push(`${y}-${m}-${d}`);
    }
    cursor.setDate(cursor.getDate() + 1);
  }

  if (targetDates.length === 0) {
    return { affectedDays: 0, affectedEntries: 0 };
  }
  if (targetDates.length > 366) {
    throw new Error("Please select a range of 1 year or less.");
  }

  let affectedEntries = 0;
  const timestamp = nowIso();

  await withTransaction(async (tx) => {
    for (const date of targetDates) {
      for (const tpl of params.templates) {
        const existing = await tx.getFirstAsync<MealLog>(
          "SELECT * FROM drachma_meal_logs WHERE account_id = ? AND date = ? AND template_id = ?",
          [accountId, date, tpl.id],
        );

        if (params.mode === "mark") {
          if (!existing) {
            const log: MealLog = {
              id: createId("meal"),
              account_id: accountId,
              date,
              template_id: tpl.id,
              template_name: tpl.name,
              unit_price: tpl.price,
              quantity: 1,
              is_settled: 0,
              settlement_id: null,
              created_at: timestamp,
              updated_at: timestamp,
            };
            await tx.runAsync(
              `INSERT INTO drachma_meal_logs
               (id, account_id, date, template_id, template_name, unit_price, quantity, is_settled, settlement_id, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, 1, 0, NULL, ?, ?)`,
              [log.id, accountId, log.date, log.template_id, log.template_name, log.unit_price, timestamp, timestamp],
            );
            await enqueueSync(tx, accountId, "meal_log", log.id, "upsert", log);
            affectedEntries += 1;
          }
        } else if (existing && existing.is_settled === 0) {
          await tx.runAsync("DELETE FROM drachma_meal_logs WHERE id = ? AND account_id = ?", [
            existing.id,
            accountId,
          ]);
          await enqueueSync(tx, accountId, "meal_log", existing.id, "delete");
          affectedEntries += 1;
        }
      }
    }
  });

  return { affectedDays: targetDates.length, affectedEntries };
}

export async function saveDrachmaDayNote(accountId: string, date: string, note: string): Promise<void> {
  const trimmed = note.trim();
  const timestamp = nowIso();

  await withTransaction(async (tx) => {
    const existing = await tx.getFirstAsync<DrachmaDayNote>(
      "SELECT * FROM drachma_day_notes WHERE account_id = ? AND date = ?",
      [accountId, date],
    );

    if (!trimmed) {
      if (existing) {
        await tx.runAsync("DELETE FROM drachma_day_notes WHERE id = ? AND account_id = ?", [
          existing.id,
          accountId,
        ]);
        await enqueueSync(tx, accountId, "meal_note", existing.id, "delete");
      }
      return;
    }

    if (existing) {
      const updated = { ...existing, note: trimmed, updated_at: timestamp };
      await tx.runAsync(
        "UPDATE drachma_day_notes SET note = ?, updated_at = ? WHERE id = ? AND account_id = ?",
        [trimmed, timestamp, existing.id, accountId],
      );
      await enqueueSync(tx, accountId, "meal_note", existing.id, "upsert", updated);
      return;
    }

    const created: DrachmaDayNote = {
      id: createId("note"),
      account_id: accountId,
      date,
      note: trimmed,
      created_at: timestamp,
      updated_at: timestamp,
    };
    await tx.runAsync(
      `INSERT INTO drachma_day_notes (id, account_id, date, note, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [created.id, accountId, date, trimmed, timestamp, timestamp],
    );
    await enqueueSync(tx, accountId, "meal_note", created.id, "upsert", created);
  });
}

export async function getUnpaidMealsSummary(
  accountId: string,
  upToDate: string,
): Promise<{ mealCount: number; entryCount: number; totalAmount: number; earliestDate: string | null }> {
  const db = await getDb();
  const row = await db.getFirstAsync<{
    entryCount: number;
    mealCount: number;
    totalAmount: number;
    earliestDate: string | null;
  }>(
    `SELECT
       COUNT(*) as entryCount,
       COALESCE(SUM(quantity), 0) as mealCount,
       COALESCE(SUM(unit_price * quantity), 0) as totalAmount,
       MIN(date) as earliestDate
     FROM drachma_meal_logs
     WHERE account_id = ? AND is_settled = 0 AND date <= ?`,
    [accountId, upToDate],
  );
  return {
    mealCount: row?.mealCount ?? 0,
    entryCount: row?.entryCount ?? 0,
    totalAmount: row?.totalAmount ?? 0,
    earliestDate: row?.earliestDate ?? null,
  };
}

export async function settleMealsUpToDate(
  accountId: string,
  params: { upToDate: string; note?: string },
): Promise<MealSettlement> {
  const summary = await getUnpaidMealsSummary(accountId, params.upToDate);
  if (summary.entryCount === 0) {
    throw new Error(`No unpaid meals found on or before ${params.upToDate}.`);
  }

  const settlement: MealSettlement = {
    id: createId("settle"),
    account_id: accountId,
    settled_up_to_date: params.upToDate,
    amount: Math.round(summary.totalAmount * 100) / 100,
    meal_count: summary.mealCount,
    note: params.note?.trim() || null,
    settled_at: nowIso(),
  };

  await withTransaction(async (tx) => {
    await tx.runAsync(
      `INSERT INTO drachma_meal_settlements (id, account_id, settled_up_to_date, amount, meal_count, note, settled_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        settlement.id,
        accountId,
        settlement.settled_up_to_date,
        settlement.amount,
        settlement.meal_count,
        settlement.note,
        settlement.settled_at,
      ],
    );
    await tx.runAsync(
      `UPDATE drachma_meal_logs
       SET is_settled = 1, settlement_id = ?, updated_at = ?
       WHERE account_id = ? AND is_settled = 0 AND date <= ?`,
      [settlement.id, settlement.settled_at, accountId, params.upToDate],
    );
    await enqueueSync(tx, accountId, "meal_settlement", settlement.id, "upsert", settlement);
  });

  return settlement;
}

export async function listMealSettlements(accountId: string): Promise<MealSettlement[]> {
  const db = await getDb();
  return db.getAllAsync<MealSettlement>(
    "SELECT * FROM drachma_meal_settlements WHERE account_id = ? ORDER BY settled_at DESC",
    [accountId],
  );
}

export async function unsettlePayment(accountId: string, settlementId: string): Promise<void> {
  const timestamp = nowIso();
  await withTransaction(async (tx) => {
    await tx.runAsync(
      `UPDATE drachma_meal_logs
       SET is_settled = 0, settlement_id = NULL, updated_at = ?
       WHERE account_id = ? AND settlement_id = ?`,
      [timestamp, accountId, settlementId],
    );
    await tx.runAsync("DELETE FROM drachma_meal_settlements WHERE id = ? AND account_id = ?", [
      settlementId,
      accountId,
    ]);
    await enqueueSync(tx, accountId, "meal_settlement", settlementId, "delete");
  });
}
