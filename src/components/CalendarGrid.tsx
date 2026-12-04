import { memo, useMemo } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { DaySummary } from "@/types";
import { useAppContext } from "@/context/AppContext";
import { useThemeTokens } from "@/theme";
import { getLeaveTypeColor, getLeaveTypeShortLabel, getLeaveTypeTint } from "@/utils/leaveUtils";

const sessionNonPrimaryIcon = require("../../assets/calendar-icons/session-nonprimary.png");
const noteMarkerIcon = require("../../assets/calendar-icons/bookmark.png");

type DayCellProps = {
  day: number | null;
  date: string;
  selected: boolean;
  summary: DaySummary | undefined;
  darkMode: boolean;
  tokens: ReturnType<typeof useThemeTokens>;
  onSelect: (date: string) => void;
};

const CalendarDayCell = memo(function CalendarDayCell({
  day,
  date,
  selected,
  summary,
  darkMode,
  tokens,
  onSelect,
}: DayCellProps) {
  if (!day) {
    return (
      <View style={styles.gridCell}>
        <View style={styles.dayShell} />
      </View>
    );
  }

  const hasAnySession = (summary?.sessions.length ?? 0) > 0;
  const hasActiveSession = summary?.sessions.some((item) => !item.punch_out) ?? false;
  const isNoPrimary = hasAnySession && !summary?.primarySession;
  const isOnTarget = isNoPrimary
    ? false
    : hasAnySession
      && !hasActiveSession
      && !summary?.isPaidLeave
      && !summary?.shortfallSec
      && !summary?.overtimeSec;

  const cornerMarker = isNoPrimary
    ? sessionNonPrimaryIcon
    : summary?.note
      ? noteMarkerIcon
      : null;

  const statusLabel = isNoPrimary
    ? "!"
    : hasActiveSession
      ? "Live"
      : summary?.isPaidLeave
        ? getLeaveTypeShortLabel(summary.paidLeaveType ?? "paid")
        : summary?.shortfallSec
          ? "-SF"
          : summary?.overtimeSec
            ? "+OT"
            : isOnTarget
              ? "TM"
              : null;

  const statusColor = isNoPrimary
    ? tokens.colors.onErrorContainer
    : hasActiveSession
      ? tokens.colors.onAccentContainer
      : summary?.isPaidLeave
        ? getLeaveTypeColor(summary.paidLeaveType ?? "paid")
        : summary?.shortfallSec
          ? tokens.colors.onWarningContainer
          : summary?.overtimeSec
            ? tokens.colors.onSuccessContainer
            : isOnTarget
              ? tokens.colors.onSuccessContainer
              : tokens.colors.onSurface;

  const cellBackground = isNoPrimary
    ? tokens.colors.errorContainer
    : hasActiveSession
      ? tokens.colors.accentContainer
      : summary?.isPaidLeave
        ? getLeaveTypeTint(summary.paidLeaveType ?? "paid", darkMode)
        : summary?.shortfallSec
          ? tokens.colors.warningContainer
          : summary?.overtimeSec || isOnTarget
            ? tokens.colors.successContainer
            : darkMode
              ? tokens.colors.surfaceContainer
              : tokens.colors.surfaceLow;

  const dayTextColor = isNoPrimary
    ? tokens.colors.onErrorContainer
    : hasActiveSession
      ? tokens.colors.onAccentContainer
      : summary?.shortfallSec
        ? tokens.colors.onWarningContainer
        : summary?.overtimeSec || isOnTarget
          ? tokens.colors.onSuccessContainer
          : tokens.colors.onSurface;

  return (
    <View style={styles.gridCell}>
      <Pressable
        style={[
          styles.dayShell,
          {
            backgroundColor: cellBackground,
            borderRadius: tokens.radius.sm,
            borderColor: selected
              ? tokens.colors.primary
              : hasActiveSession
                ? tokens.colors.accent
                : "transparent",
            borderWidth: selected ? 2 : hasActiveSession ? 1.5 : 1,
            borderStyle: hasActiveSession && !selected ? "dashed" : "solid",
          },
        ]}
        onPress={() => onSelect(date)}
      >
        {cornerMarker ? (
          <Image
            source={cornerMarker}
            style={styles.sessionMark}
            resizeMode="contain"
          />
        ) : hasActiveSession ? (
          <View style={[styles.liveDot, { backgroundColor: tokens.colors.primary }]} />
        ) : null}

        <Text style={[tokens.typography.monoSm, { color: dayTextColor }]}>
          {String(day).padStart(2, "0")}
        </Text>

        {statusLabel ? (
          <Text style={[styles.statusChip, { color: statusColor }]} numberOfLines={1}>
            {statusLabel}
          </Text>
        ) : null}
      </Pressable>
    </View>
  );
});

function buildMonthDays(monthKey: string) {
  const [year, month] = monthKey.split("-").map(Number);
  const first = new Date(year, month - 1, 1);
  const daysInMonth = new Date(year, month, 0).getDate();
  const sundayBasedWeekday = first.getDay();
  const leading = sundayBasedWeekday === 0 ? 6 : sundayBasedWeekday - 1;
  const trailing = Math.max(0, 42 - leading - daysInMonth);

  return {
    cells: [
      ...Array.from({ length: leading }, () => null),
      ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
      ...Array.from({ length: trailing }, () => null),
    ],
  };
}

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
  const { state } = useAppContext();
  const tokens = useThemeTokens(state.settings.darkMode);
  const darkMode = state.settings.darkMode;
  const month = buildMonthDays(monthKey);
  const summaryByDate = useMemo(
    () => new Map(summaries.map((item) => [item.date, item])),
    [summaries],
  );

  return (
    <View
      style={[
        styles.wrapper,
        {
          backgroundColor: darkMode ? tokens.colors.surfaceLow : tokens.colors.surfaceLowest,
          borderColor: tokens.colors.outlineVariant,
          borderRadius: tokens.radius.card,
        },
      ]}
    >
      <View style={styles.weekRow}>
        {["M", "T", "W", "T", "F", "S", "S"].map((day, index) => (
          <View key={`${day}-${index}`} style={styles.weekCell}>
            <Text style={[tokens.typography.badge, { color: tokens.colors.outline }]}>{day}</Text>
          </View>
        ))}
      </View>

      <View style={styles.grid}>
        {month.cells.map((day, index) => {
          const date = day ? `${monthKey}-${String(day).padStart(2, "0")}` : `empty-${index}`;
          return (
            <CalendarDayCell
              key={date}
              day={day}
              date={date}
              selected={selectedDate === date}
              summary={summaryByDate.get(date)}
              darkMode={darkMode}
              tokens={tokens}
              onSelect={onSelect}
            />
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 8,
    borderWidth: 1,
    padding: 12,
  },
  weekRow: {
    flexDirection: "row",
    paddingBottom: 4,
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
    aspectRatio: 1,
    padding: 2.5,
  },
  dayShell: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    gap: 1,
  },
  sessionMark: {
    position: "absolute",
    top: 3,
    right: 3,
    width: 10,
    height: 10,
  },
  liveDot: {
    position: "absolute",
    top: 4,
    right: 4,
    width: 6,
    height: 6,
    borderRadius: 999,
  },
  statusChip: {
    fontSize: 9.5,
    fontWeight: "700",
    lineHeight: 11,
    textAlign: "center",
  },
});
