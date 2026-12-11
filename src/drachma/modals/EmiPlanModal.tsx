import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import { useThemeTokens } from "@/theme";
import { getTodayDateKey } from "@/utils/formatters";
import { formatCurrency, getCurrencyMeta } from "../constants";
import { CurrencyCode } from "../types";

function isValidDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export function EmiPlanModal({
  visible,
  currencyCode,
  onClose,
  onCreate,
}: {
  visible: boolean;
  currencyCode: CurrencyCode;
  onClose: () => void;
  onCreate: (input: {
    title: string;
    lender: string | null;
    monthlyAmount: number;
    totalInstallments: number;
    startDate: string;
    dueDay: number;
    initialPaidCount: number;
    syncToExpenses: boolean;
  }) => Promise<boolean | void>;
}) {
  const tokens = useThemeTokens();
  const symbol = getCurrencyMeta(currencyCode).symbol;

  const [title, setTitle] = useState("");
  const [lender, setLender] = useState("");
  const [monthlyAmountText, setMonthlyAmountText] = useState("");
  const [totalText, setTotalText] = useState("12");
  const [paidText, setPaidText] = useState("0");
  const [startDate, setStartDate] = useState(getTodayDateKey());
  const [syncToExpenses, setSyncToExpenses] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setTitle("");
    setLender("");
    setMonthlyAmountText("");
    setTotalText("12");
    setPaidText("0");
    setStartDate(getTodayDateKey());
    setSyncToExpenses(true);
    setError(null);
  }, [visible]);

  const handleSubmit = async () => {
    const monthlyAmount = Number(monthlyAmountText);
    const totalInstallments = Math.floor(Number(totalText));
    const initialPaidCount = Math.max(0, Math.floor(Number(paidText) || 0));

    if (!title.trim()) {
      setError("Enter a loan or EMI name.");
      return;
    }
    if (!Number.isFinite(monthlyAmount) || monthlyAmount <= 0) {
      setError("Enter a valid monthly EMI amount.");
      return;
    }
    if (!Number.isFinite(totalInstallments) || totalInstallments < 1 || totalInstallments > 360) {
      setError("Total installments must be between 1 and 360.");
      return;
    }
    if (initialPaidCount > totalInstallments) {
      setError("Already paid installments cannot exceed total installments.");
      return;
    }
    if (!isValidDateKey(startDate)) {
      setError("Enter a valid YYYY-MM-DD start date.");
      return;
    }

    const dueDay = Number(startDate.split("-")[2]) || 5;
    setError(null);
    setSubmitting(true);
    try {
      const ok = await onCreate({
        title: title.trim(),
        lender: lender.trim() || null,
        monthlyAmount,
        totalInstallments,
        startDate,
        dueDay,
        initialPaidCount,
        syncToExpenses,
      });
      if (ok !== false) {
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create EMI plan.");
    } finally {
      setSubmitting(false);
    }
  };

  const monthlyPreview = Number(monthlyAmountText);
  const totalPreview = Math.floor(Number(totalText));
  const paidPreview = Math.max(0, Math.min(totalPreview || 0, Math.floor(Number(paidText) || 0)));
  const hasPreview =
    Number.isFinite(monthlyPreview) &&
    monthlyPreview > 0 &&
    Number.isFinite(totalPreview) &&
    totalPreview >= 1 &&
    totalPreview <= 360;

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <ScrollView
        contentContainerStyle={{ gap: tokens.spacing.md }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={{ gap: 4 }}>
          <Text style={[tokens.typography.title, { color: tokens.colors.ink }]}>Add EMI / loan plan</Text>
          <Text style={[tokens.typography.secondary, { color: tokens.colors.inkMuted }]}>
            Track monthly installments and optionally sync paid EMIs into Expenses.
          </Text>
        </View>

        <View style={{ gap: 6 }}>
          <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>PLAN NAME</Text>
          <TextInput
            accessibilityLabel="Plan name"
            value={title}
            onChangeText={setTitle}
            placeholder="e.g. Laptop EMI, Bike Loan"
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

        <View style={[styles.row, { gap: tokens.spacing.sm }]}>
          <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
            <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>
              MONTHLY EMI ({symbol})
            </Text>
            <TextInput
              accessibilityLabel="Monthly EMI amount"
              value={monthlyAmountText}
              onChangeText={setMonthlyAmountText}
              keyboardType="decimal-pad"
              placeholder="4500"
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
          <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
            <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>LENDER (OPTIONAL)</Text>
            <TextInput
              accessibilityLabel="Lender name"
              value={lender}
              onChangeText={setLender}
              placeholder="e.g. HDFC"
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
        </View>

        <View style={[styles.row, { gap: tokens.spacing.sm }]}>
          <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
            <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>TOTAL MONTHS</Text>
            <TextInput
              accessibilityLabel="Total months"
              value={totalText}
              onChangeText={setTotalText}
              keyboardType="number-pad"
              placeholder="12"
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
          <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
            <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>ALREADY PAID</Text>
            <TextInput
              accessibilityLabel="Already paid months"
              value={paidText}
              onChangeText={setPaidText}
              keyboardType="number-pad"
              placeholder="0"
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
        </View>

        {hasPreview ? (
          <View
            style={[
              styles.previewStrip,
              {
                backgroundColor: tokens.colors.brandTint,
                borderColor: `${tokens.colors.brand}33`,
                borderRadius: tokens.radius.control,
              },
            ]}
          >
            <Text style={[tokens.typography.secondary, tokens.tabularNums, { color: tokens.colors.brand }]}>
              Total {formatCurrency(monthlyPreview * totalPreview, currencyCode)}
            </Text>
            <Text style={[tokens.typography.secondaryStrong, tokens.tabularNums, { color: tokens.colors.brand }]}>
              Remaining {formatCurrency(monthlyPreview * (totalPreview - paidPreview), currencyCode)}
            </Text>
          </View>
        ) : null}

        <View style={{ gap: 6 }}>
          <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>FIRST DUE DATE</Text>
          <TextInput
            accessibilityLabel="First due date"
            value={startDate}
            onChangeText={setStartDate}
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
            styles.switchRow,
            {
              backgroundColor: tokens.colors.bg,
              borderColor: tokens.colors.line,
              borderRadius: tokens.radius.control,
            },
          ]}
        >
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[tokens.typography.bodyMedium, { color: tokens.colors.ink }]}>
              Sync paid installments to Expenses
            </Text>
            <Text style={[tokens.typography.secondary, { color: tokens.colors.inkMuted }]}>
              Logs an EMI & Loans expense automatically when marked paid
            </Text>
          </View>
          <Switch
            accessibilityRole="switch"
            accessibilityLabel="Sync paid installments to Expenses"
            value={syncToExpenses}
            onValueChange={setSyncToExpenses}
            trackColor={{ false: tokens.colors.lineStrong, true: tokens.colors.brand }}
            thumbColor={tokens.colors.surface}
          />
        </View>

        {error ? (
          <View
            style={[
              styles.errorBanner,
              {
                backgroundColor: tokens.colors.dangerTint,
                borderRadius: tokens.radius.control,
              },
            ]}
          >
            <Text style={[tokens.typography.secondary, { color: tokens.colors.danger }]}>{error}</Text>
          </View>
        ) : null}

        <View style={[styles.row, { gap: tokens.spacing.sm }]}>
          <Button label="Cancel" variant="secondary" flex onPress={onClose} />
          <Button
            label="Create plan"
            variant="primary"
            icon="check"
            flex
            disabled={submitting}
            onPress={() => void handleSubmit()}
          />
        </View>
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
  },
  input: {
    minHeight: 44,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  previewStrip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    padding: 12,
    gap: 12,
  },
  errorBanner: {
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
});
