import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useAppContext } from "@/context/AppContext";
import { getMonthKey, getTodayDateKey } from "@/utils/formatters";
import {
  compactDrachmaStorage,
  createAccount,
  ensureDefaultAccount,
  getActiveAccount,
  getDrachmaSettings,
  getPendingSyncCount,
  listAccounts,
  signInAccount,
  signOutAccount,
  switchAccount,
  syncAccountData,
  SyncExecutionResult,
  updateAccountSyncConfig,
  updateDrachmaSettings,
} from "../db/accounts";
import {
  computeMonthlyAnalyticsFromData,
  copyPreviousMonthBudgets,
  getYearlyReport,
  importDrachmaBackupJson,
  listBudgetsByMonth,
  MonthlyAnalyticsSummary,
  upsertBudget,
} from "../db/budgetsAndReports";
import {
  createEmiPlan,
  deleteEmiPlan,
  listEmiPlansWithInstallments,
  toggleEmiInstallmentPaid,
  updateEmiPlanSyncSetting,
} from "../db/emis";
import { createExpense, deleteExpense, listExpensesByMonth, updateExpense } from "../db/expenses";
import {
  buildMealDaySummaries,
  bulkMarkMeals,
  deleteMealTemplate,
  getMealLogsByMonth,
  getMealNotesByMonth,
  getUnpaidMealsSummary,
  listMealSettlements,
  listMealTemplates,
  saveDrachmaDayNote,
  saveMealTemplate,
  setMealQuantityForDate,
  settleMealsUpToDate,
  toggleMealForDate,
  unsettlePayment,
} from "../db/meals";
import {
  CategoryBudget,
  CurrencyCode,
  DrachmaAccount,
  DrachmaDayNote,
  DrachmaSettings,
  EmiPlanWithInstallments,
  ExpenseCategory,
  ExpenseRecord,
  MealDaySummary,
  MealLog,
  MealSettlement,
  MealTemplate,
  YearlyMonthBreakdown,
} from "../types";

export type DrachmaState = {
  ready: boolean;
  loading: boolean;
  account: DrachmaAccount | null;
  accounts: DrachmaAccount[];
  settings: DrachmaSettings;
  pendingSyncCount: number;
  monthKey: string;
  selectedYear: number;
  mealTemplates: MealTemplate[];
  mealLogs: MealLog[];
  mealNotes: DrachmaDayNote[];
  mealDaySummaries: MealDaySummary[];
  mealSettlements: MealSettlement[];
  allUnpaidSummary: { mealCount: number; entryCount: number; totalAmount: number; earliestDate: string | null };
  expenses: ExpenseRecord[];
  emiPlans: EmiPlanWithInstallments[];
  budgets: CategoryBudget[];
  analytics: MonthlyAnalyticsSummary | null;
  yearlyReport: {
    year: number;
    months: YearlyMonthBreakdown[];
    totalMeals: number;
    totalExpenses: number;
    totalEmi: number;
    grandTotal: number;
  } | null;
};

type DrachmaContextValue = {
  state: DrachmaState;
  refreshDrachma: () => Promise<void>;
  setMonthKey: (monthKey: string) => Promise<void>;
  setSelectedYear: (year: number) => Promise<void>;
  actions: {
    createAccount: (params: { name: string; email: string; password: string; currencyCode?: CurrencyCode }) => Promise<void>;
    signInAccount: (params: { email: string; password: string }) => Promise<void>;
    switchAccount: (accountId: string) => Promise<void>;
    signOutAccount: () => Promise<void>;
    updateSyncConfig: (endpoint: string | null, token?: string | null) => Promise<void>;
    syncNow: () => Promise<SyncExecutionResult | null>;
    compactStorage: () => Promise<void>;
    updateCurrency: (currencyCode: CurrencyCode) => Promise<void>;
    saveMealTemplate: (input: { id?: string; name: string; price: number; isActive?: boolean }) => Promise<void>;
    deleteMealTemplate: (templateId: string) => Promise<void>;
    toggleMeal: (date: string, template: MealTemplate) => Promise<void>;
    setMealQuantity: (date: string, template: MealTemplate, quantity: number) => Promise<void>;
    bulkMarkMeals: (params: {
      startDate: string;
      endDate: string;
      templates: MealTemplate[];
      mode: "mark" | "clear";
      weekdaysOnly?: boolean;
    }) => Promise<void>;
    saveDayNote: (date: string, note: string) => Promise<void>;
    settleMeals: (params: { upToDate: string; note?: string; alsoLogExpense?: boolean }) => Promise<void>;
    unsettlePayment: (settlementId: string) => Promise<void>;
    createExpense: (input: {
      date: string;
      title: string;
      amount: number;
      category: ExpenseCategory;
      note?: string | null;
      receiptUri?: string | null;
    }) => Promise<void>;
    updateExpense: (
      expenseId: string,
      input: {
        date: string;
        title: string;
        amount: number;
        category: ExpenseCategory;
        note?: string | null;
        receiptUri?: string | null;
      },
    ) => Promise<void>;
    deleteExpense: (expenseId: string) => Promise<void>;
    createEmiPlan: (input: {
      title: string;
      lender?: string | null;
      monthlyAmount: number;
      totalInstallments: number;
      startDate: string;
      dueDay?: number;
      initialPaidCount?: number;
      syncToExpenses: boolean;
    }) => Promise<void>;
    toggleEmiInstallment: (installmentId: string, syncToExpense?: boolean) => Promise<void>;
    updateEmiSync: (planId: string, syncToExpenses: boolean) => Promise<void>;
    deleteEmiPlan: (planId: string) => Promise<void>;
    upsertBudget: (category: ExpenseCategory, amount: number) => Promise<void>;
    copyPreviousBudgets: () => Promise<void>;
    importBackup: (rawJson: string, mode: "merge" | "replace") => Promise<void>;
  };
};

const initialMonth = getMonthKey();
const initialYear = Number(getTodayDateKey().slice(0, 4));

const DEFAULT_SETTINGS: DrachmaSettings = {
  account_id: "local-default",
  currency_code: "INR",
  monthly_meal_budget: 0,
  updated_at: "",
};

const DrachmaContext = createContext<DrachmaContextValue | null>(null);

export function DrachmaProvider({
  active = true,
  children,
}: {
  active?: boolean;
  children: React.ReactNode;
}) {
  const { pushToast } = useAppContext();
  const hasLoadedOnceRef = useRef(false);
  const [state, setState] = useState<DrachmaState>({
    ready: false,
    loading: false,
    account: null,
    accounts: [],
    settings: DEFAULT_SETTINGS,
    pendingSyncCount: 0,
    monthKey: initialMonth,
    selectedYear: initialYear,
    mealTemplates: [],
    mealLogs: [],
    mealNotes: [],
    mealDaySummaries: buildMealDaySummaries(initialMonth, [], []),
    mealSettlements: [],
    allUnpaidSummary: { mealCount: 0, entryCount: 0, totalAmount: 0, earliestDate: null },
    expenses: [],
    emiPlans: [],
    budgets: [],
    analytics: null,
    yearlyReport: null,
  });

  const loadFor = useCallback(async (monthKey: string, selectedYear: number, allowAutoSeed = false) => {
    setState((prev) => ({ ...prev, loading: true }));
    try {
      let active = await getActiveAccount();
      if (!active && allowAutoSeed) {
        active = await ensureDefaultAccount();
      }
      const accounts = await listAccounts();

      if (!active) {
        setState((prev) => ({
          ...prev,
          ready: true,
          loading: false,
          account: null,
          accounts,
          monthKey,
          selectedYear,
        }));
        return;
      }

      const [
        settings,
        pendingSyncCount,
        mealTemplates,
        mealLogs,
        mealNotes,
        mealSettlements,
        allUnpaidSummary,
        expenses,
        emiPlans,
        budgets,
        yearlyReport,
      ] = await Promise.all([
        getDrachmaSettings(active.id),
        getPendingSyncCount(active.id),
        listMealTemplates(active.id),
        getMealLogsByMonth(active.id, monthKey),
        getMealNotesByMonth(active.id, monthKey),
        listMealSettlements(active.id),
        getUnpaidMealsSummary(active.id, "9999-12-31"),
        listExpensesByMonth(active.id, monthKey),
        listEmiPlansWithInstallments(active.id),
        listBudgetsByMonth(active.id, monthKey),
        getYearlyReport(active.id, selectedYear),
      ]);

      const analytics = computeMonthlyAnalyticsFromData(monthKey, mealLogs, expenses, budgets);

      setState({
        ready: true,
        loading: false,
        account: active,
        accounts,
        settings,
        pendingSyncCount,
        monthKey,
        selectedYear,
        mealTemplates,
        mealLogs,
        mealNotes,
        mealDaySummaries: buildMealDaySummaries(monthKey, mealLogs, mealNotes),
        mealSettlements,
        allUnpaidSummary,
        expenses,
        emiPlans,
        budgets,
        analytics,
        yearlyReport,
      });
    } catch (error) {
      setState((prev) => ({ ...prev, ready: true, loading: false }));
      pushToast("error", error instanceof Error ? error.message : "Could not load Drachma data.");
    }
  }, [pushToast]);

  useEffect(() => {
    if (!active || hasLoadedOnceRef.current) {
      return;
    }
    hasLoadedOnceRef.current = true;
    void loadFor(initialMonth, initialYear, true);
  }, [active, loadFor]);

  const refreshDrachma = useCallback(async () => {
    await loadFor(state.monthKey, state.selectedYear, false);
  }, [loadFor, state.monthKey, state.selectedYear]);

  const setMonthKey = useCallback(
    async (monthKey: string) => {
      await loadFor(monthKey, state.selectedYear, false);
    },
    [loadFor, state.selectedYear],
  );

  const setSelectedYear = useCallback(
    async (year: number) => {
      await loadFor(state.monthKey, year, false);
    },
    [loadFor, state.monthKey],
  );

  const requireAccountId = useCallback(() => {
    if (!state.account) {
      throw new Error("Sign in to a Drachma account first.");
    }
    return state.account.id;
  }, [state.account]);

  const runAction = useCallback(
    async (fn: () => Promise<void>, successMessage?: string) => {
      try {
        await fn();
        await loadFor(state.monthKey, state.selectedYear, false);
        if (successMessage) {
          pushToast("success", successMessage);
        }
      } catch (error) {
        pushToast("error", error instanceof Error ? error.message : "Action failed.");
      }
    },
    [loadFor, pushToast, state.monthKey, state.selectedYear],
  );

  const value = useMemo<DrachmaContextValue>(
    () => ({
      state,
      refreshDrachma,
      setMonthKey,
      setSelectedYear,
      actions: {
        createAccount: async (params) => {
          await runAction(async () => {
            await createAccount(params);
          }, "Account created and signed in.");
        },
        signInAccount: async (params) => {
          await runAction(async () => {
            await signInAccount(params);
          }, "Signed in.");
        },
        switchAccount: async (accountId) => {
          await runAction(async () => {
            await switchAccount(accountId);
          }, "Switched account.");
        },
        signOutAccount: async () => {
          await runAction(async () => {
            await signOutAccount();
          }, "Signed out.");
        },
        updateSyncConfig: async (endpoint, token) => {
          await runAction(async () => {
            const accountId = requireAccountId();
            await updateAccountSyncConfig(accountId, endpoint, token);
          }, "Sync settings updated.");
        },
        syncNow: async () => {
          try {
            const accountId = requireAccountId();
            const result = await syncAccountData(accountId);
            await loadFor(state.monthKey, state.selectedYear, false);
            pushToast("success", result.message);
            return result;
          } catch (error) {
            pushToast("error", error instanceof Error ? error.message : "Sync failed.");
            return null;
          }
        },
        compactStorage: async () => {
          try {
            const accountId = requireAccountId();
            const res = await compactDrachmaStorage(accountId);
            await loadFor(state.monthKey, state.selectedYear, false);
            pushToast(
              "success",
              `Storage optimized (${res.purgedQueueRows} queue rows, ${res.removedOrphanReceipts} orphan files cleaned).`,
            );
          } catch (error) {
            pushToast("error", error instanceof Error ? error.message : "Could not compact storage.");
          }
        },
        updateCurrency: async (currencyCode) => {
          await runAction(async () => {
            const accountId = requireAccountId();
            await updateDrachmaSettings(accountId, { currency_code: currencyCode });
          }, `Currency changed to ${currencyCode}.`);
        },
        saveMealTemplate: async (input) => {
          await runAction(async () => {
            const accountId = requireAccountId();
            await saveMealTemplate(accountId, input);
          }, input.id ? "Meal template updated." : "Meal template added.");
        },
        deleteMealTemplate: async (templateId) => {
          await runAction(async () => {
            const accountId = requireAccountId();
            await deleteMealTemplate(accountId, templateId);
          }, "Meal template removed.");
        },
        toggleMeal: async (date, template) => {
          await runAction(async () => {
            const accountId = requireAccountId();
            await toggleMealForDate(accountId, date, template);
          });
        },
        setMealQuantity: async (date, template, quantity) => {
          await runAction(async () => {
            const accountId = requireAccountId();
            await setMealQuantityForDate(accountId, date, template, quantity);
          });
        },
        bulkMarkMeals: async (params) => {
          try {
            const accountId = requireAccountId();
            const res = await bulkMarkMeals(accountId, params);
            await loadFor(state.monthKey, state.selectedYear, false);
            pushToast(
              "success",
              params.mode === "mark"
                ? `Marked ${res.affectedEntries} meal ${res.affectedEntries === 1 ? "entry" : "entries"} across ${res.affectedDays} days.`
                : `Cleared ${res.affectedEntries} unpaid meal ${res.affectedEntries === 1 ? "entry" : "entries"}.`,
            );
          } catch (error) {
            pushToast("error", error instanceof Error ? error.message : "Bulk update failed.");
          }
        },
        saveDayNote: async (date, note) => {
          await runAction(async () => {
            const accountId = requireAccountId();
            await saveDrachmaDayNote(accountId, date, note);
          }, note.trim() ? "Meal day note saved." : "Meal day note removed.");
        },
        settleMeals: async ({ upToDate, note, alsoLogExpense }) => {
          await runAction(async () => {
            const accountId = requireAccountId();
            const settlement = await settleMealsUpToDate(accountId, { upToDate, note });
            if (alsoLogExpense) {
              await createExpense(accountId, {
                date: upToDate,
                title: `Meal settlement (${settlement.meal_count} meals)`,
                amount: settlement.amount,
                category: "Meals",
                note: note?.trim() || `Settled meals up to ${upToDate}`,
              });
            }
          }, "Unpaid meals settled.");
        },
        unsettlePayment: async (settlementId) => {
          await runAction(async () => {
            const accountId = requireAccountId();
            await unsettlePayment(accountId, settlementId);
          }, "Settlement reversed.");
        },
        createExpense: async (input) => {
          await runAction(async () => {
            const accountId = requireAccountId();
            await createExpense(accountId, input);
          }, "Expense logged.");
        },
        updateExpense: async (expenseId, input) => {
          await runAction(async () => {
            const accountId = requireAccountId();
            await updateExpense(accountId, expenseId, input);
          }, "Expense updated.");
        },
        deleteExpense: async (expenseId) => {
          await runAction(async () => {
            const accountId = requireAccountId();
            await deleteExpense(accountId, expenseId);
          }, "Expense deleted.");
        },
        createEmiPlan: async (input) => {
          await runAction(async () => {
            const accountId = requireAccountId();
            await createEmiPlan(accountId, input);
          }, "EMI plan added.");
        },
        toggleEmiInstallment: async (installmentId, syncToExpense) => {
          try {
            const accountId = requireAccountId();
            const res = await toggleEmiInstallmentPaid(accountId, installmentId, { syncToExpense });
            await loadFor(state.monthKey, state.selectedYear, false);
            pushToast(
              "success",
              res.isPaid
                ? res.syncedExpenseCreated
                  ? "Installment marked paid and synced to Expenses."
                  : "Installment marked paid."
                : "Installment marked unpaid.",
            );
          } catch (error) {
            pushToast("error", error instanceof Error ? error.message : "Could not update installment.");
          }
        },
        updateEmiSync: async (planId, syncToExpenses) => {
          await runAction(async () => {
            const accountId = requireAccountId();
            await updateEmiPlanSyncSetting(accountId, planId, syncToExpenses);
          }, "EMI expense sync updated.");
        },
        deleteEmiPlan: async (planId) => {
          await runAction(async () => {
            const accountId = requireAccountId();
            await deleteEmiPlan(accountId, planId);
          }, "EMI plan deleted.");
        },
        upsertBudget: async (category, amount) => {
          await runAction(async () => {
            const accountId = requireAccountId();
            await upsertBudget(accountId, state.monthKey, category, amount);
          }, amount > 0 ? `${category} budget saved.` : `${category} budget cleared.`);
        },
        copyPreviousBudgets: async () => {
          try {
            const accountId = requireAccountId();
            const count = await copyPreviousMonthBudgets(accountId, state.monthKey);
            await loadFor(state.monthKey, state.selectedYear, false);
            pushToast("success", `Copied ${count} category ${count === 1 ? "budget" : "budgets"} from last month.`);
          } catch (error) {
            pushToast("error", error instanceof Error ? error.message : "Could not copy previous budgets.");
          }
        },
        importBackup: async (rawJson, mode) => {
          try {
            const accountId = requireAccountId();
            const res = await importDrachmaBackupJson(accountId, rawJson, mode);
            await loadFor(state.monthKey, state.selectedYear, false);
            pushToast("success", `Imported ${res.importedCount} records.`);
          } catch (error) {
            pushToast("error", error instanceof Error ? error.message : "Could not restore backup.");
          }
        },
      },
    }),
    [loadFor, pushToast, refreshDrachma, requireAccountId, runAction, setMonthKey, setSelectedYear, state],
  );

  return <DrachmaContext.Provider value={value}>{children}</DrachmaContext.Provider>;
}

export function useDrachma() {
  const ctx = useContext(DrachmaContext);
  if (!ctx) {
    throw new Error("useDrachma must be used within DrachmaProvider");
  }
  return ctx;
}
