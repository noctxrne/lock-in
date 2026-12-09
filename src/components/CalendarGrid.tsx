import { memo, useMemo } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { DaySummary } from "@/types";
import { useAppContext } from "@/context/AppContext";
import { useThemeTokens } from "@/theme";
import { getLeaveTypeColor, getLeaveTypeShortLabel, getLeaveTypeTint, isHalfDayLeaveType } from "@/utils/leaveUtils";

const HALF_DAY_OUTLINE_COLOR = "#39FF14";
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
  const isHalfDay = Boolean(summary?.isPaidLeave && isHalfDayLeaveType(summary.paidLeaveType));
  const isUnloggedHalfDay = Boolean(isHalfDay && !hasAnySession);
  const isLoggedHalfDay = Boolean(isHalfDay && hasAnySession);
  const isOnTarget = hasAnySession
    && !summary?.primarySession
    ? false
    : hasAnySession
      && !hasActiveSession
      && !summary?.isPaidLeave
      && !summary?.isWorkFromHome
      && !summary?.shortfallSec
      && !summary?.overtimeSec;
  const cornerMarker = hasAnySession && !summary?.primarySession
    ? sessionNonPrimaryIcon
    : summary?.note
      ? noteMarkerIcon
      : null;
  const statusLabel = hasAnySession && !summary?.primarySession
    ? "No primary"
    : hasActiveSession
      ? null
      : isUnloggedHalfDay
        ? "HD!"
        : summary?.isPaidLeave
          ? getLeaveTypeShortLabel(summary.paidLeaveType ?? "paid")
          : summary?.isWorkFromHome
            ? "WFH"
            : summary?.shortfallSec
              ? "-SF"
              : summary?.overtimeSec
                ? "+OT"
                : isOnTarget
                  ? "TM"
                  : null;
  const statusColor = hasAnySession && !summary?.primarySession
    ? tokens.colors.danger
    : hasActiveSession
      ? "#06B6D4"
      : summary?.isPaidLeave
        ? getLeaveTypeColor(summary.paidLeaveType ?? "paid")
        : summary?.isWorkFromHome
          ? tokens.colors.mutedTeal
          : summary?.shortfallSec
            ? tokens.colors.warning
            : summary?.overtimeSec
              ? tokens.colors.accent
              : isOnTarget
                ? tokens.colors.success
                : undefined;
  const tintedBackground = summary?.isPaidLeave
    ? getLeaveTypeTint(summary.paidLeaveType ?? "paid", darkMode)
    : hasActiveSession
      ? darkMode
        ? "rgba(6, 182, 212, 0.20)"
        : "rgba(6, 182, 212, 0.12)"
      : summary?.isWorkFromHome
        ? darkMode
          ? "rgba(91, 186, 179, 0.20)"
          : "rgba(79, 168, 161, 0.14)"
        : summary?.shortfallSec
          ? darkMode
            ? "rgba(245, 158, 11, 0.22)"
            : "rgba(230, 126, 34, 0.14)"
          : summary?.overtimeSec
            ? darkMode
              ? "rgba(91, 159, 232, 0.22)"
              : "rgba(74, 144, 217, 0.14)"
            : isOnTarget
              ? darkMode
                ? "rgba(34, 197, 94, 0.18)"
                : "rgba(34, 197, 94, 0.10)"
              : "transparent";

  return (
    <View style={styles.gridCell}>
      <Pressable
        style={[
          styles.dayShell,
          {
            backgroundColor: selected
              ? darkMode
                ? "rgba(91, 159, 232, 0.14)"
                : "rgba(74, 144, 217, 0.10)"
              : tintedBackground,
            borderColor: selected
              ? "#111111"
              : hasActiveSession
                ? "rgba(255,255,255,0.55)"
                : isUnloggedHalfDay
                  ? tokens.colors.warning
                  : isLoggedHalfDay
                    ? HALF_DAY_OUTLINE_COLOR
                    : "transparent",
            borderWidth: selected ? 2 : 1.5,
            borderStyle: selected
              ? "solid"
              : hasActiveSession || isUnloggedHalfDay
                ? "dashed"
                : isLoggedHalfDay
                  ? "dotted"
                  : "solid",
          },
        ]}
        onPress={() => onSelect(date)}
      >
        <Text style={[styles.dayNumber, { color: tokens.colors.text.primary }]}>{day}</Text>

        {cornerMarker ? (
          <Image
            source={cornerMarker}
            style={styles.sessionMark}
            resizeMode="contain"
          />
        ) : null}

        {statusLabel ? (
          <Text style={[styles.statusChip, { color: statusColor }]}>{statusLabel}</Text>
        ) : null}

        {statusLabel ? (
          <View
            style={[
              styles.barIndicator,
              { backgroundColor: isUnloggedHalfDay ? tokens.colors.warning : statusColor ?? tokens.colors.border },
            ]}
          />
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
  const month = useMemo(() => buildMonthDays(monthKey), [monthKey]);
  const summaryByDate = useMemo(
    () => new Map(summaries.map((item) => [item.date, item])),
    [summaries],
  );

  return (
    <View style={[styles.wrapper, { backgroundColor: tokens.colors.background.secondary, borderColor: tokens.colors.border }]}>
      <View style={[styles.weekRow, { borderBottomColor: tokens.colors.border }]}>
        {["M", "T", "W", "T", "F", "S", "S"].map((day, index) => (
          <View key={`${day}-${index}`} style={styles.weekCell}>
            <Text style={[styles.weekLabel, { color: tokens.colors.text.secondary }]}>{day}</Text>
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
              darkMode={state.settings.darkMode}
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
    gap: 10,
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingTop: 12,
    paddingBottom: 10,
  },
  weekRow: {
    flexDirection: "row",
    paddingBottom: 10,
    marginBottom: 2,
    borderBottomWidth: 1,
  },
  weekCell: {
    width: "14.2857%",
    alignItems: "center",
    justifyContent: "center",
  },
  weekLabel: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.7,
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
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    paddingBottom: 8,
  },
  dayNumber: {
    fontWeight: "600",
    fontSize: 16,
  },
  sessionMark: {
    position: "absolute",
    top: -5,
    right: -5,
    width: 12,
    height: 12,
  },
  statusChip: {
    marginTop: 4,
    fontSize: 6.5,
    fontWeight: "700",
    letterSpacing: 0.05,
    lineHeight: 8,
    textAlign: "center",
  },
  barIndicator: {
    position: "absolute",
    bottom: 0,
    left: "16%",
    right: "16%",
    height: 3,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
  },
});
