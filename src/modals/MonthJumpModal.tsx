import { useEffect, useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import { useThemeTokens } from "@/theme";
import { buildMonthKey, formatDateLabel, formatMonthYearLabel, getTodayDateKey } from "@/utils/formatters";

export function MonthJumpModal({
  visible,
  monthKey,
  selectedDate,
  mode = "month",
  onClose,
  onConfirm,
  onToday,
}: {
  visible: boolean;
  monthKey: string;
  selectedDate?: string | null;
  mode?: "month" | "date";
  onClose: () => void;
  onConfirm: (payload: { monthKey: string; date?: string }) => void;
  onToday: () => void;
}) {
  const tokens = useThemeTokens();
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [day, setDay] = useState("");
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) {
      return;
    }
    const sourceDate = selectedDate ?? `${monthKey}-01`;
    const [currentYear, currentMonth, currentDay] = sourceDate.split("-");
    setMonth(String(Number(currentMonth)));
    setYear(currentYear);
    setDay(String(Number(currentDay ?? "1")));
    setErrorText(null);
  }, [monthKey, selectedDate, visible]);

  const handleConfirm = () => {
    const numericMonth = Number(month);
    const numericYear = Number(year);
    if (!Number.isFinite(numericMonth) || numericMonth < 1 || numericMonth > 12) {
      setErrorText("Enter a month between 1 and 12.");
      return;
    }
    if (!Number.isFinite(numericYear) || numericYear < 2000 || numericYear > 2100) {
      setErrorText("Enter a year between 2000 and 2100.");
      return;
    }
    if (mode === "date") {
      const numericDay = Number(day);
      const maxDay = new Date(numericYear, numericMonth, 0).getDate();
      if (!Number.isFinite(numericDay) || numericDay < 1 || numericDay > maxDay) {
        setErrorText(`Enter a day between 1 and ${maxDay}.`);
        return;
      }
      const nextMonthKey = buildMonthKey(numericYear, numericMonth);
      const date = `${nextMonthKey}-${String(numericDay).padStart(2, "0")}`;
      onConfirm({ monthKey: nextMonthKey, date });
      return;
    }
    onConfirm({ monthKey: buildMonthKey(numericYear, numericMonth) });
  };

  const currentLabel =
    mode === "date"
      ? formatDateLabel(selectedDate ?? getTodayDateKey())
      : formatMonthYearLabel(monthKey);

  const inputStyle = [
    styles.input,
    tokens.typography.heading,
    tokens.tabularNums,
    {
      minHeight: tokens.sizes.touchMin,
      color: tokens.colors.ink,
      backgroundColor: tokens.colors.surfaceAlt,
      borderRadius: tokens.radius.control,
      paddingHorizontal: tokens.spacing.md,
    },
  ];

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View style={{ gap: tokens.spacing.md }}>
        <View style={styles.header}>
          <Text style={[tokens.typography.heading, { color: tokens.colors.ink }]}>
            {mode === "date" ? "Jump to date" : "Jump to month"}
          </Text>
          <Text style={[tokens.typography.secondary, { color: tokens.colors.inkMuted }]}>
            Current: {currentLabel}
          </Text>
        </View>

        <View style={[styles.row, { gap: tokens.spacing.sm }]}>
          {mode === "date" ? (
            <View style={[styles.field, { gap: tokens.spacing.xs }]}>
              <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>Day</Text>
              <TextInput
                accessibilityLabel="Day"
                value={day}
                onChangeText={(text) => {
                  setDay(text);
                  setErrorText(null);
                }}
                keyboardType="number-pad"
                placeholder="15"
                placeholderTextColor={tokens.colors.inkMuted}
                selectionColor={tokens.colors.brand}
                style={inputStyle}
              />
            </View>
          ) : null}
          <View style={[styles.field, { gap: tokens.spacing.xs }]}>
            <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>Month</Text>
            <TextInput
              accessibilityLabel="Month"
              value={month}
              onChangeText={(text) => {
                setMonth(text);
                setErrorText(null);
              }}
              keyboardType="number-pad"
              placeholder="12"
              placeholderTextColor={tokens.colors.inkMuted}
              selectionColor={tokens.colors.brand}
              style={inputStyle}
            />
          </View>
          <View style={[styles.field, { gap: tokens.spacing.xs }]}>
            <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>Year</Text>
            <TextInput
              accessibilityLabel="Year"
              value={year}
              onChangeText={(text) => {
                setYear(text);
                setErrorText(null);
              }}
              keyboardType="number-pad"
              placeholder="2026"
              placeholderTextColor={tokens.colors.inkMuted}
              selectionColor={tokens.colors.brand}
              style={inputStyle}
            />
          </View>
        </View>

        {errorText ? (
          <Text style={[tokens.typography.secondary, { color: tokens.colors.danger }]}>
            {errorText}
          </Text>
        ) : null}

        <View style={[styles.actions, { gap: tokens.spacing.sm }]}>
          <Button label="Today" variant="secondary" icon="clock-outline" flex onPress={onToday} />
          <Button label="Jump" variant="primary" icon="arrow-right" flex onPress={handleConfirm} />
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: 2,
  },
  row: {
    flexDirection: "row",
  },
  field: {
    flex: 1,
  },
  input: {
    textAlign: "center",
  },
  actions: {
    flexDirection: "row",
  },
});
