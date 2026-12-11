import { useEffect, useState } from "react";
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { AppIcon } from "@/components/AppIcon";
import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import { useThemeTokens } from "@/theme";
import { getTodayDateKey } from "@/utils/formatters";
import { EXPENSE_LOG_CATEGORIES, getCategoryMeta, getCurrencyMeta } from "../constants";
import { persistReceiptImage } from "../db/expenses";
import { CurrencyCode, ExpenseCategory, ExpenseRecord } from "../types";

function isValidDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export type ExpenseDraft = {
  id?: string;
  date: string;
  title: string;
  amount: string;
  category: ExpenseCategory;
  note: string;
  receiptUri: string | null;
};

export function ExpenseFormModal({
  visible,
  initialExpense,
  prefill,
  currencyCode,
  onClose,
  onSave,
  onDelete,
}: {
  visible: boolean;
  initialExpense: ExpenseRecord | null;
  prefill?: Partial<ExpenseDraft> | null;
  currencyCode: CurrencyCode;
  onClose: () => void;
  onSave: (payload: {
    id?: string;
    date: string;
    title: string;
    amount: number;
    category: ExpenseCategory;
    note: string | null;
    receiptUri: string | null;
  }) => Promise<boolean | void>;
  onDelete?: (expenseId: string) => Promise<boolean | void>;
}) {
  const tokens = useThemeTokens();
  const currencySymbol = getCurrencyMeta(currencyCode).symbol;

  const [title, setTitle] = useState("");
  const [amountText, setAmountText] = useState("");
  const [date, setDate] = useState(getTodayDateKey());
  const [category, setCategory] = useState<ExpenseCategory>("Other");
  const [note, setNote] = useState("");
  const [receiptUri, setReceiptUri] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!visible) return;
    if (initialExpense) {
      setTitle(initialExpense.title);
      setAmountText(String(initialExpense.amount));
      setDate(initialExpense.date);
      setCategory(initialExpense.category);
      setNote(initialExpense.note ?? "");
      setReceiptUri(initialExpense.receipt_uri ?? null);
    } else {
      setTitle(prefill?.title ?? "");
      setAmountText(prefill?.amount ?? "");
      setDate(prefill?.date ?? getTodayDateKey());
      setCategory(prefill?.category ?? "Other");
      setNote(prefill?.note ?? "");
      setReceiptUri(prefill?.receiptUri ?? null);
    }
    setError(null);
  }, [initialExpense, prefill, visible]);

  const pickReceipt = async (fromCamera: boolean) => {
    try {
      if (fromCamera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          setError("Camera permission is needed to snap a receipt.");
          return;
        }
        const res = await ImagePicker.launchCameraAsync({
          mediaTypes: ["images"],
          quality: 0.7,
          base64: Platform.OS === "web",
        });
        if (!res.canceled && res.assets[0]?.uri) {
          const saved = await persistReceiptImage(res.assets[0].uri, res.assets[0].base64);
          setReceiptUri(saved);
        }
      } else {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          setError("Photo library permission is needed to attach a receipt.");
          return;
        }
        const res = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          quality: 0.7,
          base64: Platform.OS === "web",
        });
        if (!res.canceled && res.assets[0]?.uri) {
          const saved = await persistReceiptImage(res.assets[0].uri, res.assets[0].base64);
          setReceiptUri(saved);
        }
      }
    } catch {
      setError("Could not attach receipt image.");
    }
  };

  const handleSave = async () => {
    const numericAmount = Number(amountText);
    if (!title.trim()) {
      setError("Enter an expense title.");
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError("Enter an amount greater than 0.");
      return;
    }
    if (!isValidDateKey(date)) {
      setError("Use YYYY-MM-DD date format.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const ok = await onSave({
        id: initialExpense?.id,
        date,
        title: title.trim(),
        amount: numericAmount,
        category,
        note: note.trim() || null,
        receiptUri,
      });
      if (ok !== false) {
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save expense.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!initialExpense || !onDelete || submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const ok = await onDelete(initialExpense.id);
      if (ok !== false) {
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete expense.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <ScrollView
        contentContainerStyle={{ gap: tokens.spacing.md }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={[tokens.typography.title, { color: tokens.colors.ink }]}>
          {initialExpense ? "Edit expense" : "Log expense"}
        </Text>

        <View style={[styles.row, { gap: tokens.spacing.sm }]}>
          <View style={{ flex: 2, gap: 6 }}>
            <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>TITLE</Text>
            <TextInput
              accessibilityLabel="Expense title"
              value={title}
              onChangeText={setTitle}
              placeholder="e.g. Coffee, Groceries"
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
          <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
            <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>
              AMOUNT ({currencySymbol})
            </Text>
            <TextInput
              accessibilityLabel="Expense amount"
              value={amountText}
              onChangeText={setAmountText}
              keyboardType="decimal-pad"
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

        <View style={{ gap: 6 }}>
          <View style={styles.labelRow}>
            <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>DATE</Text>
            {date !== getTodayDateKey() ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Set date to today"
                onPress={() => setDate(getTodayDateKey())}
                hitSlop={tokens.spacing.sm}
              >
                <Text style={[tokens.typography.micro, { color: tokens.colors.brand }]}>Use today</Text>
              </Pressable>
            ) : null}
          </View>
          <TextInput
            accessibilityLabel="Expense date"
            value={date}
            onChangeText={setDate}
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

        <View style={{ gap: tokens.spacing.xs }}>
          <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>CATEGORY</Text>
          <View style={[styles.chipGrid, { gap: tokens.spacing.xs }]}>
            {EXPENSE_LOG_CATEGORIES.map((cat) => {
              const selected = category === cat;
              const meta = getCategoryMeta(cat);
              return (
                <Pressable
                  key={cat}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setCategory(cat)}
                  style={[
                    styles.catChip,
                    {
                      borderColor: selected ? tokens.colors.brand : tokens.colors.line,
                      backgroundColor: selected ? tokens.colors.brandTint : tokens.colors.bg,
                      borderRadius: tokens.radius.pill,
                    },
                  ]}
                >
                  <AppIcon
                    name={meta.icon}
                    size="inline"
                    color={selected ? tokens.colors.brand : meta.color}
                  />
                  <Text
                    style={[
                      tokens.typography.secondaryMedium,
                      { color: selected ? tokens.colors.brand : tokens.colors.ink },
                    ]}
                  >
                    {cat}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={{ gap: 6 }}>
          <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>NOTE (OPTIONAL)</Text>
          <TextInput
            accessibilityLabel="Expense note"
            value={note}
            onChangeText={setNote}
            placeholder="Add extra context..."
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

        <View style={{ gap: tokens.spacing.xs }}>
          <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>RECEIPT IMAGE</Text>
          {receiptUri ? (
            <View style={{ gap: tokens.spacing.xs }}>
              <Image
                source={{ uri: receiptUri }}
                style={[styles.receiptPreview, { borderRadius: tokens.radius.card, borderColor: tokens.colors.line }]}
                resizeMode="cover"
              />
              <Button
                label="Remove receipt"
                variant="dangerText"
                size="compact"
                icon="trash-can-outline"
                onPress={() => setReceiptUri(null)}
              />
            </View>
          ) : (
            <View style={[styles.row, { gap: tokens.spacing.sm }]}>
              <Button
                label="Choose photo"
                variant="secondary"
                size="compact"
                icon="image-outline"
                flex
                onPress={() => void pickReceipt(false)}
              />
              {Platform.OS !== "web" ? (
                <Button
                  label="Camera"
                  variant="secondary"
                  size="compact"
                  icon="camera-outline"
                  flex
                  onPress={() => void pickReceipt(true)}
                />
              ) : null}
            </View>
          )}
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
            label={initialExpense ? "Save changes" : "Log expense"}
            variant="primary"
            icon="check"
            flex
            disabled={submitting}
            onPress={() => void handleSave()}
          />
        </View>

        {initialExpense && onDelete ? (
          <Button
            label="Delete expense"
            variant="dangerText"
            size="compact"
            icon="trash-can-outline"
            disabled={submitting}
            onPress={() => void handleDelete()}
          />
        ) : null}
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  input: {
    minHeight: 44,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  chipGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  catChip: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    minHeight: 44,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 6,
  },
  receiptPreview: {
    width: "100%",
    height: 150,
    borderWidth: 1,
  },
  errorBanner: {
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
});
