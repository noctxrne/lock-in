export type AppMode = "lockin" | "drachma";

export type CurrencyCode = "INR" | "USD" | "EUR" | "GBP";

export type DrachmaAccount = {
  id: string;
  name: string;
  email: string;
  is_active: number;
  sync_endpoint: string | null;
  sync_token: string | null;
  last_synced_at: string | null;
  last_pulled_at: string | null;
  created_at: string;
  updated_at: string;
};

export type DrachmaSettings = {
  account_id: string;
  currency_code: CurrencyCode;
  monthly_meal_budget: number;
  updated_at: string;
};

export type MealTemplate = {
  id: string;
  account_id: string;
  name: string;
  price: number;
  sort_order: number;
  is_active: number;
  created_at: string;
  updated_at: string;
};

export type MealLog = {
  id: string;
  account_id: string;
  date: string;
  template_id: string;
  template_name: string;
  unit_price: number;
  quantity: number;
  is_settled: number;
  settlement_id: string | null;
  created_at: string;
  updated_at: string;
};

export type DrachmaDayNote = {
  id: string;
  account_id: string;
  date: string;
  note: string;
  created_at: string;
  updated_at: string;
};

export type MealSettlement = {
  id: string;
  account_id: string;
  settled_up_to_date: string;
  amount: number;
  meal_count: number;
  note: string | null;
  settled_at: string;
};

export type ExpenseCategory =
  | "Meals"
  | "Groceries"
  | "Coffee & Snacks"
  | "Food & Dining"
  | "Bills & Utilities"
  | "Travel & Fuel"
  | "Shopping"
  | "Health"
  | "Entertainment"
  | "EMI & Loans"
  | "Education"
  | "Other";

export type ExpenseRecord = {
  id: string;
  account_id: string;
  date: string;
  title: string;
  amount: number;
  category: ExpenseCategory;
  note: string | null;
  receipt_uri: string | null;
  emi_installment_id: string | null;
  created_at: string;
  updated_at: string;
};

export type EmiPlan = {
  id: string;
  account_id: string;
  title: string;
  lender: string | null;
  monthly_amount: number;
  total_installments: number;
  start_date: string;
  due_day: number;
  sync_to_expenses: number;
  is_archived: number;
  created_at: string;
  updated_at: string;
};

export type EmiInstallment = {
  id: string;
  account_id: string;
  plan_id: string;
  installment_number: number;
  due_date: string;
  amount: number;
  is_paid: number;
  paid_at: string | null;
  synced_expense_id: string | null;
  created_at: string;
  updated_at: string;
};

export type EmiPlanWithInstallments = EmiPlan & {
  installments: EmiInstallment[];
  paidCount: number;
  remainingAmount: number;
  nextDueInstallment: EmiInstallment | null;
};

export type CategoryBudget = {
  id: string;
  account_id: string;
  month_key: string;
  category: ExpenseCategory;
  amount: number;
  created_at: string;
  updated_at: string;
};

export type SyncQueueItem = {
  id: number;
  account_id: string;
  entity_type: string;
  entity_id: string;
  operation: "upsert" | "delete";
  payload_json: string | null;
  synced: number;
  created_at: string;
};

export type MealDaySummary = {
  date: string;
  logs: MealLog[];
  totalAmount: number;
  unpaidAmount: number;
  settledAmount: number;
  totalCount: number;
  note: DrachmaDayNote | null;
};

export type BudgetPacingItem = {
  category: ExpenseCategory;
  budget: number;
  spent: number;
  remaining: number;
  ratio: number;
  status: "on_track" | "watch" | "over";
};

export type YearlyMonthBreakdown = {
  monthKey: string;
  monthLabel: string;
  mealsTotal: number;
  mealsUnpaid: number;
  expensesTotal: number;
  emiTotal: number;
  combinedTotal: number;
};

export type DrachmaBackupPayload = {
  version: number;
  app: "drachma";
  exportedAt: string;
  account: {
    name: string;
    email: string;
  };
  settings: {
    currency_code: CurrencyCode;
    monthly_meal_budget: number;
  };
  mealTemplates: MealTemplate[];
  mealLogs: MealLog[];
  dayNotes: DrachmaDayNote[];
  mealSettlements: MealSettlement[];
  expenses: ExpenseRecord[];
  emiPlans: EmiPlan[];
  emiInstallments: EmiInstallment[];
  budgets: CategoryBudget[];
};
