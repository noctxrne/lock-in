import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { AppIcon } from "@/components/AppIcon";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { MonthNavigator } from "@/components/MonthNavigator";
import { Screen } from "@/components/Screen";
import { Section } from "@/components/Section";
import { Tag } from "@/components/Tag";
import { DayNoteModal } from "@/modals/DayNoteModal";
import { MonthJumpModal } from "@/modals/MonthJumpModal";
import { useScreenHorizontalPadding, useThemeTokens } from "@/theme";
import { formatDateLabel, formatMonthYearLabel, getMonthKey, getTodayDateKey, shiftMonthKey } from "@/utils/formatters";
import { DrachmaSignedOutView } from "../components/DrachmaSignedOutView";
import { MealCalendarGrid } from "../components/MealCalendarGrid";
import { formatCurrency } from "../constants";
import { useDrachma } from "../context/DrachmaContext";
import { AccountAuthModal } from "../modals/AccountAuthModal";
import { BulkMealsModal } from "../modals/BulkMealsModal";
import { MealTemplatesModal } from "../modals/MealTemplatesModal";
import { SettleMealsModal } from "../modals/SettleMealsModal";

export function DrachmaMealsScreen() {
  const { state, setMonthKey, actions } = useDrachma();
  const tokens = useThemeTokens();
  const horizontalPadding = useScreenHorizontalPadding();

  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateKey());
  const [monthJumpVisible, setMonthJumpVisible] = useState(false);
  const [bulkModalVisible, setBulkModalVisible] = useState(false);
  const [settleModalVisible, setSettleModalVisible] = useState(false);
  const [templatesModalVisible, setTemplatesModalVisible] = useState(false);
  const [noteModalVisible, setNoteModalVisible] = useState(false);
  const [authModalVisible, setAuthModalVisible] = useState(false);

  const currencyCode = state.settings.currency_code;
  const activeTemplates = useMemo(
    () => state.mealTemplates.filter((item) => item.is_active === 1),
    [state.mealTemplates],
  );

  const monthStats = useMemo(() => {
    let totalAmount = 0;
    let unpaidAmount = 0;
    let totalCount = 0;
    let activeDays = 0;
    for (const day of state.mealDaySummaries) {
      totalAmount += day.totalAmount;
      unpaidAmount += day.unpaidAmount;
      totalCount += day.totalCount;
      if (day.totalCount > 0) {
        activeDays += 1;
      }
    }
    return { totalAmount, unpaidAmount, totalCount, activeDays };
  }, [state.mealDaySummaries]);

  const effectiveSelectedDate = useMemo(() => {
    if (selectedDate.startsWith(state.monthKey)) {
      return selectedDate;
    }
    const today = getTodayDateKey();
    if (today.startsWith(state.monthKey)) {
      return today;
    }
    return `${state.monthKey}-01`;
  }, [selectedDate, state.monthKey]);

  const selectedDaySummary = useMemo(
    () => state.mealDaySummaries.find((item) => item.date === effectiveSelectedDate),
    [effectiveSelectedDate, state.mealDaySummaries],
  );

  if (!state.ready && !state.account) {
    return (
      <Screen title="Meals" scroll={false}>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator size="large" color={tokens.colors.brand} />
        </View>
      </Screen>
    );
  }

  if (!state.account) {
    return (
      <Screen title="Meals" scroll={false}>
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
      title="Meals"
      subtitle={formatMonthYearLabel(state.monthKey)}
      rightAction={{
        kind: "text",
        label: "Templates",
        icon: "silverware-fork-knife",
        accessibilityLabel: "Manage meal templates",
        onPress: () => setTemplatesModalVisible(true),
      }}
      scroll={false}
    >
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: horizontalPadding,
          paddingTop: tokens.spacing.md,
          paddingBottom: tokens.spacing.xl,
          gap: tokens.spacing.lg,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Month summary + primary actions */}
        <View
          style={[
            styles.heroCard,
            {
              backgroundColor: tokens.colors.surface,
              borderColor: tokens.colors.line,
              borderRadius: tokens.radius.card,
              padding: tokens.spacing.lg,
              gap: tokens.spacing.md,
            },
          ]}
        >
          <View style={styles.heroTopRow}>
            <View style={{ flex: 1, gap: tokens.spacing.xs }}>
              <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>
                THIS MONTH MEALS
              </Text>
              <Text style={[tokens.typography.display, tokens.tabularNums, { color: tokens.colors.ink }]}>
                {formatCurrency(monthStats.totalAmount, currencyCode)}
              </Text>
              <Text style={[tokens.typography.secondary, tokens.tabularNums, { color: tokens.colors.inkMuted }]}>
                {monthStats.totalCount} {monthStats.totalCount === 1 ? "meal" : "meals"} across{" "}
                {monthStats.activeDays} {monthStats.activeDays === 1 ? "day" : "days"}
              </Text>
            </View>

            <View style={styles.heroStatusCol}>
              <Tag
                label={
                  state.allUnpaidSummary.totalAmount > 0
                    ? `Unpaid ${formatCurrency(state.allUnpaidSummary.totalAmount, currencyCode)}`
                    : "All settled"
                }
                tone={state.allUnpaidSummary.totalAmount > 0 ? "amber" : "brand"}
                dot
              />
              {monthStats.unpaidAmount > 0 && monthStats.unpaidAmount !== state.allUnpaidSummary.totalAmount ? (
                <Text style={[tokens.typography.micro, tokens.tabularNums, { color: tokens.colors.inkMuted }]}>
                  {formatCurrency(monthStats.unpaidAmount, currencyCode)} this month
                </Text>
              ) : null}
            </View>
          </View>

          <View
            style={[
              styles.heroActions,
              {
                gap: tokens.spacing.sm,
                paddingTop: tokens.spacing.md,
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: tokens.colors.line,
              },
            ]}
          >
            <Button
              label="Bulk mark"
              variant="secondary"
              size="compact"
              icon="calendar-range"
              flex
              onPress={() => setBulkModalVisible(true)}
            />
            <Button
              label="Settle unpaid"
              variant="primary"
              size="compact"
              icon="check-decagram-outline"
              flex
              onPress={() => setSettleModalVisible(true)}
            />
          </View>
        </View>

        {/* Calendar Navigator + Grid */}
        <View style={{ gap: tokens.spacing.sm }}>
          <MonthNavigator
            label={formatMonthYearLabel(state.monthKey)}
            onPrev={() => void setMonthKey(shiftMonthKey(state.monthKey, -1))}
            onNext={() => void setMonthKey(shiftMonthKey(state.monthKey, 1))}
            onOpenPicker={() => setMonthJumpVisible(true)}
            onToday={() => {
              const today = getTodayDateKey();
              setSelectedDate(today);
              void setMonthKey(getMonthKey());
            }}
          />

          <MealCalendarGrid
            monthKey={state.monthKey}
            summaries={state.mealDaySummaries}
            selectedDate={effectiveSelectedDate}
            currencyCode={currencyCode}
            onSelect={(date) => setSelectedDate(date)}
          />

          {/* Compact Legend */}
          <View style={[styles.legendRow, { gap: tokens.spacing.lg }]}>
            <View style={styles.legendItem}>
              <View
                style={[
                  styles.dot,
                  {
                    width: tokens.sizes.badgeDot,
                    height: tokens.sizes.badgeDot,
                    backgroundColor: tokens.colors.brand,
                  },
                ]}
              />
              <Text style={[tokens.typography.micro, { color: tokens.colors.inkMuted }]}>Settled</Text>
            </View>
            <View style={styles.legendItem}>
              <View
                style={[
                  styles.dot,
                  {
                    width: tokens.sizes.badgeDot,
                    height: tokens.sizes.badgeDot,
                    backgroundColor: tokens.colors.accentAmber,
                  },
                ]}
              />
              <Text style={[tokens.typography.micro, { color: tokens.colors.inkMuted }]}>Unpaid</Text>
            </View>
            <View style={styles.legendItem}>
              <View
                style={[
                  styles.dot,
                  {
                    width: tokens.sizes.badgeDot,
                    height: tokens.sizes.badgeDot,
                    backgroundColor: tokens.colors.accentBlue,
                  },
                ]}
              />
              <Text style={[tokens.typography.micro, { color: tokens.colors.inkMuted }]}>Note</Text>
            </View>
          </View>
        </View>

        {/* Selected Day Quick Panel */}
        <Section
          title={formatDateLabel(effectiveSelectedDate)}
          actionLabel={selectedDaySummary?.note ? "Edit note" : "Add note"}
          onActionPress={() => setNoteModalVisible(true)}
          card
        >
          <View style={{ padding: tokens.spacing.lg, gap: tokens.spacing.md }}>
            <View style={styles.dayHeaderRow}>
              <Text style={[tokens.typography.secondaryMedium, tokens.tabularNums, { color: tokens.colors.inkMuted, flex: 1 }]}>
                {selectedDaySummary && selectedDaySummary.totalCount > 0
                  ? `${selectedDaySummary.totalCount} ${selectedDaySummary.totalCount === 1 ? "meal" : "meals"} · ${formatCurrency(selectedDaySummary.totalAmount, currencyCode)}`
                  : "No meals logged for this day"}
              </Text>
              {selectedDaySummary && selectedDaySummary.settledAmount > 0 && selectedDaySummary.unpaidAmount === 0 ? (
                <Tag label="Settled" tone="brand" />
              ) : selectedDaySummary && selectedDaySummary.unpaidAmount > 0 ? (
                <Tag label={`Unpaid ${formatCurrency(selectedDaySummary.unpaidAmount, currencyCode)}`} tone="amber" />
              ) : null}
            </View>

            {selectedDaySummary?.note ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => setNoteModalVisible(true)}
                style={({ pressed }) => [
                  styles.noteBox,
                  {
                    backgroundColor: tokens.colors.blueTint,
                    borderColor: tokens.colors.line,
                    borderRadius: tokens.radius.control,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <AppIcon name="note-text-outline" size="inline" color={tokens.colors.accentBlue} />
                <Text style={[tokens.typography.secondary, { color: tokens.colors.ink, flex: 1 }]}>
                  {selectedDaySummary.note.note}
                </Text>
                <AppIcon name="pencil-outline" size="inline" color={tokens.colors.inkMuted} />
              </Pressable>
            ) : null}

            {activeTemplates.length === 0 ? (
              <EmptyState
                compact
                icon="silverware-fork-knife"
                heading="No active meal templates"
                body="Add regular meals like Lunch, Dinner, or Tea & Snacks to tap-log them quickly."
                actionLabel="Manage templates"
                onAction={() => setTemplatesModalVisible(true)}
              />
            ) : (
              <View style={{ gap: tokens.spacing.sm }}>
                {activeTemplates.map((tpl) => {
                  const log = selectedDaySummary?.logs.find((item) => item.template_id === tpl.id);
                  const qty = log?.quantity ?? 0;
                  const isSettled = log?.is_settled === 1;
                  const unitPrice = log ? log.unit_price : tpl.price;

                  return (
                    <View
                      key={tpl.id}
                      style={[
                        styles.mealRow,
                        {
                          borderColor: qty > 0 ? tokens.colors.brand : tokens.colors.line,
                          backgroundColor: qty > 0 ? tokens.colors.brandTint : tokens.colors.surface,
                          borderRadius: tokens.radius.control,
                        },
                      ]}
                    >
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Toggle ${tpl.name} on ${effectiveSelectedDate}`}
                        onPress={() => void actions.toggleMeal(effectiveSelectedDate, tpl)}
                        style={({ pressed }) => [styles.mealMainPress, { opacity: pressed ? 0.7 : 1 }]}
                      >
                        <AppIcon
                          name={qty > 0 ? "check-circle" : "circle-outline"}
                          size="inline"
                          color={qty > 0 ? tokens.colors.brand : tokens.colors.inkMuted}
                        />
                        <View style={{ flex: 1, gap: 1 }}>
                          <Text style={[tokens.typography.bodyMedium, { color: tokens.colors.ink }]}>
                            {tpl.name}
                          </Text>
                          <Text style={[tokens.typography.secondary, tokens.tabularNums, { color: tokens.colors.inkMuted }]}>
                            {qty > 1
                              ? `${formatCurrency(unitPrice, currencyCode)} × ${qty} = ${formatCurrency(unitPrice * qty, currencyCode)}`
                              : formatCurrency(unitPrice, currencyCode)}
                            {isSettled ? " · Settled" : ""}
                          </Text>
                        </View>
                      </Pressable>

                      {qty > 0 ? (
                        <View style={styles.stepperGroup}>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Decrease ${tpl.name}`}
                            disabled={isSettled}
                            hitSlop={tokens.spacing.xs}
                            onPress={() =>
                              void actions.setMealQuantity(effectiveSelectedDate, tpl, qty - 1)
                            }
                            style={({ pressed }) => [
                              styles.stepBtn,
                              {
                                width: tokens.sizes.stepperButton,
                                height: tokens.sizes.stepperButton,
                                borderRadius: tokens.radius.control,
                                borderColor: tokens.colors.lineStrong,
                                backgroundColor:
                                  pressed && !isSettled ? tokens.colors.surfaceAlt : tokens.colors.surface,
                                opacity: isSettled ? 0.4 : 1,
                                transform: pressed && !isSettled ? [{ scale: 0.94 }] : undefined,
                              },
                            ]}
                          >
                            <AppIcon name="minus" size="inline" color={tokens.colors.ink} />
                          </Pressable>
                          <Text
                            style={[
                              tokens.typography.secondaryStrong,
                              tokens.tabularNums,
                              styles.qtyText,
                              { color: tokens.colors.ink },
                            ]}
                          >
                            {qty}
                          </Text>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Increase ${tpl.name}`}
                            disabled={isSettled}
                            hitSlop={tokens.spacing.xs}
                            onPress={() =>
                              void actions.setMealQuantity(effectiveSelectedDate, tpl, qty + 1)
                            }
                            style={({ pressed }) => [
                              styles.stepBtn,
                              {
                                width: tokens.sizes.stepperButton,
                                height: tokens.sizes.stepperButton,
                                borderRadius: tokens.radius.control,
                                borderColor: tokens.colors.lineStrong,
                                backgroundColor:
                                  pressed && !isSettled ? tokens.colors.surfaceAlt : tokens.colors.surface,
                                opacity: isSettled ? 0.4 : 1,
                                transform: pressed && !isSettled ? [{ scale: 0.94 }] : undefined,
                              },
                            ]}
                          >
                            <AppIcon name="plus" size="inline" color={tokens.colors.ink} />
                          </Pressable>
                        </View>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </Section>
      </ScrollView>

      <MonthJumpModal
        visible={monthJumpVisible}
        monthKey={state.monthKey}
        selectedDate={effectiveSelectedDate}
        onClose={() => setMonthJumpVisible(false)}
        onConfirm={({ monthKey }) => {
          setMonthJumpVisible(false);
          void setMonthKey(monthKey);
        }}
        onToday={() => {
          setMonthJumpVisible(false);
          const today = getTodayDateKey();
          setSelectedDate(today);
          void setMonthKey(getMonthKey());
        }}
      />

      <BulkMealsModal
        visible={bulkModalVisible}
        monthKey={state.monthKey}
        templates={state.mealTemplates}
        currencyCode={currencyCode}
        onClose={() => setBulkModalVisible(false)}
        onConfirm={actions.bulkMarkMeals}
      />

      <SettleMealsModal
        visible={settleModalVisible}
        accountId={state.account.id}
        initialDate={effectiveSelectedDate}
        currencyCode={currencyCode}
        settlements={state.mealSettlements}
        onClose={() => setSettleModalVisible(false)}
        onSettle={actions.settleMeals}
        onUnsettle={actions.unsettlePayment}
      />

      <MealTemplatesModal
        visible={templatesModalVisible}
        templates={state.mealTemplates}
        currencyCode={currencyCode}
        onClose={() => setTemplatesModalVisible(false)}
        onSaveTemplate={actions.saveMealTemplate}
        onDeleteTemplate={actions.deleteMealTemplate}
      />

      <DayNoteModal
        visible={noteModalVisible}
        date={effectiveSelectedDate}
        initialValue={selectedDaySummary?.note?.note ?? ""}
        onCancel={() => setNoteModalVisible(false)}
        onConfirm={(note) => {
          setNoteModalVisible(false);
          void actions.saveDayNote(effectiveSelectedDate, note);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    borderWidth: 1,
  },
  heroTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
  },
  heroStatusCol: {
    alignItems: "flex-end",
    flexShrink: 0,
    gap: 4,
  },
  heroActions: {
    flexDirection: "row",
  },
  legendRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 4,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  dot: {
    borderRadius: 999,
  },
  dayHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  noteBox: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  mealRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    paddingHorizontal: 12,
    minHeight: 58,
    gap: 8,
  },
  mealMainPress: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
  },
  stepperGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  stepBtn: {
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  qtyText: {
    minWidth: 24,
    textAlign: "center",
  },
});
