import { memo, useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useThemeTokens } from "@/theme";
import { DaySummary } from "@/types";
import { getTodayDateKey } from "@/utils/formatters";

type CalendarCell = {
  key: string;
  day: number;
  date: string;
  inMonth: boolean;
};

const WEEK_HEADERS = ["M", "T", "W", "T", "F", "S", "S"] as const;

function formatShortHours(totalSeconds: number): string {
  const hours = totalSeconds / 3600;
  if (hours >= 10) {
    return `${Math.round(hours)}h`;
  }
  const rounded = Math.round(hours * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}h` : `${rounded.toFixed(1)}h`;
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
    const day = prevMonthDays - i;
    cells.push({ key: `prev-${day}`, day, date: "", inMonth: false });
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

const CalendarDayCell = memo(function CalendarDayCell({
  cell,
  isToday,
  selected,
  summary,
  onSelect,
}: {
  cell: CalendarCell;
  isToday: boolean;
  selected: boolean;
  summary: DaySummary | undefined;
  onSelect: (date: string) => void;
}) {
  const tokens = useThemeTokens();

  if (!cell.inMonth) {
    return (
      <View style={styles.gridCell}>
        <View style={styles.cellInner}>
          <View style={[styles.dayCircle, { width: tokens.sizes.calendarDayCircle, height: tokens.sizes.calendarDayCircle }]}>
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
        </View>
      </View>
    );
  }

  const hasWorked = (summary?.sessions.length ?? 0) > 0;
  const isNoPrimary = hasWorked && !summary?.primarySession;
  const isLeave = Boolean(
    summary?.isPaidLeave &&
    summary.paidLeaveType &&
    summary.paidLeaveType !== "paid",
  );
  const isHolidayOrPaid = Boolean(summary?.isPaidLeave && summary.paidLeaveType === "paid");
  const hasNote = Boolean(summary?.note);

  const dots: Array<{ key: string; color: string }> = [];
  if (hasWorked) {
    dots.push({
      key: "worked",
      color: isNoPrimary ? tokens.colors.danger : tokens.colors.brand,
    });
  }
  if (isLeave) {
    dots.push({
      key: "leave",
      color: tokens.colors.accentAmber,
    });
  }
  if (isHolidayOrPaid) {
    dots.push({
      key: "holiday",
      color: tokens.colors.accentBlue,
    });
  }
  if (hasNote) {
    dots.push({
      key: "note",
      color: tokens.colors.accentBlue,
    });
  }

  const showPlusOverflow = dots.length > 3;
  const visibleDots = showPlusOverflow ? dots.slice(0, 2) : dots;
  const workedHoursLabel =
    summary && summary.totalWorkingHoursSec > 0
      ? formatShortHours(summary.totalWorkingHoursSec)
      : null;

  const accessibilityParts = [`${cell.date}`];
  if (isToday) accessibilityParts.push("Today");
  if (workedHoursLabel) accessibilityParts.push(`${workedHoursLabel} worked`);
  if (summary?.isPaidLeave) accessibilityParts.push("Leave marked");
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
            minHeight: tokens.sizes.touchMin,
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
              backgroundColor: selected ? tokens.colors.brand : "transparent",
              borderWidth: isToday && !selected ? 1.5 : 0,
              borderColor: isToday && !selected ? tokens.colors.brand : "transparent",
            },
          ]}
        >
          <Text
            style={[
              tokens.typography.secondaryMedium,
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

        <View style={[styles.dotsRow, { gap: tokens.spacing.xs, marginTop: 2 }]}>
          {visibleDots.map((dot) => (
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
          {showPlusOverflow ? (
            <Text style={[tokens.typography.micro, { color: tokens.colors.inkMuted }]}>+</Text>
          ) : null}
        </View>

        {workedHoursLabel ? (
          <Text
            numberOfLines={1}
            style={[tokens.typography.micro, tokens.tabularNums, { color: tokens.colors.inkMuted }]}
          >
            {workedHoursLabel}
          </Text>
        ) : null}
      </Pressable>
    </View>
  );
});

export function CalendarGrid({
  monthKey,
  summaries,
  selectedDate,
  onSelect,
}: {
  monthKey: string;
  summaries: DaySummary[];
  selectedDate: string | null;
  onSelect: (date: string) => void;
}) {
  const tokens = useThemeTokens();
  const todayKey = getTodayDateKey();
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
          <CalendarDayCell
            key={cell.key}
            cell={cell}
            isToday={cell.inMonth && cell.date === todayKey}
            selected={cell.inMonth && selectedDate === cell.date}
            summary={cell.inMonth ? summaryByDate.get(cell.date) : undefined}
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
    paddingVertical: 2,
  },
  cellInner: {
    alignItems: "center",
    justifyContent: "flex-start",
    paddingVertical: 2,
  },
  dayCircle: {
    alignItems: "center",
    justifyContent: "center",
  },
  outOfMonthText: {
    opacity: 0.6,
  },
  dotsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 6,
  },
});
