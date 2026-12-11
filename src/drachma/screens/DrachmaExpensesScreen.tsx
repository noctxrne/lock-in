import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { AppIcon } from "@/components/AppIcon";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { MonthNavigator } from "@/components/MonthNavigator";
import { ProgressBar } from "@/components/ProgressBar";
import { Screen } from "@/components/Screen";
import { Section } from "@/components/Section";
import { SegmentedControl } from "@/components/SegmentedControl";
import { Tag } from "@/components/Tag";
import { MonthJumpModal } from "@/modals/MonthJumpModal";
import { useScreenHorizontalPadding, useThemeTokens } from "@/theme";
import { formatDateLabel, formatMonthYearLabel, getMonthKey, getTodayDateKey, shiftMonthKey } from "@/utils/formatters";
import { DrachmaSignedOutView } from "../components/DrachmaSignedOutView";
import { EXPENSE_LOG_CATEGORIES, formatCurrency, getCategoryMeta } from "../constants";
import { useDrachma } from "../context/DrachmaContext";
import { AccountAuthModal } from "../modals/AccountAuthModal";
import { EmiPlanModal } from "../modals/EmiPlanModal";
import { ExpenseDraft, ExpenseFormModal } from "../modals/ExpenseFormModal";
import { ExpenseCategory, ExpenseRecord } from "../types";
import { parseQuickExpenseInput } from "../utils/quickInputParser";

function shiftDayKey(dateKey: string, delta: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + delta);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}

export function DrachmaExpensesScreen() {
  const { state, setMonthKey, actions } = useDrachma();
  const tokens = useThemeTokens();
  const horizontalPadding = useScreenHorizontalPadding();

  const [mainTab, setMainTab] = useState<"Expenses" | "EMIs">("Expenses");
  const [viewMode, setViewMode] = useState<"Day view" | "Month list">("Day view");
  const [dayDate, setDayDate] = useState(getTodayDateKey());
  const [quickInput, setQuickInput] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<"All" | ExpenseCategory>("All");
  const [searchQuery, setSearchQuery] = useState("");

  const [expenseModalVisible, setExpenseModalVisible] = useState(false);
  const [editingExpense, setEditingExpense] = useState<ExpenseRecord | null>(null);
  const [expensePrefill, setExpensePrefill] = useState<Partial<ExpenseDraft> | null>(null);
  const [monthJumpVisible, setMonthJumpVisible] = useState(false);

  const [emiModalVisible, setEmiModalVisible] = useState(false);
  const [expandedPlanId, setExpandedPlanId] = useState<string | null>(null);
  const [authModalVisible, setAuthModalVisible] = useState(false);

  const currencyCode = state.settings.currency_code;

  const parsedQuick = useMemo(
    () => parseQuickExpenseInput(quickInput, viewMode === "Day view" ? dayDate : getTodayDateKey()),
    [dayDate, quickInput, viewMode],
  );

  const dayExpenses = useMemo(
    () => state.expenses.filter((item) => item.date === dayDate),
    [dayDate, state.expenses],
  );

  const dayTotal = useMemo(
    () => dayExpenses.reduce((sum, item) => sum + item.amount, 0),
    [dayExpenses],
  );

  const filteredMonthExpenses = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return state.expenses.filter((item) => {
      if (selectedCategory !== "All" && item.category !== selectedCategory) {
        return false;
      }
      if (query) {
        return (
          item.title.toLowerCase().includes(query) ||
          item.category.toLowerCase().includes(query) ||
          (item.note ?? "").toLowerCase().includes(query)
        );
      }
      return true;
    });
  }, [searchQuery, selectedCategory, state.expenses]);

  const monthFilteredTotal = useMemo(
    () => filteredMonthExpenses.reduce((sum, item) => sum + item.amount, 0),
    [filteredMonthExpenses],
  );

  const emiTotals = useMemo(() => {
    let monthlyCommitment = 0;
    let totalRemaining = 0;
    for (const plan of state.emiPlans) {
      if (plan.remainingAmount > 0) {
        monthlyCommitment += plan.monthly_amount;
      }
      totalRemaining += plan.remainingAmount;
    }
    return { monthlyCommitment, totalRemaining };
  }, [state.emiPlans]);

  const handleDayChange = (nextDate: string) => {
    setDayDate(nextDate);
    const nextMonth = nextDate.slice(0, 7);
    if (nextMonth !== state.monthKey) {
      void setMonthKey(nextMonth);
    }
  };

  const handleQuickLog = async () => {
    if (!parsedQuick.valid || !parsedQuick.amount) {
      return;
    }
    await actions.createExpense({
      date: parsedQuick.date,
      title: parsedQuick.title,
      amount: parsedQuick.amount,
      category: parsedQuick.category,
      note: parsedQuick.note,
    });
    setQuickInput("");
    const targetMonth = parsedQuick.date.slice(0, 7);
    if (targetMonth !== state.monthKey) {
      await setMonthKey(targetMonth);
    }
  };

  const openQuickEdit = () => {
    setEditingExpense(null);
    setExpensePrefill({
      title: parsedQuick.title,
      amount: parsedQuick.amount ? String(parsedQuick.amount) : "",
      category: parsedQuick.category,
      date: parsedQuick.date,
      note: parsedQuick.note ?? "",
    });
    setExpenseModalVisible(true);
  };

  const openAddExpense = () => {
    setEditingExpense(null);
    setExpensePrefill({
      date: viewMode === "Day view" ? dayDate : getTodayDateKey(),
    });
    setExpenseModalVisible(true);
  };

  if (!state.account) {
    return (
      <Screen title="Expenses" scroll={false}>
        <DrachmaSignedOutView onOpenAuth={() => setAuthModalVisible(true)} />
        <AccountAuthModal
          visible={authModalVisible}
          accounts={state.accounts}
          activeAccount={state.account}
          defaultCurrency={currencyCode}
          onClose={() => setAuthModalVisible(false)}
          onCreateAccount={actions.createAccount}
          onSignIn={actions.signInAccount}
          onSwitchAccount={actions.switchAccount}
          onUpdateSyncConfig={actions.updateSyncConfig}
        />
      </Screen>
    );
  }

  const renderExpenseRow = (exp: ExpenseRecord) => {
    const meta = getCategoryMeta(exp.category);
    return (
      <Pressable
        key={exp.id}
        accessibilityRole="button"
        accessibilityLabel={`${exp.title}, ${formatCurrency(exp.amount, currencyCode)}`}
        onPress={() => {
          setEditingExpense(exp);
          setExpensePrefill(null);
          setExpenseModalVisible(true);
        }}
        style={({ pressed }) => [
          styles.expenseCard,
          {
            backgroundColor: pressed ? tokens.colors.surfaceAlt : tokens.colors.surface,
            borderColor: tokens.colors.line,
            borderRadius: tokens.radius.card,
          },
        ]}
      >
        <View style={[styles.catBadge, { backgroundColor: tokens.colors.surfaceAlt }]}>
          <AppIcon name={meta.icon} size="inline" color={meta.color} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <View style={styles.expTitleRow}>
            <Text numberOfLines={1} style={[tokens.typography.bodyMedium, { color: tokens.colors.ink, flex: 1 }]}>
              {exp.title}
            </Text>
            <Text style={[tokens.typography.heading, tokens.tabularNums, { color: tokens.colors.ink }]}>
              {formatCurrency(exp.amount, currencyCode)}
            </Text>
          </View>
          <View style={styles.expMetaRow}>
            <Text numberOfLines={1} style={[tokens.typography.secondary, { color: tokens.colors.inkMuted, flex: 1 }]}>
              {exp.category}
              {viewMode === "Month list" ? ` · ${formatDateLabel(exp.date)}` : ""}
              {exp.note ? ` · ${exp.note}` : ""}
            </Text>
            {exp.receipt_uri ? (
              <View
                style={[
                  styles.receiptBadge,
                  { backgroundColor: tokens.colors.surfaceAlt, borderColor: tokens.colors.line },
                ]}
              >
                <AppIcon name="paperclip" size="inline" color={tokens.colors.brand} />
              </View>
            ) : null}
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <Screen
      title="Expenses"
      subtitle={mainTab === "Expenses" ? formatMonthYearLabel(state.monthKey) : `${state.emiPlans.length} EMI plans`}
      rightAction={{
        kind: "icon",
        icon: "plus",
        accessibilityLabel: mainTab === "Expenses" ? "Add expense" : "Add EMI plan",
        onPress: () => (mainTab === "Expenses" ? openAddExpense() : setEmiModalVisible(true)),
      }}
      scroll={false}
    >
      <View
        style={{
          paddingHorizontal: horizontalPadding,
          paddingTop: tokens.spacing.md,
          paddingBottom: tokens.spacing.sm,
          gap: tokens.spacing.sm,
        }}
      >
        <SegmentedControl options={["Expenses", "EMIs"]} value={mainTab} onChange={setMainTab} />
      </View>

      {mainTab === "Expenses" ? (
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: horizontalPadding,
            paddingTop: tokens.spacing.xs,
            paddingBottom: tokens.spacing.xl,
            gap: tokens.spacing.md,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Smart Quick Input Bar */}
          <View
            style={[
              styles.quickCard,
              {
                backgroundColor: tokens.colors.surface,
                borderColor: tokens.colors.line,
                borderRadius: tokens.radius.card,
              },
            ]}
          >
            <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>
              SMART QUICK INPUT
            </Text>
            <View style={[styles.quickInputRow, { gap: tokens.spacing.sm }]}>
              <TextInput
                value={quickInput}
                onChangeText={setQuickInput}
                onSubmitEditing={() => void handleQuickLog()}
                returnKeyType="done"
                placeholder='Type naturally, e.g. "coffee 150" or "uber 240"'
                placeholderTextColor={tokens.colors.inkMuted}
                style={[
                  styles.quickInput,
                  tokens.typography.body,
                  {
                    color: tokens.colors.ink,
                    backgroundColor: tokens.colors.surfaceAlt,
                    borderRadius: tokens.radius.control,
                  },
                ]}
              />
              <Button
                label="Log"
                variant="primary"
                size="compact"
                disabled={!parsedQuick.valid}
                onPress={() => void handleQuickLog()}
              />
            </View>

            {quickInput.trim().length > 0 ? (
              <View style={styles.previewRow}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[tokens.typography.secondaryStrong, tokens.tabularNums, { color: tokens.colors.ink }]}>
                    {parsedQuick.amount ? formatCurrency(parsedQuick.amount, currencyCode) : "No amount"} ·{" "}
                    {parsedQuick.title || "Untitled"}
                  </Text>
                  <Text style={[tokens.typography.secondary, { color: tokens.colors.inkMuted }]}>
                    {parsedQuick.category} · {formatDateLabel(parsedQuick.date)}
                  </Text>
                </View>
                <Button label="Details" variant="ghost" size="compact" onPress={openQuickEdit} />
              </View>
            ) : null}
          </View>

          {/* Mobile day view vs Month list toggle */}
          <SegmentedControl
            compact
            options={["Day view", "Month list"]}
            value={viewMode}
            onChange={setViewMode}
          />

          {viewMode === "Day view" ? (
            <View style={{ gap: tokens.spacing.md }}>
              <View
                style={[
                  styles.dayBar,
                  {
                    backgroundColor: tokens.colors.surface,
                    borderColor: tokens.colors.line,
                    borderRadius: tokens.radius.card,
                  },
                ]}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Previous day"
                  onPress={() => handleDayChange(shiftDayKey(dayDate, -1))}
                  style={styles.iconHit}
                >
                  <AppIcon name="chevron-left" size="inline" color={tokens.colors.ink} />
                </Pressable>
                <View style={{ flex: 1, alignItems: "center" }}>
                  <Text style={[tokens.typography.heading, { color: tokens.colors.ink }]}>
                    {formatDateLabel(dayDate)}
                  </Text>
                  <Text style={[tokens.typography.secondary, tokens.tabularNums, { color: tokens.colors.inkMuted }]}>
                    Day total: {formatCurrency(dayTotal, currencyCode)}
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Next day"
                  onPress={() => handleDayChange(shiftDayKey(dayDate, 1))}
                  style={styles.iconHit}
                >
                  <AppIcon name="chevron-right" size="inline" color={tokens.colors.ink} />
                </Pressable>
                {dayDate !== getTodayDateKey() ? (
                  <Button
                    label="Today"
                    variant="ghost"
                    size="compact"
                    onPress={() => handleDayChange(getTodayDateKey())}
                  />
                ) : null}
              </View>

              {dayExpenses.length === 0 ? (
                <EmptyState
                  compact
                  icon="receipt-text-outline"
                  heading="Nothing logged for this day"
                  body="Use Smart Quick Input above or add a detailed expense with a receipt photo."
                  actionLabel="Add expense"
                  onAction={openAddExpense}
                />
              ) : (
                <View style={{ gap: tokens.spacing.sm }}>
                  {dayExpenses.map(renderExpenseRow)}
                </View>
              )}
            </View>
          ) : (
            <View style={{ gap: tokens.spacing.md }}>
              <MonthNavigator
                label={formatMonthYearLabel(state.monthKey)}
                onPrev={() => void setMonthKey(shiftMonthKey(state.monthKey, -1))}
                onNext={() => void setMonthKey(shiftMonthKey(state.monthKey, 1))}
                onOpenPicker={() => setMonthJumpVisible(true)}
                onToday={() => void setMonthKey(getMonthKey())}
              />

              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search expenses by item, category, or note..."
                placeholderTextColor={tokens.colors.inkMuted}
                style={[
                  styles.searchInput,
                  tokens.typography.body,
                  {
                    color: tokens.colors.ink,
                    backgroundColor: tokens.colors.surface,
                    borderColor: tokens.colors.line,
                    borderRadius: tokens.radius.control,
                  },
                ]}
              />

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: tokens.spacing.xs }}
              >
                {(["All", ...EXPENSE_LOG_CATEGORIES] as const).map((cat) => {
                  const selected = selectedCategory === cat;
                  return (
                    <Pressable
                      key={cat}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => setSelectedCategory(cat)}
                      style={[
                        styles.filterChip,
                        {
                          borderColor: selected ? tokens.colors.brand : tokens.colors.line,
                          backgroundColor: selected ? tokens.colors.brandTint : tokens.colors.surface,
                          borderRadius: tokens.radius.pill,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          tokens.typography.label,
                          { color: selected ? tokens.colors.brand : tokens.colors.inkMuted },
                        ]}
                      >
                        {cat}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <View style={styles.listSummaryRow}>
                <Text style={[tokens.typography.secondary, tokens.tabularNums, { color: tokens.colors.inkMuted }]}>
                  {filteredMonthExpenses.length}{" "}
                  {filteredMonthExpenses.length === 1 ? "expense" : "expenses"}
                </Text>
                <Text style={[tokens.typography.secondaryStrong, tokens.tabularNums, { color: tokens.colors.ink }]}>
                  {formatCurrency(monthFilteredTotal, currencyCode)}
                </Text>
              </View>

              {filteredMonthExpenses.length === 0 ? (
                <EmptyState
                  compact
                  icon="wallet-outline"
                  heading="No matching expenses"
                  body="Log your first expense with Smart Quick Input or clear filters."
                  actionLabel="Add expense"
                  onAction={openAddExpense}
                />
              ) : (
                <View style={{ gap: tokens.spacing.sm }}>
                  {filteredMonthExpenses.map(renderExpenseRow)}
                </View>
              )}
            </View>
          )}
        </ScrollView>
      ) : (
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: horizontalPadding,
            paddingTop: tokens.spacing.xs,
            paddingBottom: tokens.spacing.xl,
            gap: tokens.spacing.md,
          }}
          showsVerticalScrollIndicator={false}
        >
          {/* EMI Overview Card */}
          <View
            style={[
              styles.quickCard,
              {
                backgroundColor: tokens.colors.surface,
                borderColor: tokens.colors.line,
                borderRadius: tokens.radius.card,
              },
            ]}
          >
            <View style={styles.emiSummaryTop}>
              <View style={{ flex: 1 }}>
                <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>
                  MONTHLY EMI COMMITMENT
                </Text>
                <Text style={[tokens.typography.display, tokens.tabularNums, { color: tokens.colors.ink }]}>
                  {formatCurrency(emiTotals.monthlyCommitment, currencyCode)}
                </Text>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>REMAINING</Text>
                <Text style={[tokens.typography.heading, tokens.tabularNums, { color: tokens.colors.accentAmber }]}>
                  {formatCurrency(emiTotals.totalRemaining, currencyCode)}
                </Text>
              </View>
            </View>
            <Button
              label="Add EMI / loan plan"
              variant="primary"
              icon="plus"
              size="compact"
              onPress={() => setEmiModalVisible(true)}
            />
          </View>

          {state.emiPlans.length === 0 ? (
            <EmptyState
              icon="credit-card-clock-outline"
              heading="No EMI plans yet"
              body="Track monthly loan installments, remaining balance, and optionally sync payments into your expenses."
              actionLabel="Add EMI plan"
              onAction={() => setEmiModalVisible(true)}
            />
          ) : (
            state.emiPlans.map((plan) => {
              const progress = plan.total_installments > 0 ? plan.paidCount / plan.total_installments : 0;
              const isExpanded = expandedPlanId === plan.id;
              const isComplete = plan.paidCount === plan.total_installments;

              return (
                <Section key={plan.id} card>
                  <View style={{ padding: tokens.spacing.lg, gap: tokens.spacing.md }}>
                    <View style={styles.emiHeader}>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={[tokens.typography.heading, { color: tokens.colors.ink }]}>
                          {plan.title}
                        </Text>
                        <Text style={[tokens.typography.secondary, tokens.tabularNums, { color: tokens.colors.inkMuted }]}>
                          {formatCurrency(plan.monthly_amount, currencyCode)}/mo
                          {plan.lender ? ` · ${plan.lender}` : ""}
                        </Text>
                      </View>
                      <Tag
                        label={`${plan.paidCount}/${plan.total_installments} paid`}
                        tone={isComplete ? "brand" : "blue"}
                      />
                    </View>

                    <ProgressBar
                      progress={progress}
                      tone={isComplete ? "brand" : "brand"}
                      accessibilityLabel={`${plan.title} progress`}
                    />

                    <View style={styles.emiMetaRow}>
                      <Text style={[tokens.typography.secondary, tokens.tabularNums, { color: tokens.colors.inkMuted }]}>
                        {plan.nextDueInstallment
                          ? `Next due ${formatDateLabel(plan.nextDueInstallment.due_date)}`
                          : "All installments paid"}
                      </Text>
                      <Text style={[tokens.typography.secondaryStrong, tokens.tabularNums, { color: tokens.colors.ink }]}>
                        Left: {formatCurrency(plan.remainingAmount, currencyCode)}
                      </Text>
                    </View>

                    <View style={styles.emiSyncRow}>
                      <Text style={[tokens.typography.secondary, { color: tokens.colors.inkMuted, flex: 1 }]}>
                        Sync paid installments to Expenses
                      </Text>
                      <Switch
                        accessibilityRole="switch"
                        accessibilityLabel={`Sync ${plan.title} to Expenses`}
                        value={plan.sync_to_expenses === 1}
                        onValueChange={(val) => void actions.updateEmiSync(plan.id, val)}
                        trackColor={{ false: tokens.colors.lineStrong, true: tokens.colors.brand }}
                        thumbColor={tokens.colors.surface}
                      />
                    </View>

                    <View style={[styles.emiActionsRow, { gap: tokens.spacing.sm }]}>
                      {plan.nextDueInstallment ? (
                        <Button
                          label={`Pay #${plan.nextDueInstallment.installment_number}`}
                          variant="primary"
                          size="compact"
                          icon="check"
                          flex
                          onPress={() =>
                            void actions.toggleEmiInstallment(
                              plan.nextDueInstallment!.id,
                              plan.sync_to_expenses === 1,
                            )
                          }
                        />
                      ) : null}
                      <Button
                        label={isExpanded ? "Hide schedule" : "Schedule"}
                        variant="secondary"
                        size="compact"
                        flex
                        onPress={() => setExpandedPlanId(isExpanded ? null : plan.id)}
                      />
                      <Button
                        label="Delete"
                        variant="dangerText"
                        size="compact"
                        onPress={() => void actions.deleteEmiPlan(plan.id)}
                      />
                    </View>

                    {isExpanded ? (
                      <View style={{ gap: tokens.spacing.xs, paddingTop: tokens.spacing.xs }}>
                        {plan.installments.map((inst) => {
                          const paid = inst.is_paid === 1;
                          return (
                            <Pressable
                              key={inst.id}
                              accessibilityRole="button"
                              onPress={() =>
                                void actions.toggleEmiInstallment(inst.id, plan.sync_to_expenses === 1)
                              }
                              style={[
                                styles.instRow,
                                {
                                  borderColor: tokens.colors.line,
                                  backgroundColor: paid ? tokens.colors.brandTint : tokens.colors.bg,
                                  borderRadius: tokens.radius.control,
                                },
                              ]}
                            >
                              <AppIcon
                                name={paid ? "check-circle" : "circle-outline"}
                                size="inline"
                                color={paid ? tokens.colors.brand : tokens.colors.inkMuted}
                              />
                              <View style={{ flex: 1 }}>
                                <Text style={[tokens.typography.secondaryStrong, { color: tokens.colors.ink }]}>
                                  Installment #{inst.installment_number}
                                </Text>
                                <Text style={[tokens.typography.micro, { color: tokens.colors.inkMuted }]}>
                                  Due {formatDateLabel(inst.due_date)}
                                  {paid && inst.paid_at ? ` · Paid ${formatDateLabel(inst.paid_at)}` : ""}
                                  {inst.synced_expense_id ? " · Synced" : ""}
                                </Text>
                              </View>
                              <Text style={[tokens.typography.secondaryStrong, tokens.tabularNums, { color: tokens.colors.ink }]}>
                                {formatCurrency(inst.amount, currencyCode)}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    ) : null}
                  </View>
                </Section>
              );
            })
          )}
        </ScrollView>
      )}

      <ExpenseFormModal
        visible={expenseModalVisible}
        initialExpense={editingExpense}
        prefill={expensePrefill}
        currencyCode={currencyCode}
        onClose={() => {
          setExpenseModalVisible(false);
          setEditingExpense(null);
          setExpensePrefill(null);
        }}
        onSave={async (payload) => {
          if (payload.id) {
            await actions.updateExpense(payload.id, payload);
          } else {
            await actions.createExpense(payload);
          }
          const month = payload.date.slice(0, 7);
          if (month !== state.monthKey) {
            await setMonthKey(month);
          }
        }}
        onDelete={actions.deleteExpense}
      />

      <EmiPlanModal
        visible={emiModalVisible}
        currencyCode={currencyCode}
        onClose={() => setEmiModalVisible(false)}
        onCreate={actions.createEmiPlan}
      />

      <MonthJumpModal
        visible={monthJumpVisible}
        monthKey={state.monthKey}
        onClose={() => setMonthJumpVisible(false)}
        onConfirm={({ monthKey }) => {
          setMonthJumpVisible(false);
          void setMonthKey(monthKey);
        }}
        onToday={() => {
          setMonthJumpVisible(false);
          void setMonthKey(getMonthKey());
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  quickCard: {
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  quickInputRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  quickInput: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 12,
  },
  previewRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 4,
    gap: 8,
  },
  dayBar: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 10,
  },
  iconHit: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  searchInput: {
    minHeight: 44,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  filterChip: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  listSummaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  expenseCard: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    padding: 12,
    gap: 12,
  },
  catBadge: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  expTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  expMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  receiptBadge: {
    width: 26,
    height: 26,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  emiSummaryTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
  },
  emiHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  emiMetaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  emiSyncRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  emiActionsRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  instRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 10,
  },
});
