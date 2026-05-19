import { useEffect, useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { PunchButton } from "@/components/PunchButton";
import { BottomSheet } from "@/components/BottomSheet";
import { useAppContext } from "@/context/AppContext";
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
  const { state } = useAppContext();
  const tokens = useThemeTokens(state.settings.darkMode);
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [day, setDay] = useState("");

  useEffect(() => {
    if (!visible) {
      return;
    }
    const sourceDate = selectedDate ?? `${monthKey}-01`;
    const [currentYear, currentMonth, currentDay] = sourceDate.split("-");
    setMonth(String(Number(currentMonth)));
    setYear(currentYear);
    setDay(String(Number(currentDay ?? "1")));
  }, [monthKey, selectedDate, visible]);

  const handleConfirm = () => {
    const numericMonth = Number(month);
    const numericYear = Number(year);
    if (!Number.isFinite(numericMonth) || numericMonth < 1 || numericMonth > 12) {
      return;
    }
    if (!Number.isFinite(numericYear) || numericYear < 2000 || numericYear > 2100) {
      return;
    }
    if (mode === "date") {
      const numericDay = Number(day);
      const maxDay = new Date(numericYear, numericMonth, 0).getDate();
      if (!Number.isFinite(numericDay) || numericDay < 1 || numericDay > maxDay) {
        return;
      }
      const monthKey = buildMonthKey(numericYear, numericMonth);
      const date = `${monthKey}-${String(numericDay).padStart(2, "0")}`;
      onConfirm({ monthKey, date });
      return;
    }
    onConfirm({ monthKey: buildMonthKey(numericYear, numericMonth) });
  };

  const currentLabel = mode === "date"
    ? formatDateLabel(selectedDate ?? getTodayDateKey())
    : formatMonthYearLabel(monthKey);

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: tokens.colors.text.primary }]}>{mode === "date" ? "Jump To Date" : "Jump To Month"}</Text>
          <Text style={[styles.subtitle, { color: tokens.colors.text.secondary }]}>
            Current: {currentLabel}
          </Text>
        </View>

        <View style={styles.row}>
          {mode === "date" ? (
            <View style={styles.field}>
              <Text style={[styles.label, { color: tokens.colors.text.secondary }]}>Day</Text>
              <TextInput
                value={day}
                onChangeText={setDay}
                keyboardType="number-pad"
                placeholder="15"
                placeholderTextColor={tokens.colors.text.secondary}
                selectionColor={tokens.colors.accent}
                style={[
                  styles.input,
                  {
                    color: tokens.colors.text.primary,
                    backgroundColor: tokens.colors.background.tertiary,
                    borderColor: tokens.colors.border,
                  },
                ]}
              />
            </View>
          ) : null}
          <View style={styles.field}>
            <Text style={[styles.label, { color: tokens.colors.text.secondary }]}>Month</Text>
            <TextInput
              value={month}
              onChangeText={setMonth}
              keyboardType="number-pad"
              placeholder="4"
              placeholderTextColor={tokens.colors.text.secondary}
              selectionColor={tokens.colors.accent}
              style={[
                styles.input,
                {
                  color: tokens.colors.text.primary,
                  backgroundColor: tokens.colors.background.tertiary,
                  borderColor: tokens.colors.border,
                },
              ]}
            />
          </View>
          <View style={styles.field}>
            <Text style={[styles.label, { color: tokens.colors.text.secondary }]}>Year</Text>
            <TextInput
              value={year}
              onChangeText={setYear}
              keyboardType="number-pad"
              placeholder="2026"
              placeholderTextColor={tokens.colors.text.secondary}
              selectionColor={tokens.colors.accent}
              style={[
                styles.input,
                {
                  color: tokens.colors.text.primary,
                  backgroundColor: tokens.colors.background.tertiary,
                  borderColor: tokens.colors.border,
                },
              ]}
            />
          </View>
        </View>

        <View style={styles.actions}>
          <PunchButton label="Today" variant="secondary" icon="clock" onPress={onToday} />
          <PunchButton label="Go" icon="arrow-right" onPress={handleConfirm} />
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 16,
  },
  header: {
    gap: 4,
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
  },
  subtitle: {
    fontSize: 14,
  },
  row: {
    flexDirection: "row",
    gap: 12,
  },
  field: {
    flex: 1,
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
  },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    fontSize: 16,
  },
  actions: {
    flexDirection: "row",
    gap: 8,
  },
});
