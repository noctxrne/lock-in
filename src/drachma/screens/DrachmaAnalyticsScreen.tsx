import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { AppIcon } from "@/components/AppIcon";
import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { ListRow } from "@/components/ListRow";
import { MonthNavigator } from "@/components/MonthNavigator";
import { ProgressBar } from "@/components/ProgressBar";
import { Screen } from "@/components/Screen";
import { Section } from "@/components/Section";
import { SegmentedControl } from "@/components/SegmentedControl";
import { Tag } from "@/components/Tag";
import { useAppContext } from "@/context/AppContext";
import { MonthJumpModal } from "@/modals/MonthJumpModal";
import { useScreenHorizontalPadding, useThemeTokens } from "@/theme";
import { formatMonthYearLabel, getMonthKey, shiftMonthKey } from "@/utils/formatters";
import { CategoryDonutChart } from "../components/CategoryDonutChart";
import { DrachmaSignedOutView } from "../components/DrachmaSignedOutView";
import { BUDGET_CATEGORIES, formatCurrency, getCategoryMeta, getCurrencyMeta } from "../constants";
import { useDrachma } from "../context/DrachmaContext";
import { AccountAuthModal } from "../modals/AccountAuthModal";
import { ExpenseCategory } from "../types";
import { exportDrachmaExcelReport, exportDrachmaJsonFile, exportDrachmaPdfReport } from "../utils/exports";

export function DrachmaAnalyticsScreen() {
  const { state, setMonthKey, setSelectedYear, actions } = useDrachma();
  const { pushToast } = useAppContext();
  const tokens = useThemeTokens();
  const horizontalPadding = useScreenHorizontalPadding();

  const [tab, setTab] = useState<"Budgets" | "Breakdown" | "Yearly">("Budgets");
  const [monthJumpVisible, setMonthJumpVisible] = useState(false);
  const [exportSheetVisible, setExportSheetVisible] = useState(false);
  const [editingCategory, setEditingCategory] = useState<ExpenseCategory | null>(null);
  const [budgetAmountText, setBudgetAmountText] = useState("");
  const [authModalVisible, setAuthModalVisible] = useState(false);
  const [exporting, setExporting] = useState(false);

  const currencyCode = state.settings.currency_code;
  const currencySymbol = getCurrencyMeta(currencyCode).symbol;
  const analytics = state.analytics;
  const yearly = state.yearlyReport;

  const pacingByCategory = useMemo(() => {
    const map = new Map<ExpenseCategory, NonNullable<typeof analytics>["budgetPacing"][number]>();
    for (const item of analytics?.budgetPacing ?? []) {
      map.set(item.category, item);
    }
    return map;
  }, [analytics?.budgetPacing]);

  const spentByCategory = useMemo(() => {
    const map = new Map<ExpenseCategory, number>();
    for (const item of analytics?.categoryTotals ?? []) {
      map.set(item.category, item.amount);
    }
    return map;
  }, [analytics?.categoryTotals]);

  const openBudgetEditor = (category: ExpenseCategory) => {
    const existing = state.budgets.find((b) => b.category === category);
    setEditingCategory(category);
    setBudgetAmountText(existing ? String(existing.amount) : "");
  };

  const handleSaveBudget = async () => {
    if (!editingCategory) return;
    const numeric = Number(budgetAmountText.trim() || "0");
    if (!Number.isFinite(numeric) || numeric < 0) {
      pushToast("error", "Enter a valid budget amount (0 or higher).");
      return;
    }
    await actions.upsertBudget(editingCategory, numeric);
    setEditingCategory(null);
  };

  const runExport = async (kind: "xlsx-month" | "pdf-month" | "xlsx-year" | "pdf-year" | "json") => {
    if (!state.account) return;
    setExporting(true);
    try {
      if (kind === "xlsx-month") {
        await exportDrachmaExcelReport(state.account.id, { kind: "month", monthKey: state.monthKey });
        pushToast("success", "Monthly Excel report exported.");
      } else if (kind === "pdf-month") {
        await exportDrachmaPdfReport(state.account.id, { kind: "month", monthKey: state.monthKey });
        pushToast("success", "Monthly PDF report ready.");
      } else if (kind === "xlsx-year") {
        await exportDrachmaExcelReport(state.account.id, { kind: "year", year: state.selectedYear });
        pushToast("success", "Yearly Excel report exported.");
      } else if (kind === "pdf-year") {
        await exportDrachmaPdfReport(state.account.id, { kind: "year", year: state.selectedYear });
        pushToast("success", "Yearly PDF report ready.");
      } else {
        await exportDrachmaJsonFile(state.account.id);
        pushToast("success", "JSON backup exported.");
      }
      setExportSheetVisible(false);
    } catch (error) {
      pushToast("error", error instanceof Error ? error.message : "Export failed.");
    } finally {
      setExporting(false);
    }
  };

  if (!state.account) {
    return (
      <Screen title="Analytics" scroll={false}>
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

  return (
    <Screen
      title="Analytics"
      subtitle={tab === "Yearly" ? `Year ${state.selectedYear}` : formatMonthYearLabel(state.monthKey)}
      rightAction={{
        kind: "text",
        label: "Export",
        icon: "download-outline",
        accessibilityLabel: "Export reports",
        onPress: () => setExportSheetVisible(true),
      }}
      scroll={false}
    >
      <View
        style={{
          paddingHorizontal: horizontalPadding,
          paddingTop: tokens.spacing.md,
          paddingBottom: tokens.spacing.sm,
        }}
      >
        <SegmentedControl options={["Budgets", "Breakdown", "Yearly"]} value={tab} onChange={setTab} />
      </View>

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: horizontalPadding,
          paddingTop: tokens.spacing.xs,
          paddingBottom: tokens.spacing.xl,
          gap: tokens.spacing.lg,
        }}
        showsVerticalScrollIndicator={false}
      >
        {tab !== "Yearly" ? (
          <MonthNavigator
            label={formatMonthYearLabel(state.monthKey)}
            onPrev={() => void setMonthKey(shiftMonthKey(state.monthKey, -1))}
            onNext={() => void setMonthKey(shiftMonthKey(state.monthKey, 1))}
            onOpenPicker={() => setMonthJumpVisible(true)}
            onToday={() => void setMonthKey(getMonthKey())}
          />
        ) : (
          <View
            style={[
              styles.yearNav,
              {
                backgroundColor: tokens.colors.surface,
                borderColor: tokens.colors.line,
                borderRadius: tokens.radius.card,
              },
            ]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Previous year"
              onPress={() => void setSelectedYear(state.selectedYear - 1)}
              style={styles.iconHit}
            >
              <AppIcon name="chevron-left" size="inline" color={tokens.colors.ink} />
            </Pressable>
            <Text style={[tokens.typography.heading, tokens.tabularNums, { color: tokens.colors.ink }]}>
              {state.selectedYear} Yearly Report
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Next year"
              onPress={() => void setSelectedYear(state.selectedYear + 1)}
              style={styles.iconHit}
            >
              <AppIcon name="chevron-right" size="inline" color={tokens.colors.ink} />
            </Pressable>
          </View>
        )}

        {tab === "Budgets" ? (
          <View style={{ gap: tokens.spacing.lg }}>
            <View
              style={[
                styles.heroCard,
                {
                  backgroundColor: tokens.colors.surface,
                  borderColor: tokens.colors.line,
                  borderRadius: tokens.radius.card,
                },
              ]}
            >
              <View style={styles.heroHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>
                    BUDGETED SPENDING
                  </Text>
                  <Text style={[tokens.typography.display, tokens.tabularNums, { color: tokens.colors.ink }]}>
                    {formatCurrency(analytics?.totalSpentAgainstBudget ?? 0, currencyCode)}
                  </Text>
                  <Text style={[tokens.typography.secondary, tokens.tabularNums, { color: tokens.colors.inkMuted }]}>
                    of {formatCurrency(analytics?.totalBudgeted ?? 0, currencyCode)} monthly budget
                  </Text>
                </View>
                {(analytics?.totalBudgeted ?? 0) === 0 ? (
                  <Button
                    label="Copy last month"
                    variant="ghost"
                    size="compact"
                    onPress={() => void actions.copyPreviousBudgets()}
                  />
                ) : null}
              </View>

              {(analytics?.totalBudgeted ?? 0) > 0 ? (
                <ProgressBar
                  progress={(analytics?.totalSpentAgainstBudget ?? 0) / (analytics?.totalBudgeted ?? 1)}
                  tone={
                    (analytics?.totalSpentAgainstBudget ?? 0) >= (analytics?.totalBudgeted ?? 1)
                      ? "danger"
                      : (analytics?.totalSpentAgainstBudget ?? 0) / (analytics?.totalBudgeted ?? 1) >= 0.85
                        ? "amber"
                        : "brand"
                  }
                  accessibilityLabel="Overall monthly budget usage"
                />
              ) : null}
            </View>

            <Section
              eyebrow="Category budgets"
              actionLabel={state.budgets.length > 0 ? "Copy prev month" : undefined}
              onActionPress={state.budgets.length > 0 ? () => void actions.copyPreviousBudgets() : undefined}
            >
              <View style={{ gap: tokens.spacing.sm }}>
                {BUDGET_CATEGORIES.map((category) => {
                  const meta = getCategoryMeta(category);
                  const pacing = pacingByCategory.get(category);
                  const spent = spentByCategory.get(category) ?? 0;
                  const tone =
                    pacing?.status === "over"
                      ? "danger"
                      : pacing?.status === "watch"
                        ? "amber"
                        : "brand";
                  const statusLabel =
                    pacing?.status === "over"
                      ? "Over budget"
                      : pacing?.status === "watch"
                        ? "Watch pace"
                        : "On track";

                  return (
                    <Pressable
                      key={category}
                      accessibilityRole="button"
                      accessibilityLabel={`Set budget for ${category}`}
                      onPress={() => openBudgetEditor(category)}
                      style={({ pressed }) => [
                        styles.budgetCard,
                        {
                          backgroundColor: pressed ? tokens.colors.surfaceAlt : tokens.colors.surface,
                          borderColor: tokens.colors.line,
                          borderRadius: tokens.radius.card,
                        },
                      ]}
                    >
                      <View style={styles.budgetTop}>
                        <View style={styles.budgetTitleLeft}>
                          <AppIcon name={meta.icon} size="inline" color={meta.color} />
                          <Text style={[tokens.typography.bodyMedium, { color: tokens.colors.ink }]}>
                            {category}
                          </Text>
                        </View>
                        {pacing ? (
                          <Tag label={statusLabel} tone={tone} />
                        ) : (
                          <Text style={[tokens.typography.secondaryStrong, { color: tokens.colors.brand }]}>
                            Set budget
                          </Text>
                        )}
                      </View>

                      {pacing ? (
                        <>
                          <ProgressBar progress={pacing.ratio} tone={tone} />
                          <View style={styles.budgetBottom}>
                            <Text style={[tokens.typography.secondary, tokens.tabularNums, { color: tokens.colors.inkMuted }]}>
                              Spent {formatCurrency(pacing.spent, currencyCode)} / {formatCurrency(pacing.budget, currencyCode)}
                            </Text>
                            <Text
                              style={[
                                tokens.typography.secondaryStrong,
                                tokens.tabularNums,
                                { color: pacing.remaining < 0 ? tokens.colors.danger : tokens.colors.ink },
                              ]}
                            >
                              {pacing.remaining >= 0
                                ? `${formatCurrency(pacing.remaining, currencyCode)} left`
                                : `${formatCurrency(Math.abs(pacing.remaining), currencyCode)} over`}
                            </Text>
                          </View>
                        </>
                      ) : spent > 0 ? (
                        <Text style={[tokens.typography.secondary, tokens.tabularNums, { color: tokens.colors.inkMuted }]}>
                          Spent {formatCurrency(spent, currencyCode)} · No budget set
                        </Text>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            </Section>
          </View>
        ) : null}

        {tab === "Breakdown" ? (
          <View style={{ gap: tokens.spacing.lg }}>
            <View
              style={[
                styles.heroCard,
                {
                  backgroundColor: tokens.colors.surface,
                  borderColor: tokens.colors.line,
                  borderRadius: tokens.radius.card,
                },
              ]}
            >
              <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>
                COMBINED OUTFLOW
              </Text>
              <Text style={[tokens.typography.display, tokens.tabularNums, { color: tokens.colors.ink }]}>
                {formatCurrency(analytics?.combinedTotal ?? 0, currencyCode)}
              </Text>
              <View style={[styles.kpiGrid, { gap: tokens.spacing.sm }]}>
                <View style={[styles.kpiCell, { backgroundColor: tokens.colors.bg, borderRadius: tokens.radius.control }]}>
                  <Text style={[tokens.typography.micro, { color: tokens.colors.inkMuted }]}>MEALS</Text>
                  <Text style={[tokens.typography.secondaryStrong, tokens.tabularNums, { color: tokens.colors.ink }]}>
                    {formatCurrency(analytics?.mealsTotal ?? 0, currencyCode)}
                  </Text>
                </View>
                <View style={[styles.kpiCell, { backgroundColor: tokens.colors.bg, borderRadius: tokens.radius.control }]}>
                  <Text style={[tokens.typography.micro, { color: tokens.colors.inkMuted }]}>EXPENSES</Text>
                  <Text style={[tokens.typography.secondaryStrong, tokens.tabularNums, { color: tokens.colors.ink }]}>
                    {formatCurrency(analytics?.expensesTotal ?? 0, currencyCode)}
                  </Text>
                </View>
                <View style={[styles.kpiCell, { backgroundColor: tokens.colors.bg, borderRadius: tokens.radius.control }]}>
                  <Text style={[tokens.typography.micro, { color: tokens.colors.inkMuted }]}>DAILY AVG</Text>
                  <Text style={[tokens.typography.secondaryStrong, tokens.tabularNums, { color: tokens.colors.ink }]}>
                    {formatCurrency(analytics?.dailyAverageSpend ?? 0, currencyCode)}
                  </Text>
                </View>
              </View>
            </View>

            {analytics && analytics.categoryTotals.length > 0 ? (
              <>
                <Section eyebrow="Distribution" card>
                  <View style={{ padding: tokens.spacing.lg }}>
                    <CategoryDonutChart
                      items={analytics.categoryTotals}
                      totalAmount={analytics.combinedTotal}
                      currencyCode={currencyCode}
                    />
                  </View>
                </Section>

                <Section eyebrow="Category breakdown" card>
                  {analytics.categoryTotals.map((item, idx) => {
                    const meta = getCategoryMeta(item.category);
                    return (
                      <ListRow
                        key={item.category}
                        title={item.category}
                        subtitle={`${Math.round(item.share * 100)}% of total spending`}
                        leadingIcon={meta.icon}
                        trailingSubtext={formatCurrency(item.amount, currencyCode)}
                        showDivider={idx < analytics.categoryTotals.length - 1}
                        dividerInset={tokens.spacing.lg}
                      />
                    );
                  })}
                </Section>
              </>
            ) : (
              <EmptyState
                compact
                icon="chart-donut"
                heading="No spending data this month"
                body="Log meals or expenses to inspect your spending breakdown."
              />
            )}
          </View>
        ) : null}

        {tab === "Yearly" && yearly ? (
          <View style={{ gap: tokens.spacing.lg }}>
            <View
              style={[
                styles.heroCard,
                {
                  backgroundColor: tokens.colors.surface,
                  borderColor: tokens.colors.line,
                  borderRadius: tokens.radius.card,
                },
              ]}
            >
              <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>
                {yearly.year} ANNUAL OUTFLOW
              </Text>
              <Text style={[tokens.typography.display, tokens.tabularNums, { color: tokens.colors.ink }]}>
                {formatCurrency(yearly.grandTotal, currencyCode)}
              </Text>
              <View style={[styles.kpiGrid, { gap: tokens.spacing.sm }]}>
                <View style={[styles.kpiCell, { backgroundColor: tokens.colors.bg, borderRadius: tokens.radius.control }]}>
                  <Text style={[tokens.typography.micro, { color: tokens.colors.inkMuted }]}>MEALS</Text>
                  <Text style={[tokens.typography.secondaryStrong, tokens.tabularNums, { color: tokens.colors.ink }]}>
                    {formatCurrency(yearly.totalMeals, currencyCode)}
                  </Text>
                </View>
                <View style={[styles.kpiCell, { backgroundColor: tokens.colors.bg, borderRadius: tokens.radius.control }]}>
                  <Text style={[tokens.typography.micro, { color: tokens.colors.inkMuted }]}>EXPENSES</Text>
                  <Text style={[tokens.typography.secondaryStrong, tokens.tabularNums, { color: tokens.colors.ink }]}>
                    {formatCurrency(yearly.totalExpenses, currencyCode)}
                  </Text>
                </View>
                <View style={[styles.kpiCell, { backgroundColor: tokens.colors.bg, borderRadius: tokens.radius.control }]}>
                  <Text style={[tokens.typography.micro, { color: tokens.colors.inkMuted }]}>EMI SYNCED</Text>
                  <Text style={[tokens.typography.secondaryStrong, tokens.tabularNums, { color: tokens.colors.ink }]}>
                    {formatCurrency(yearly.totalEmi, currencyCode)}
                  </Text>
                </View>
              </View>

              <View style={[styles.exportRow, { gap: tokens.spacing.sm }]}>
                <Button
                  label="Export Excel"
                  variant="secondary"
                  size="compact"
                  icon="file-excel-outline"
                  flex
                  disabled={exporting}
                  onPress={() => void runExport("xlsx-year")}
                />
                <Button
                  label="Export PDF"
                  variant="primary"
                  size="compact"
                  icon="file-pdf-box"
                  flex
                  disabled={exporting}
                  onPress={() => void runExport("pdf-year")}
                />
              </View>
            </View>

            <Section eyebrow="Month by month" card>
              {yearly.months.map((m, idx) => (
                <ListRow
                  key={m.monthKey}
                  title={m.monthLabel}
                  subtitle={`Meals ${formatCurrency(m.mealsTotal, currencyCode)} · Expenses ${formatCurrency(m.expensesTotal, currencyCode)}`}
                  trailingSubtext={formatCurrency(m.combinedTotal, currencyCode)}
                  showDivider={idx < yearly.months.length - 1}
                  dividerInset={tokens.spacing.lg}
                />
              ))}
            </Section>
          </View>
        ) : null}
      </ScrollView>

      {/* Budget Editor Sheet */}
      <BottomSheet visible={Boolean(editingCategory)} onClose={() => setEditingCategory(null)}>
        <View style={{ gap: tokens.spacing.md }}>
          <View style={{ gap: 2 }}>
            <Text style={[tokens.typography.heading, { color: tokens.colors.ink }]}>
              {editingCategory} budget
            </Text>
            <Text style={[tokens.typography.secondary, { color: tokens.colors.inkMuted }]}>
              For {formatMonthYearLabel(state.monthKey)}. Enter 0 to remove this budget.
            </Text>
          </View>
          <TextInput
            value={budgetAmountText}
            onChangeText={setBudgetAmountText}
            keyboardType="decimal-pad"
            placeholder={`Amount (${currencySymbol})`}
            placeholderTextColor={tokens.colors.inkMuted}
            style={[
              styles.input,
              tokens.typography.bodyMedium,
              tokens.tabularNums,
              {
                color: tokens.colors.ink,
                backgroundColor: tokens.colors.surfaceAlt,
                borderRadius: tokens.radius.control,
              },
            ]}
          />
          <View style={[styles.exportRow, { gap: tokens.spacing.sm }]}>
            <Button label="Cancel" variant="secondary" flex onPress={() => setEditingCategory(null)} />
            <Button label="Save budget" variant="primary" icon="check" flex onPress={() => void handleSaveBudget()} />
          </View>
        </View>
      </BottomSheet>

      {/* Export Sheet */}
      <BottomSheet visible={exportSheetVisible} onClose={() => setExportSheetVisible(false)}>
        <View style={{ gap: tokens.spacing.md }}>
          <View style={{ gap: 2 }}>
            <Text style={[tokens.typography.heading, { color: tokens.colors.ink }]}>Export reports & backup</Text>
            <Text style={[tokens.typography.secondary, { color: tokens.colors.inkMuted }]}>
              Generate Excel workbooks, formatted PDFs, or full JSON snapshots.
            </Text>
          </View>
          <View style={[styles.sheetCard, { borderColor: tokens.colors.line, borderRadius: tokens.radius.card }]}>
            <ListRow
              title="Monthly Excel (.xlsx)"
              subtitle={formatMonthYearLabel(state.monthKey)}
              leadingIcon="file-excel-outline"
              chevron
              showDivider
              dividerInset={tokens.spacing.lg}
              onPress={() => void runExport("xlsx-month")}
            />
            <ListRow
              title="Monthly PDF report"
              subtitle={formatMonthYearLabel(state.monthKey)}
              leadingIcon="file-pdf-box"
              chevron
              showDivider
              dividerInset={tokens.spacing.lg}
              onPress={() => void runExport("pdf-month")}
            />
            <ListRow
              title="Yearly Excel (.xlsx)"
              subtitle={`All 12 months of ${state.selectedYear}`}
              leadingIcon="table-large"
              chevron
              showDivider
              dividerInset={tokens.spacing.lg}
              onPress={() => void runExport("xlsx-year")}
            />
            <ListRow
              title="Yearly PDF report"
              subtitle={`Annual summary for ${state.selectedYear}`}
              leadingIcon="file-document-outline"
              chevron
              showDivider
              dividerInset={tokens.spacing.lg}
              onPress={() => void runExport("pdf-year")}
            />
            <ListRow
              title="JSON backup"
              subtitle="Full account snapshot for restore"
              leadingIcon="code-json"
              chevron
              showDivider={false}
              onPress={() => void runExport("json")}
            />
          </View>
          <Button label="Done" variant="secondary" fullWidth onPress={() => setExportSheetVisible(false)} />
        </View>
      </BottomSheet>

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
  yearNav: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  iconHit: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  heroCard: {
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  heroHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  budgetCard: {
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  budgetTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  budgetTitleLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  budgetBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  kpiGrid: {
    flexDirection: "row",
  },
  kpiCell: {
    flex: 1,
    padding: 10,
    gap: 2,
  },
  exportRow: {
    flexDirection: "row",
  },
  input: {
    minHeight: 44,
    paddingHorizontal: 12,
  },
  sheetCard: {
    borderWidth: 1,
    overflow: "hidden",
  },
});
