import { getDb, withTransaction } from "@/db/client";
import { formatMonthYearLabel, getMonthKey, getTodayDateKey, shiftMonthKey } from "@/utils/formatters";
import {
  BudgetPacingItem,
  CategoryBudget,
  DrachmaAccount,
  DrachmaBackupPayload,
  DrachmaDayNote,
  EmiInstallment,
  EmiPlan,
  ExpenseCategory,
  ExpenseRecord,
  MealLog,
  MealSettlement,
  MealTemplate,
  YearlyMonthBreakdown,
} from "../types";
import { getDrachmaSettings, updateDrachmaSettings } from "./accounts";
import { createId, enqueueSync, nowIso } from "./helpers";

export async function listBudgetsByMonth(accountId: string, monthKey: string): Promise<CategoryBudget[]> {
  const db = await getDb();
  return db.getAllAsync<CategoryBudget>(
    "SELECT * FROM drachma_budgets WHERE account_id = ? AND month_key = ? ORDER BY category ASC",
    [accountId, monthKey],
  );
}

export async function upsertBudget(
  accountId: string,
  monthKey: string,
  category: ExpenseCategory,
  amount: number,
): Promise<void> {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error("Budget amount must be 0 or greater.");
  }
  const timestamp = nowIso();
  const rounded = Math.round(amount * 100) / 100;

  await withTransaction(async (tx) => {
    const existing = await tx.getFirstAsync<CategoryBudget>(
      "SELECT * FROM drachma_budgets WHERE account_id = ? AND month_key = ? AND category = ?",
      [accountId, monthKey, category],
    );

    if (rounded === 0) {
      if (existing) {
        await tx.runAsync("DELETE FROM drachma_budgets WHERE id = ? AND account_id = ?", [
          existing.id,
          accountId,
        ]);
        await enqueueSync(tx, accountId, "budget", existing.id, "delete");
      }
      return;
    }

    if (existing) {
      const updated = { ...existing, amount: rounded, updated_at: timestamp };
      await tx.runAsync("UPDATE drachma_budgets SET amount = ?, updated_at = ? WHERE id = ?", [
        rounded,
        timestamp,
        existing.id,
      ]);
      await enqueueSync(tx, accountId, "budget", existing.id, "upsert", updated);
      return;
    }

    const created: CategoryBudget = {
      id: createId("bdg"),
      account_id: accountId,
      month_key: monthKey,
      category,
      amount: rounded,
      created_at: timestamp,
      updated_at: timestamp,
    };
    await tx.runAsync(
      `INSERT INTO drachma_budgets (id, account_id, month_key, category, amount, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [created.id, accountId, monthKey, category, rounded, timestamp, timestamp],
    );
    await enqueueSync(tx, accountId, "budget", created.id, "upsert", created);
  });
}

export async function copyPreviousMonthBudgets(
  accountId: string,
  targetMonthKey: string,
): Promise<number> {
  const prevMonthKey = shiftMonthKey(targetMonthKey, -1);
  const prevBudgets = await listBudgetsByMonth(accountId, prevMonthKey);
  if (prevBudgets.length === 0) {
    throw new Error(`No budgets set for ${formatMonthYearLabel(prevMonthKey)}.`);
  }
  for (const item of prevBudgets) {
    await upsertBudget(accountId, targetMonthKey, item.category, item.amount);
  }
  return prevBudgets.length;
}

export type MonthlyAnalyticsSummary = {
  monthKey: string;
  mealsTotal: number;
  mealsUnpaid: number;
  mealsSettled: number;
  expensesTotal: number;
  emiSyncedTotal: number;
  combinedTotal: number;
  categoryTotals: Array<{ category: ExpenseCategory; amount: number; share: number }>;
  budgetPacing: BudgetPacingItem[];
  totalBudgeted: number;
  totalSpentAgainstBudget: number;
  dailyAverageSpend: number;
};

export function computeMonthlyAnalyticsFromData(
  monthKey: string,
  mealLogs: MealLog[],
  expenses: ExpenseRecord[],
  budgets: CategoryBudget[],
): MonthlyAnalyticsSummary {
  let mealsTotal = 0;
  let mealsUnpaid = 0;
  let mealsSettled = 0;
  for (const item of mealLogs) {
    const val = item.unit_price * item.quantity;
    mealsTotal += val;
    if (item.is_settled === 1) {
      mealsSettled += val;
    } else {
      mealsUnpaid += val;
    }
  }

  let expensesTotal = 0;
  let emiSyncedTotal = 0;
  const categoryMap = new Map<ExpenseCategory, number>();
  if (mealsTotal > 0) {
    categoryMap.set("Meals", mealsTotal);
  }

  for (const exp of expenses) {
    expensesTotal += exp.amount;
    if (exp.emi_installment_id) {
      emiSyncedTotal += exp.amount;
    }
    categoryMap.set(exp.category, (categoryMap.get(exp.category) ?? 0) + exp.amount);
  }

  const combinedTotal = mealsTotal + expensesTotal;
  const categoryTotals = [...categoryMap.entries()]
    .map(([category, amount]) => ({
      category,
      amount,
      share: combinedTotal > 0 ? amount / combinedTotal : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const today = getTodayDateKey();
  const currentMonthKey = getMonthKey();
  const [yearNum, monthNum] = monthKey.split("-").map(Number);
  const daysInMonth = new Date(yearNum, monthNum, 0).getDate();
  const elapsedDays =
    monthKey === currentMonthKey
      ? Math.max(1, Number(today.split("-")[2]))
      : monthKey < currentMonthKey
        ? daysInMonth
        : 1;
  const monthElapsedRatio = elapsedDays / daysInMonth;

  const budgetPacing: BudgetPacingItem[] = budgets.map((budget) => {
    const spent = categoryMap.get(budget.category) ?? 0;
    const ratio = budget.amount > 0 ? spent / budget.amount : 0;
    let status: BudgetPacingItem["status"] = "on_track";
    if (ratio >= 1) {
      status = "over";
    } else if (ratio >= 0.85 || ratio > monthElapsedRatio + 0.12) {
      status = "watch";
    }
    return {
      category: budget.category,
      budget: budget.amount,
      spent,
      remaining: budget.amount - spent,
      ratio,
      status,
    };
  });

  const totalBudgeted = budgets.reduce((acc, item) => acc + item.amount, 0);
  const totalSpentAgainstBudget = budgetPacing.reduce((acc, item) => acc + item.spent, 0);

  return {
    monthKey,
    mealsTotal,
    mealsUnpaid,
    mealsSettled,
    expensesTotal,
    emiSyncedTotal,
    combinedTotal,
    categoryTotals,
    budgetPacing,
    totalBudgeted,
    totalSpentAgainstBudget,
    dailyAverageSpend: combinedTotal / Math.max(1, elapsedDays),
  };
}

export async function getMonthlyAnalytics(
  accountId: string,
  monthKey: string,
): Promise<MonthlyAnalyticsSummary> {
  const db = await getDb();
  const [mealLogs, expenses, budgets] = await Promise.all([
    db.getAllAsync<MealLog>(
      "SELECT * FROM drachma_meal_logs WHERE account_id = ? AND date LIKE ?",
      [accountId, `${monthKey}-%`],
    ),
    db.getAllAsync<ExpenseRecord>(
      "SELECT * FROM drachma_expenses WHERE account_id = ? AND date LIKE ?",
      [accountId, `${monthKey}-%`],
    ),
    listBudgetsByMonth(accountId, monthKey),
  ]);

  return computeMonthlyAnalyticsFromData(monthKey, mealLogs, expenses, budgets);
}

export async function getYearlyReport(
  accountId: string,
  year: number,
): Promise<{
  year: number;
  months: YearlyMonthBreakdown[];
  totalMeals: number;
  totalExpenses: number;
  totalEmi: number;
  grandTotal: number;
}> {
  const db = await getDb();
  const [mealRows, expenseRows] = await Promise.all([
    db.getAllAsync<{ monthKey: string; mealsTotal: number; mealsUnpaid: number }>(
      `SELECT
         substr(date, 1, 7) as monthKey,
         COALESCE(SUM(unit_price * quantity), 0) as mealsTotal,
         COALESCE(SUM(CASE WHEN is_settled = 0 THEN unit_price * quantity ELSE 0 END), 0) as mealsUnpaid
       FROM drachma_meal_logs
       WHERE account_id = ? AND date LIKE ?
       GROUP BY substr(date, 1, 7)`,
      [accountId, `${year}-%`],
    ),
    db.getAllAsync<{ monthKey: string; expensesTotal: number; emiTotal: number }>(
      `SELECT
         substr(date, 1, 7) as monthKey,
         COALESCE(SUM(amount), 0) as expensesTotal,
         COALESCE(SUM(CASE WHEN emi_installment_id IS NOT NULL THEN amount ELSE 0 END), 0) as emiTotal
       FROM drachma_expenses
       WHERE account_id = ? AND date LIKE ?
       GROUP BY substr(date, 1, 7)`,
      [accountId, `${year}-%`],
    ),
  ]);

  const mealsByMonth = new Map(mealRows.map((row) => [row.monthKey, row]));
  const expensesByMonth = new Map(expenseRows.map((row) => [row.monthKey, row]));

  const months: YearlyMonthBreakdown[] = [];
  let totalMeals = 0;
  let totalExpenses = 0;
  let totalEmi = 0;

  for (let m = 1; m <= 12; m += 1) {
    const monthKey = `${year}-${String(m).padStart(2, "0")}`;
    const monthLabel = new Date(year, m - 1, 1).toLocaleDateString([], { month: "short" });
    const mealRow = mealsByMonth.get(monthKey);
    const expRow = expensesByMonth.get(monthKey);

    const mealsTotal = mealRow?.mealsTotal ?? 0;
    const mealsUnpaid = mealRow?.mealsUnpaid ?? 0;
    const expensesTotal = expRow?.expensesTotal ?? 0;
    const emiTotal = expRow?.emiTotal ?? 0;

    totalMeals += mealsTotal;
    totalExpenses += expensesTotal;
    totalEmi += emiTotal;

    months.push({
      monthKey,
      monthLabel,
      mealsTotal,
      mealsUnpaid,
      expensesTotal,
      emiTotal,
      combinedTotal: mealsTotal + expensesTotal,
    });
  }

  return {
    year,
    months,
    totalMeals,
    totalExpenses,
    totalEmi,
    grandTotal: totalMeals + totalExpenses,
  };
}

export async function exportDrachmaBackupJson(accountId: string): Promise<string> {
  const db = await getDb();
  const [
    account,
    settings,
    mealTemplates,
    mealLogs,
    dayNotes,
    mealSettlements,
    expenses,
    emiPlans,
    emiInstallments,
    budgets,
  ] = await Promise.all([
    db.getFirstAsync<DrachmaAccount>(
      "SELECT id, name, email, is_active, sync_endpoint, last_synced_at, created_at, updated_at FROM drachma_accounts WHERE id = ?",
      [accountId],
    ),
    getDrachmaSettings(accountId),
    db.getAllAsync<MealTemplate>("SELECT * FROM drachma_meal_templates WHERE account_id = ?", [accountId]),
    db.getAllAsync<MealLog>("SELECT * FROM drachma_meal_logs WHERE account_id = ?", [accountId]),
    db.getAllAsync<DrachmaDayNote>("SELECT * FROM drachma_day_notes WHERE account_id = ?", [accountId]),
    db.getAllAsync<MealSettlement>("SELECT * FROM drachma_meal_settlements WHERE account_id = ?", [accountId]),
    db.getAllAsync<ExpenseRecord>("SELECT * FROM drachma_expenses WHERE account_id = ?", [accountId]),
    db.getAllAsync<EmiPlan>("SELECT * FROM drachma_emi_plans WHERE account_id = ?", [accountId]),
    db.getAllAsync<EmiInstallment>("SELECT * FROM drachma_emi_installments WHERE account_id = ?", [accountId]),
    db.getAllAsync<CategoryBudget>("SELECT * FROM drachma_budgets WHERE account_id = ?", [accountId]),
  ]);

  const payload: DrachmaBackupPayload = {
    version: 1,
    app: "drachma",
    exportedAt: nowIso(),
    account: {
      name: account?.name ?? "Personal",
      email: account?.email ?? "personal@drachma.local",
    },
    settings: {
      currency_code: settings.currency_code,
      monthly_meal_budget: settings.monthly_meal_budget,
    },
    mealTemplates,
    mealLogs,
    dayNotes,
    mealSettlements,
    expenses,
    emiPlans,
    emiInstallments,
    budgets,
  };

  return JSON.stringify(payload, null, 2);
}

export async function importDrachmaBackupJson(
  accountId: string,
  rawJson: string,
  mode: "merge" | "replace",
): Promise<{ importedCount: number }> {
  let parsed: Partial<DrachmaBackupPayload>;
  try {
    parsed = JSON.parse(rawJson) as Partial<DrachmaBackupPayload>;
  } catch {
    throw new Error("Selected file is not valid JSON.");
  }

  if (parsed.app !== "drachma" || !Array.isArray(parsed.expenses) || !Array.isArray(parsed.mealLogs)) {
    throw new Error("This file is not a valid Drachma JSON backup.");
  }

  const timestamp = nowIso();
  let importedCount = 0;

  await withTransaction(async (tx) => {
    if (mode === "replace") {
      await tx.runAsync("DELETE FROM drachma_meal_logs WHERE account_id = ?", [accountId]);
      await tx.runAsync("DELETE FROM drachma_meal_templates WHERE account_id = ?", [accountId]);
      await tx.runAsync("DELETE FROM drachma_day_notes WHERE account_id = ?", [accountId]);
      await tx.runAsync("DELETE FROM drachma_meal_settlements WHERE account_id = ?", [accountId]);
      await tx.runAsync("DELETE FROM drachma_expenses WHERE account_id = ?", [accountId]);
      await tx.runAsync("DELETE FROM drachma_emi_installments WHERE account_id = ?", [accountId]);
      await tx.runAsync("DELETE FROM drachma_emi_plans WHERE account_id = ?", [accountId]);
      await tx.runAsync("DELETE FROM drachma_budgets WHERE account_id = ?", [accountId]);
    }

    for (const tpl of parsed.mealTemplates ?? []) {
      await tx.runAsync(
        `INSERT OR REPLACE INTO drachma_meal_templates
         (id, account_id, name, price, sort_order, is_active, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          tpl.id,
          accountId,
          tpl.name,
          tpl.price,
          tpl.sort_order ?? 0,
          tpl.is_active ?? 1,
          tpl.created_at ?? timestamp,
          tpl.updated_at ?? timestamp,
        ],
      );
      importedCount += 1;
    }

    for (const settle of parsed.mealSettlements ?? []) {
      await tx.runAsync(
        `INSERT OR REPLACE INTO drachma_meal_settlements
         (id, account_id, settled_up_to_date, amount, meal_count, note, settled_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          settle.id,
          accountId,
          settle.settled_up_to_date,
          settle.amount,
          settle.meal_count,
          settle.note ?? null,
          settle.settled_at ?? timestamp,
        ],
      );
      importedCount += 1;
    }

    for (const log of parsed.mealLogs ?? []) {
      await tx.runAsync(
        `INSERT OR REPLACE INTO drachma_meal_logs
         (id, account_id, date, template_id, template_name, unit_price, quantity, is_settled, settlement_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          log.id,
          accountId,
          log.date,
          log.template_id,
          log.template_name,
          log.unit_price,
          log.quantity ?? 1,
          log.is_settled ?? 0,
          log.settlement_id ?? null,
          log.created_at ?? timestamp,
          log.updated_at ?? timestamp,
        ],
      );
      importedCount += 1;
    }

    for (const note of parsed.dayNotes ?? []) {
      await tx.runAsync(
        `INSERT OR REPLACE INTO drachma_day_notes (id, account_id, date, note, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          note.id,
          accountId,
          note.date,
          note.note,
          note.created_at ?? timestamp,
          note.updated_at ?? timestamp,
        ],
      );
      importedCount += 1;
    }

    for (const exp of parsed.expenses ?? []) {
      await tx.runAsync(
        `INSERT OR REPLACE INTO drachma_expenses
         (id, account_id, date, title, amount, category, note, receipt_uri, emi_installment_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          exp.id,
          accountId,
          exp.date,
          exp.title,
          exp.amount,
          exp.category,
          exp.note ?? null,
          exp.receipt_uri ?? null,
          exp.emi_installment_id ?? null,
          exp.created_at ?? timestamp,
          exp.updated_at ?? timestamp,
        ],
      );
      importedCount += 1;
    }

    for (const plan of parsed.emiPlans ?? []) {
      await tx.runAsync(
        `INSERT OR REPLACE INTO drachma_emi_plans
         (id, account_id, title, lender, monthly_amount, total_installments, start_date, due_day, sync_to_expenses, is_archived, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          plan.id,
          accountId,
          plan.title,
          plan.lender ?? null,
          plan.monthly_amount,
          plan.total_installments,
          plan.start_date,
          plan.due_day ?? 5,
          plan.sync_to_expenses ?? 1,
          plan.is_archived ?? 0,
          plan.created_at ?? timestamp,
          plan.updated_at ?? timestamp,
        ],
      );
      importedCount += 1;
    }

    for (const inst of parsed.emiInstallments ?? []) {
      await tx.runAsync(
        `INSERT OR REPLACE INTO drachma_emi_installments
         (id, account_id, plan_id, installment_number, due_date, amount, is_paid, paid_at, synced_expense_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          inst.id,
          accountId,
          inst.plan_id,
          inst.installment_number,
          inst.due_date,
          inst.amount,
          inst.is_paid ?? 0,
          inst.paid_at ?? null,
          inst.synced_expense_id ?? null,
          inst.created_at ?? timestamp,
          inst.updated_at ?? timestamp,
        ],
      );
      importedCount += 1;
    }

    for (const bdg of parsed.budgets ?? []) {
      await tx.runAsync(
        `INSERT OR REPLACE INTO drachma_budgets (id, account_id, month_key, category, amount, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          bdg.id,
          accountId,
          bdg.month_key,
          bdg.category,
          bdg.amount,
          bdg.created_at ?? timestamp,
          bdg.updated_at ?? timestamp,
        ],
      );
      importedCount += 1;
    }
  });

  if (parsed.settings?.currency_code) {
    await updateDrachmaSettings(accountId, {
      currency_code: parsed.settings.currency_code,
      monthly_meal_budget: parsed.settings.monthly_meal_budget ?? 0,
    });
  }

  return { importedCount };
}
