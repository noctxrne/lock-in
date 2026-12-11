import { getDb, withTransaction } from "@/db/client";
import { getTodayDateKey } from "@/utils/formatters";
import { EmiInstallment, EmiPlan, EmiPlanWithInstallments, ExpenseRecord } from "../types";
import { createId, enqueueSync, nowIso } from "./helpers";

function computeInstallmentDueDate(startDate: string, dueDay: number, indexZeroBased: number): string {
  const [startYear, startMonth] = startDate.split("-").map(Number);
  const totalMonths = startMonth - 1 + indexZeroBased;
  const year = startYear + Math.floor(totalMonths / 12);
  const month = (totalMonths % 12) + 1;
  const maxDayInMonth = new Date(year, month, 0).getDate();
  const safeDay = Math.min(Math.max(1, dueDay), maxDayInMonth);
  return `${year}-${String(month).padStart(2, "0")}-${String(safeDay).padStart(2, "0")}`;
}

export async function listEmiPlansWithInstallments(accountId: string): Promise<EmiPlanWithInstallments[]> {
  const db = await getDb();
  const [plans, installments] = await Promise.all([
    db.getAllAsync<EmiPlan>(
      "SELECT * FROM drachma_emi_plans WHERE account_id = ? AND is_archived = 0 ORDER BY created_at DESC",
      [accountId],
    ),
    db.getAllAsync<EmiInstallment>(
      "SELECT * FROM drachma_emi_installments WHERE account_id = ? ORDER BY installment_number ASC",
      [accountId],
    ),
  ]);

  const byPlan = new Map<string, EmiInstallment[]>();
  for (const item of installments) {
    const list = byPlan.get(item.plan_id) ?? [];
    list.push(item);
    byPlan.set(item.plan_id, list);
  }

  return plans.map((plan) => {
    const planInstallments = byPlan.get(plan.id) ?? [];
    let paidCount = 0;
    let remainingAmount = 0;
    let nextDueInstallment: EmiInstallment | null = null;

    for (const inst of planInstallments) {
      if (inst.is_paid === 1) {
        paidCount += 1;
      } else {
        remainingAmount += inst.amount;
        if (!nextDueInstallment) {
          nextDueInstallment = inst;
        }
      }
    }

    return {
      ...plan,
      installments: planInstallments,
      paidCount,
      remainingAmount,
      nextDueInstallment,
    };
  });
}

export async function createEmiPlan(
  accountId: string,
  input: {
    title: string;
    lender?: string | null;
    monthlyAmount: number;
    totalInstallments: number;
    startDate: string;
    dueDay?: number;
    initialPaidCount?: number;
    syncToExpenses: boolean;
  },
): Promise<EmiPlan> {
  const title = input.title.trim();
  if (!title) {
    throw new Error("Enter a loan or EMI title.");
  }
  if (!Number.isFinite(input.monthlyAmount) || input.monthlyAmount <= 0) {
    throw new Error("Monthly EMI amount must be greater than 0.");
  }
  const total = Math.floor(input.totalInstallments);
  if (!Number.isFinite(total) || total < 1 || total > 360) {
    throw new Error("Total installments must be between 1 and 360.");
  }

  const startDay = Number(input.startDate.split("-")[2]) || 5;
  const dueDay = Math.min(31, Math.max(1, Math.floor(input.dueDay ?? startDay)));
  const initialPaid = Math.min(total, Math.max(0, Math.floor(input.initialPaidCount ?? 0)));
  const timestamp = nowIso();

  const plan: EmiPlan = {
    id: createId("emi"),
    account_id: accountId,
    title,
    lender: input.lender?.trim() || null,
    monthly_amount: Math.round(input.monthlyAmount * 100) / 100,
    total_installments: total,
    start_date: input.startDate,
    due_day: dueDay,
    sync_to_expenses: input.syncToExpenses ? 1 : 0,
    is_archived: 0,
    created_at: timestamp,
    updated_at: timestamp,
  };

  await withTransaction(async (tx) => {
    await tx.runAsync(
      `INSERT INTO drachma_emi_plans
       (id, account_id, title, lender, monthly_amount, total_installments, start_date, due_day, sync_to_expenses, is_archived, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
      [
        plan.id,
        accountId,
        plan.title,
        plan.lender,
        plan.monthly_amount,
        plan.total_installments,
        plan.start_date,
        plan.due_day,
        plan.sync_to_expenses,
        timestamp,
        timestamp,
      ],
    );
    await enqueueSync(tx, accountId, "emi_plan", plan.id, "upsert", plan);

    for (let i = 0; i < total; i += 1) {
      const dueDate = computeInstallmentDueDate(input.startDate, dueDay, i);
      const isPaid = i < initialPaid ? 1 : 0;
      const inst: EmiInstallment = {
        id: createId("inst"),
        account_id: accountId,
        plan_id: plan.id,
        installment_number: i + 1,
        due_date: dueDate,
        amount: plan.monthly_amount,
        is_paid: isPaid,
        paid_at: isPaid ? dueDate : null,
        synced_expense_id: null,
        created_at: timestamp,
        updated_at: timestamp,
      };
      await tx.runAsync(
        `INSERT INTO drachma_emi_installments
         (id, account_id, plan_id, installment_number, due_date, amount, is_paid, paid_at, synced_expense_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`,
        [
          inst.id,
          accountId,
          inst.plan_id,
          inst.installment_number,
          inst.due_date,
          inst.amount,
          inst.is_paid,
          inst.paid_at,
          timestamp,
          timestamp,
        ],
      );
      await enqueueSync(tx, accountId, "emi_installment", inst.id, "upsert", inst);
    }
  });

  return plan;
}

export async function toggleEmiInstallmentPaid(
  accountId: string,
  installmentId: string,
  options?: { syncToExpense?: boolean; paidDate?: string },
): Promise<{ isPaid: boolean; syncedExpenseCreated: boolean }> {
  const db = await getDb();
  const inst = await db.getFirstAsync<EmiInstallment>(
    "SELECT * FROM drachma_emi_installments WHERE id = ? AND account_id = ?",
    [installmentId, accountId],
  );
  if (!inst) {
    throw new Error("EMI installment not found.");
  }
  const plan = await db.getFirstAsync<EmiPlan>(
    "SELECT * FROM drachma_emi_plans WHERE id = ? AND account_id = ?",
    [inst.plan_id, accountId],
  );
  if (!plan) {
    throw new Error("EMI plan not found.");
  }

  const timestamp = nowIso();
  const nextPaid = inst.is_paid === 1 ? 0 : 1;
  let syncedExpenseCreated = false;

  await withTransaction(async (tx) => {
    if (nextPaid === 1) {
      const paidDate = options?.paidDate ?? getTodayDateKey();
      const shouldSync = options?.syncToExpense ?? plan.sync_to_expenses === 1;
      let syncedExpenseId: string | null = null;

      if (shouldSync) {
        const expense: ExpenseRecord = {
          id: createId("exp"),
          account_id: accountId,
          date: paidDate,
          title: `${plan.title} (${inst.installment_number}/${plan.total_installments})`,
          amount: inst.amount,
          category: "EMI & Loans",
          note: plan.lender ? `EMI · ${plan.lender}` : "EMI installment",
          receipt_uri: null,
          emi_installment_id: inst.id,
          created_at: timestamp,
          updated_at: timestamp,
        };
        await tx.runAsync(
          `INSERT INTO drachma_expenses
           (id, account_id, date, title, amount, category, note, receipt_uri, emi_installment_id, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?)`,
          [
            expense.id,
            accountId,
            expense.date,
            expense.title,
            expense.amount,
            expense.category,
            expense.note,
            expense.emi_installment_id,
            timestamp,
            timestamp,
          ],
        );
        await enqueueSync(tx, accountId, "expense", expense.id, "upsert", expense);
        syncedExpenseId = expense.id;
        syncedExpenseCreated = true;
      }

      await tx.runAsync(
        `UPDATE drachma_emi_installments
         SET is_paid = 1, paid_at = ?, synced_expense_id = ?, updated_at = ?
         WHERE id = ? AND account_id = ?`,
        [paidDate, syncedExpenseId, timestamp, inst.id, accountId],
      );
      await enqueueSync(tx, accountId, "emi_installment", inst.id, "upsert", {
        ...inst,
        is_paid: 1,
        paid_at: paidDate,
        synced_expense_id: syncedExpenseId,
        updated_at: timestamp,
      });
    } else {
      if (inst.synced_expense_id) {
        await tx.runAsync("DELETE FROM drachma_expenses WHERE id = ? AND account_id = ?", [
          inst.synced_expense_id,
          accountId,
        ]);
        await enqueueSync(tx, accountId, "expense", inst.synced_expense_id, "delete");
      }
      await tx.runAsync(
        `UPDATE drachma_emi_installments
         SET is_paid = 0, paid_at = NULL, synced_expense_id = NULL, updated_at = ?
         WHERE id = ? AND account_id = ?`,
        [timestamp, inst.id, accountId],
      );
      await enqueueSync(tx, accountId, "emi_installment", inst.id, "upsert", {
        ...inst,
        is_paid: 0,
        paid_at: null,
        synced_expense_id: null,
        updated_at: timestamp,
      });
    }
  });

  return { isPaid: nextPaid === 1, syncedExpenseCreated };
}

export async function updateEmiPlanSyncSetting(
  accountId: string,
  planId: string,
  syncToExpenses: boolean,
): Promise<void> {
  const timestamp = nowIso();
  await withTransaction(async (tx) => {
    await tx.runAsync(
      "UPDATE drachma_emi_plans SET sync_to_expenses = ?, updated_at = ? WHERE id = ? AND account_id = ?",
      [syncToExpenses ? 1 : 0, timestamp, planId, accountId],
    );
    await enqueueSync(tx, accountId, "emi_plan", planId, "upsert", {
      id: planId,
      sync_to_expenses: syncToExpenses ? 1 : 0,
      updated_at: timestamp,
    });
  });
}

export async function deleteEmiPlan(accountId: string, planId: string): Promise<void> {
  await withTransaction(async (tx) => {
    await tx.runAsync("DELETE FROM drachma_emi_plans WHERE id = ? AND account_id = ?", [
      planId,
      accountId,
    ]);
    await enqueueSync(tx, accountId, "emi_plan", planId, "delete");
  });
}
