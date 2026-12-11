import { useEffect, useState } from "react";
import { Alert, Platform, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import { useThemeTokens } from "@/theme";
import { formatDateLabel, getTodayDateKey } from "@/utils/formatters";
import { formatCurrency } from "../constants";
import { getUnpaidMealsSummary } from "../db/meals";
import { CurrencyCode, MealSettlement } from "../types";

function isValidDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export function SettleMealsModal({
  visible,
  accountId,
  initialDate,
  currencyCode,
  settlements,
  onClose,
  onSettle,
  onUnsettle,
}: {
  visible: boolean;
  accountId: string;
  initialDate?: string | null;
  currencyCode: CurrencyCode;
  settlements: MealSettlement[];
  onClose: () => void;
  onSettle: (payload: { upToDate: string; note: string; alsoLogExpense: boolean }) => Promise<boolean | void>;
  onUnsettle: (settlementId: string) => Promise<boolean | void>;
}) {
  const tokens = useThemeTokens();
  const [upToDate, setUpToDate] = useState(getTodayDateKey());
  const [note, setNote] = useState("");
  const [alsoLogExpense, setAlsoLogExpense] = useState(false);
  const [preview, setPreview] = useState({ mealCount: 0, entryCount: 0, totalAmount: 0, earliestDate: null as string | null });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [busySettlementId, setBusySettlementId] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setUpToDate(initialDate || getTodayDateKey());
    setNote("");
    setAlsoLogExpense(false);
    setError(null);
  }, [initialDate, visible]);

  useEffect(() => {
    if (!visible) {
      return;
    }
    if (!isValidDateKey(upToDate)) {
      setPreview({ mealCount: 0, entryCount: 0, totalAmount: 0, earliestDate: null });
      return;
    }
    let cancelled = false;
    void getUnpaidMealsSummary(accountId, upToDate).then((res) => {
      if (!cancelled) {
        setPreview(res);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [accountId, upToDate, visible, settlements.length]);

  const handleConfirm = async () => {
    if (!isValidDateKey(upToDate)) {
      setError("Enter a valid YYYY-MM-DD date.");
      return;
    }
    if (preview.entryCount === 0) {
      setError(`No unpaid meals found up to ${upToDate}.`);
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const ok = await onSettle({ upToDate, note, alsoLogExpense });
      if (ok !== false) {
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not settle meals.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleUnsettle = (item: MealSettlement) => {
    if (busySettlementId) return;
    const runUndo = async () => {
      setError(null);
      setBusySettlementId(item.id);
      try {
        await onUnsettle(item.id);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not reverse settlement.");
      } finally {
        setBusySettlementId(null);
      }
    };

    if (Platform.OS === "web" && typeof window !== "undefined") {
      if (window.confirm(`Undo settlement of ${formatCurrency(item.amount, currencyCode)}?`)) {
        void runUndo();
      }
      return;
    }

    Alert.alert(
      "Undo settlement",
      `Reverse settlement of ${formatCurrency(item.amount, currencyCode)} (${item.meal_count} meals)?`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Undo", style: "destructive", onPress: () => void runUndo() },
      ],
    );
  };

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <ScrollView
        contentContainerStyle={{ gap: tokens.spacing.md }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={{ gap: 2 }}>
          <Text style={[tokens.typography.heading, { color: tokens.colors.ink }]}>Settle meal payments</Text>
          <Text style={[tokens.typography.secondary, { color: tokens.colors.inkMuted }]}>
            Mark unpaid meals up to a chosen date as settled.
          </Text>
        </View>

        <View style={{ gap: 4 }}>
          <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>SETTLE UP TO DATE</Text>
          <TextInput
            accessibilityLabel="Settle up to date"
            value={upToDate}
            onChangeText={setUpToDate}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={tokens.colors.inkMuted}
            style={[
              styles.input,
              tokens.typography.bodyMedium,
              tokens.tabularNums,
              {
                color: tokens.colors.ink,
                backgroundColor: tokens.colors.surfaceAlt,
                borderColor: tokens.colors.line,
                borderRadius: tokens.radius.control,
              },
            ]}
          />
        </View>

        <View
          style={[
            styles.summaryCard,
            {
              backgroundColor: preview.entryCount > 0 ? tokens.colors.brandTint : tokens.colors.surfaceAlt,
              borderColor: preview.entryCount > 0 ? tokens.colors.brand : tokens.colors.line,
              borderRadius: tokens.radius.card,
            },
          ]}
        >
          <View style={styles.summaryTop}>
            <Text
              style={[
                tokens.typography.label,
                { color: preview.entryCount > 0 ? tokens.colors.brand : tokens.colors.inkMuted },
              ]}
            >
              UNPAID BALANCE
            </Text>
            <Text
              style={[
                tokens.typography.secondary,
                tokens.tabularNums,
                { color: preview.entryCount > 0 ? tokens.colors.brand : tokens.colors.inkMuted },
              ]}
            >
              {preview.mealCount} {preview.mealCount === 1 ? "meal" : "meals"}
            </Text>
          </View>
          <Text style={[tokens.typography.display, tokens.tabularNums, { color: tokens.colors.ink }]}>
            {formatCurrency(preview.totalAmount, currencyCode)}
          </Text>
          {preview.earliestDate ? (
            <Text style={[tokens.typography.secondary, { color: tokens.colors.inkMuted }]}>
              From {formatDateLabel(preview.earliestDate)} through {formatDateLabel(upToDate)}
            </Text>
          ) : (
            <Text style={[tokens.typography.secondary, { color: tokens.colors.inkMuted }]}>
              No unpaid meals through this date.
            </Text>
          )}
        </View>

        <View style={{ gap: 4 }}>
          <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>PAYMENT NOTE (OPTIONAL)</Text>
          <TextInput
            accessibilityLabel="Payment note"
            value={note}
            onChangeText={setNote}
            placeholder="e.g. Paid via UPI"
            placeholderTextColor={tokens.colors.inkMuted}
            style={[
              styles.input,
              tokens.typography.body,
              {
                color: tokens.colors.ink,
                backgroundColor: tokens.colors.surfaceAlt,
                borderColor: tokens.colors.line,
                borderRadius: tokens.radius.control,
              },
            ]}
          />
        </View>

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={[tokens.typography.bodyMedium, { color: tokens.colors.ink }]}>
              Also add to Expenses list
            </Text>
            <Text style={[tokens.typography.secondary, { color: tokens.colors.inkMuted }]}>
              Leave off to avoid double-counting meals in Analytics
            </Text>
          </View>
          <Switch
            accessibilityRole="switch"
            accessibilityLabel="Also add to Expenses list"
            value={alsoLogExpense}
            onValueChange={setAlsoLogExpense}
            trackColor={{ false: tokens.colors.lineStrong, true: tokens.colors.brand }}
            thumbColor={tokens.colors.surface}
          />
        </View>

        {error ? (
          <Text style={[tokens.typography.secondary, { color: tokens.colors.danger }]}>{error}</Text>
        ) : null}

        <View style={[styles.actions, { gap: tokens.spacing.sm }]}>
          <Button label="Cancel" variant="secondary" flex onPress={onClose} />
          <Button
            label="Settle payment"
            variant="primary"
            icon="check"
            flex
            disabled={submitting || preview.entryCount === 0}
            onPress={() => void handleConfirm()}
          />
        </View>

        {settlements.length > 0 ? (
          <View style={{ gap: tokens.spacing.xs, marginTop: tokens.spacing.xs }}>
            <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>RECENT SETTLEMENTS</Text>
            {settlements.slice(0, 4).map((item) => (
              <View
                key={item.id}
                style={[
                  styles.historyRow,
                  {
                    borderColor: tokens.colors.line,
                    borderRadius: tokens.radius.control,
                    backgroundColor: tokens.colors.bg,
                  },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[tokens.typography.secondaryStrong, tokens.tabularNums, { color: tokens.colors.ink }]}>
                    {formatCurrency(item.amount, currencyCode)} · {item.meal_count} meals
                  </Text>
                  <Text style={[tokens.typography.secondary, { color: tokens.colors.inkMuted }]}>
                    Up to {formatDateLabel(item.settled_up_to_date)}
                    {item.note ? ` · ${item.note}` : ""}
                  </Text>
                </View>
                <Button
                  label="Undo"
                  variant="dangerText"
                  size="compact"
                  disabled={busySettlementId === item.id}
                  onPress={() => handleUnsettle(item)}
                />
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  input: {
    borderWidth: 1,
    minHeight: 44,
    paddingHorizontal: 12,
  },
  summaryCard: {
    borderWidth: 1,
    padding: 14,
    gap: 4,
  },
  summaryTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  actions: {
    flexDirection: "row",
  },
  historyRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
});
