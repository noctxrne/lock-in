import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { AppIcon } from "@/components/AppIcon";
import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import { SegmentedControl } from "@/components/SegmentedControl";
import { useThemeTokens } from "@/theme";
import { getTodayDateKey } from "@/utils/formatters";
import { formatCurrency } from "../constants";
import { CurrencyCode, MealTemplate } from "../types";

function isValidDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export function BulkMealsModal({
  visible,
  monthKey,
  templates,
  currencyCode,
  onClose,
  onConfirm,
}: {
  visible: boolean;
  monthKey: string;
  templates: MealTemplate[];
  currencyCode: CurrencyCode;
  onClose: () => void;
  onConfirm: (payload: {
    startDate: string;
    endDate: string;
    templates: MealTemplate[];
    mode: "mark" | "clear";
    weekdaysOnly: boolean;
  }) => Promise<boolean | void>;
}) {
  const tokens = useThemeTokens();
  const activeTemplates = useMemo(() => templates.filter((t) => t.is_active === 1), [templates]);

  const [mode, setMode] = useState<"Mark" | "Clear">("Mark");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [weekdaysOnly, setWeekdaysOnly] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!visible) return;
    const today = getTodayDateKey();
    const defaultStart = `${monthKey}-01`;
    const defaultEnd = today.startsWith(monthKey) ? today : `${monthKey}-07`;
    setStartDate(defaultStart);
    setEndDate(defaultEnd);
    setMode("Mark");
    setWeekdaysOnly(false);
    setSelectedIds(activeTemplates.map((t) => t.id));
    setError(null);
  }, [activeTemplates, monthKey, visible]);

  const applyPreset = (preset: "week" | "month") => {
    const [y, m] = monthKey.split("-").map(Number);
    const daysInMonth = new Date(y, m, 0).getDate();
    if (preset === "month") {
      setStartDate(`${monthKey}-01`);
      setEndDate(`${monthKey}-${String(daysInMonth).padStart(2, "0")}`);
      return;
    }
    const today = getTodayDateKey();
    const anchor = today.startsWith(monthKey) ? new Date() : new Date(y, m - 1, 1);
    const day = anchor.getDay();
    const monday = new Date(anchor);
    monday.setDate(anchor.getDate() - (day === 0 ? 6 : day - 1));
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    const fmt = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    setStartDate(fmt(monday));
    setEndDate(fmt(sunday));
  };

  const toggleTemplate = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const handleSubmit = async () => {
    if (!isValidDateKey(startDate) || !isValidDateKey(endDate)) {
      setError("Use YYYY-MM-DD format for both dates.");
      return;
    }
    if (startDate > endDate) {
      setError("Start date must be on or before end date.");
      return;
    }
    const chosen = activeTemplates.filter((t) => selectedIds.includes(t.id));
    if (chosen.length === 0) {
      setError("Select at least one meal template.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const ok = await onConfirm({
        startDate,
        endDate,
        templates: chosen,
        mode: mode === "Mark" ? "mark" : "clear",
        weekdaysOnly,
      });
      if (ok !== false) {
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bulk update failed.");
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
        <View style={{ gap: 2 }}>
          <Text style={[tokens.typography.heading, { color: tokens.colors.ink }]}>Bulk mark meals</Text>
          <Text style={[tokens.typography.secondary, { color: tokens.colors.inkMuted }]}>
            Apply or clear meal templates across a date range. Already settled entries stay locked.
          </Text>
        </View>

        <SegmentedControl options={["Mark", "Clear"]} value={mode} onChange={setMode} compact />

        <View style={[styles.presetsRow, { gap: tokens.spacing.sm }]}>
          <Pressable
            accessibilityRole="button"
            onPress={() => applyPreset("week")}
            style={({ pressed }) => [
              styles.chip,
              {
                borderColor: tokens.colors.lineStrong,
                borderRadius: tokens.radius.pill,
                backgroundColor: pressed ? tokens.colors.surfaceAlt : tokens.colors.bg,
              },
            ]}
          >
            <Text style={[tokens.typography.label, { color: tokens.colors.brand }]}>This week</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => applyPreset("month")}
            style={({ pressed }) => [
              styles.chip,
              {
                borderColor: tokens.colors.lineStrong,
                borderRadius: tokens.radius.pill,
                backgroundColor: pressed ? tokens.colors.surfaceAlt : tokens.colors.bg,
              },
            ]}
          >
            <Text style={[tokens.typography.label, { color: tokens.colors.brand }]}>Full month</Text>
          </Pressable>
        </View>

        <View style={[styles.dateRow, { gap: tokens.spacing.sm }]}>
          <View style={styles.dateCol}>
            <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>START DATE</Text>
            <TextInput
              accessibilityLabel="Start date"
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
          <View style={styles.dateCol}>
            <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>END DATE</Text>
            <TextInput
              accessibilityLabel="End date"
              value={endDate}
              onChangeText={setEndDate}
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
        </View>

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={[tokens.typography.bodyMedium, { color: tokens.colors.ink }]}>Weekdays only (Mon–Fri)</Text>
            <Text style={[tokens.typography.secondary, { color: tokens.colors.inkMuted }]}>
              Skip Saturdays and Sundays
            </Text>
          </View>
          <Switch
            accessibilityRole="switch"
            accessibilityLabel="Weekdays only"
            value={weekdaysOnly}
            onValueChange={setWeekdaysOnly}
            trackColor={{ false: tokens.colors.lineStrong, true: tokens.colors.brand }}
            thumbColor={tokens.colors.surface}
          />
        </View>

        <View style={{ gap: tokens.spacing.xs }}>
          <Text style={[tokens.typography.label, tokens.tabularNums, { color: tokens.colors.inkMuted }]}>
            {`MEALS · ${selectedIds.length} SELECTED`}
          </Text>
          {activeTemplates.map((tpl) => {
            const selected = selectedIds.includes(tpl.id);
            return (
              <Pressable
                key={tpl.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: selected }}
                onPress={() => toggleTemplate(tpl.id)}
                style={({ pressed }) => [
                  styles.tplRow,
                  {
                    borderColor: selected ? tokens.colors.brand : tokens.colors.line,
                    backgroundColor: selected
                      ? tokens.colors.brandTint
                      : pressed
                        ? tokens.colors.surfaceAlt
                        : tokens.colors.surface,
                    borderRadius: tokens.radius.control,
                  },
                ]}
              >
                <AppIcon
                  name={selected ? "checkbox-marked" : "checkbox-blank-outline"}
                  size="inline"
                  color={selected ? tokens.colors.brand : tokens.colors.inkMuted}
                />
                <Text style={[tokens.typography.bodyMedium, { color: tokens.colors.ink, flex: 1 }]}>
                  {tpl.name}
                </Text>
                <Text style={[tokens.typography.secondaryMedium, tokens.tabularNums, { color: tokens.colors.inkMuted }]}>
                  {formatCurrency(tpl.price, currencyCode)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {error ? (
          <Text style={[tokens.typography.secondary, { color: tokens.colors.danger }]}>{error}</Text>
        ) : null}

        <View style={[styles.actions, { gap: tokens.spacing.sm }]}>
          <Button label="Cancel" variant="secondary" flex onPress={onClose} />
          <Button
            label={mode === "Mark" ? "Apply meals" : "Clear unpaid"}
            variant="primary"
            icon="check"
            flex
            disabled={submitting || activeTemplates.length === 0}
            onPress={() => void handleSubmit()}
          />
        </View>
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  presetsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  chip: {
    borderWidth: 1,
    minHeight: 44,
    paddingHorizontal: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  dateRow: {
    flexDirection: "row",
  },
  dateCol: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  input: {
    borderWidth: 1,
    minWidth: 0,
    minHeight: 44,
    paddingHorizontal: 12,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  tplRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    minHeight: 48,
    paddingHorizontal: 12,
    gap: 10,
  },
  actions: {
    flexDirection: "row",
  },
});
