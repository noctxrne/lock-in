import { memo, useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useThemeTokens } from "@/theme";
import { getTodayDateKey } from "@/utils/formatters";
import { getCurrencyMeta } from "../constants";
import { CurrencyCode, MealDaySummary } from "../types";

type CalendarCell = {
  key: string;
  day: number;
  date: string;
  inMonth: boolean;
};

const WEEK_HEADERS = ["M", "T", "W", "T", "F", "S", "S"] as const;

function formatCompactMoney(amount: number, symbol: string): string {
  if (amount >= 1000) {
    const k = amount / 1000;
    return `${symbol}${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  return `${symbol}${Math.round(amount)}`;
}

function buildMonthGrid(monthKey: string): CalendarCell[] {
  const [year, month] = monthKey.split("-").map(Number);
  const firstDay = new Date(year, month - 1, 1);
  const daysInMonth = new Date(year, month, 0).getDate();
  const prevMonthDays = new Date(year, month - 1, 0).getDate();
  const sundayIdx = firstDay.getDay();
  const leading = sundayIdx === 0 ? 6 : sundayIdx - 1;
  const totalCells = Math.ceil((leading + daysInMonth) / 7) * 7;
  const trailing = Math.max(0, totalCells - leading - daysInMonth);

  const cells: CalendarCell[] = [];
  for (let i = leading - 1; i >= 0; i -= 1) {
    cells.push({ key: `prev-${prevMonthDays - i}`, day: prevMonthDays - i, date: "", inMonth: false });
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = `${monthKey}-${String(day).padStart(2, "0")}`;
    cells.push({ key: date, day, date, inMonth: true });
  }
  for (let day = 1; day <= trailing; day += 1) {
    cells.push({ key: `next-${day}`, day, date: "", inMonth: false });
  }
  return cells;
}

const MealCalendarDayCell = memo(function MealCalendarDayCell({
  cell,
  isToday,
  selected,
  summary,
  currencySymbol,
  onSelect,
}: {
  cell: CalendarCell;
  isToday: boolean;
  selected: boolean;
  summary: MealDaySummary | undefined;
  currencySymbol: string;
  onSelect: (date: string) => void;
}) {
  const tokens = useThemeTokens();

  if (!cell.inMonth) {
    return (
      <View style={styles.gridCell}>
        <View style={styles.cellInner}>
          <View
            style={[
              styles.dayCircle,
              { width: tokens.sizes.calendarDayCircle, height: tokens.sizes.calendarDayCircle },
            ]}
          >
            <Text
              style={[
                tokens.typography.secondaryMedium,
                tokens.tabularNums,
                styles.outOfMonthText,
                { color: tokens.colors.inkMuted },
              ]}
            >
              {cell.day}
            </Text>
          </View>
          <View style={styles.dotsRow} />
          <View style={styles.amountSlot} />
        </View>
      </View>
    );
  }

  const hasMeals = (summary?.totalCount ?? 0) > 0;
  const hasUnpaid = (summary?.unpaidAmount ?? 0) > 0;
  const hasSettled = (summary?.settledAmount ?? 0) > 0;
  const hasNote = Boolean(summary?.note);

  const dots: Array<{ key: string; color: string }> = [];
  if (hasSettled) {
    dots.push({ key: "settled", color: tokens.colors.brand });
  }
  if (hasUnpaid) {
    dots.push({ key: "unpaid", color: tokens.colors.accentAmber });
  }
  if (hasNote) {
    dots.push({ key: "note", color: tokens.colors.accentBlue });
  }

  const amountLabel =
    hasMeals && summary ? formatCompactMoney(summary.totalAmount, currencySymbol) : null;

  const accessibilityParts = [cell.date];
  if (isToday) accessibilityParts.push("Today");
  if (hasMeals && summary) accessibilityParts.push(`${summary.totalCount} meals, ${currencySymbol}${summary.totalAmount}`);
  if (hasUnpaid) accessibilityParts.push("Unpaid");
  if (hasNote) accessibilityParts.push("Has note");

  return (
    <View style={styles.gridCell}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityParts.join(", ")}
        accessibilityState={{ selected }}
        onPress={() => onSelect(cell.date)}
        style={({ pressed }) => [
          styles.cellInner,
          {
            borderRadius: tokens.radius.control,
            backgroundColor: pressed ? tokens.colors.surfaceAlt : "transparent",
          },
        ]}
      >
        <View
          style={[
            styles.dayCircle,
            {
              width: tokens.sizes.calendarDayCircle,
              height: tokens.sizes.calendarDayCircle,
              borderRadius: tokens.radius.pill,
              backgroundColor: selected
                ? tokens.colors.brand
                : isToday
                  ? tokens.colors.brandTint
                  : "transparent",
              borderWidth: isToday && !selected ? 1.5 : 0,
              borderColor: isToday && !selected ? tokens.colors.brand : "transparent",
            },
          ]}
        >
          <Text
            style={[
              selected || isToday ? tokens.typography.secondaryStrong : tokens.typography.secondaryMedium,
              tokens.tabularNums,
              {
                color: selected
                  ? tokens.colors.onBrand
                  : isToday
                    ? tokens.colors.brand
                    : tokens.colors.ink,
              },
            ]}
          >
            {cell.day}
          </Text>
        </View>

        <View style={styles.dotsRow}>
          {dots.slice(0, 3).map((dot) => (
            <View
              key={dot.key}
              style={{
                width: tokens.sizes.calendarDot,
                height: tokens.sizes.calendarDot,
                borderRadius: tokens.radius.pill,
                backgroundColor: dot.color,
              }}
            />
          ))}
        </View>

        <View style={styles.amountSlot}>
          {amountLabel ? (
            <Text
              numberOfLines={1}
              style={[
                tokens.typography.micro,
                tokens.tabularNums,
                {
                  color: hasUnpaid
                    ? tokens.colors.accentAmber
                    : selected
                      ? tokens.colors.ink
                      : tokens.colors.inkMuted,
                },
              ]}
            >
              {amountLabel}
            </Text>
          ) : null}
        </View>
      </Pressable>
    </View>
  );
});

export function MealCalendarGrid({
  monthKey,
  summaries,
  selectedDate,
  currencyCode,
  onSelect,
}: {
  monthKey: string;
  summaries: MealDaySummary[];
  selectedDate: string | null;
  currencyCode: CurrencyCode;
  onSelect: (date: string) => void;
}) {
  const tokens = useThemeTokens();
  const todayKey = getTodayDateKey();
  const symbol = getCurrencyMeta(currencyCode).symbol;
  const cells = useMemo(() => buildMonthGrid(monthKey), [monthKey]);
  const summaryByDate = useMemo(
    () => new Map(summaries.map((item) => [item.date, item])),
    [summaries],
  );

  return (
    <View
      style={[
        styles.wrapper,
        {
          backgroundColor: tokens.colors.surface,
          borderColor: tokens.colors.line,
          borderRadius: tokens.radius.card,
          paddingHorizontal: tokens.spacing.sm,
          paddingVertical: tokens.spacing.md,
          gap: tokens.spacing.xs,
        },
      ]}
    >
      <View style={styles.weekRow}>
        {WEEK_HEADERS.map((day, index) => (
          <View key={`${day}-${index}`} style={styles.weekCell}>
            <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>{day}</Text>
          </View>
        ))}
      </View>

      <View style={styles.grid}>
        {cells.map((cell) => (
          <MealCalendarDayCell
            key={cell.key}
            cell={cell}
            isToday={cell.inMonth && cell.date === todayKey}
            selected={cell.inMonth && selectedDate === cell.date}
            summary={cell.inMonth ? summaryByDate.get(cell.date) : undefined}
            currencySymbol={symbol}
            onSelect={onSelect}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderWidth: 1,
  },
  weekRow: {
    flexDirection: "row",
    height: 24,
    alignItems: "center",
    marginBottom: 2,
  },
  weekCell: {
    width: "14.2857%",
    alignItems: "center",
    justifyContent: "center",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  gridCell: {
    width: "14.2857%",
    paddingVertical: 1,
  },
  cellInner: {
    alignItems: "center",
    justifyContent: "flex-start",
    paddingVertical: 4,
    minHeight: 56,
  },
  dayCircle: {
    alignItems: "center",
    justifyContent: "center",
  },
  outOfMonthText: {
    opacity: 0.35,
  },
  dotsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 6,
    gap: 3,
    marginTop: 3,
  },
  amountSlot: {
    height: 14,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 1,
  },
});
