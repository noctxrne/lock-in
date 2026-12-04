import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { CenteredModal } from "@/components/CenteredModal";
import { PunchButton } from "@/components/PunchButton";
import { SessionCard } from "@/components/SessionCard";
import { useAppContext } from "@/context/AppContext";
import { useThemeTokens } from "@/theme";
import { LeaveType } from "@/types";
import { formatCompactDuration, formatSignedDuration, getMonthKey } from "@/utils/formatters";
import { formatLeaveAmount, getLeaveTypeColor, getLeaveTypeLabel, getCasualLeaveUsage, getSickLeaveUsage, isHalfDayLeaveType } from "@/utils/leaveUtils";

const EMPTY_VALUE = "--";

export function MonthlyListSubView({
  onEditSession,
  onDeleteSession,
}: {
  onEditSession: (sessionId: number) => void;
  onDeleteSession: (sessionId: number) => void;
}) {
  const { state, actions, saveAppSettings, pushToast } = useAppContext();
  const tokens = useThemeTokens(state.settings.darkMode);
  const monthAnim = useRef(new Animated.Value(1)).current;
  const [excludeWorkFromHome, setExcludeWorkFromHome] = useState(false);
  const [leaveModalVisible, setLeaveModalVisible] = useState(false);
  const [casualDraft, setCasualDraft] = useState(String(state.settings.annualCasualLeaveCount));
  const [sickDraft, setSickDraft] = useState(String(state.settings.annualSickLeaveCount));
  const visibleDays = state.daySummaries.filter(
    (item) => item.sessions.length > 0 || (item.isPaidLeave && !isHalfDayLeaveType(item.paidLeaveType)) || item.isWorkFromHome,
  );
  const daysNeedingPrimary = visibleDays.filter((item) => item.sessions.length > 0 && !item.primarySession);
  const totals = state.daySummaries.reduce(
    (accumulator, item) => {
      const excludeThisDay = excludeWorkFromHome && item.isWorkFromHome;
      return {
        workedSec: accumulator.workedSec + (excludeThisDay ? 0 : item.totalWorkingHoursSec),
        presentDays: accumulator.presentDays + (excludeThisDay ? 0 : item.sessions.length > 0 || item.isWorkFromHome ? 1 : 0),
        creditSec: accumulator.creditSec + item.overtimeSec,
        shortageSec: accumulator.shortageSec + item.shortfallSec,
      };
    },
    { workedSec: 0, presentDays: 0, creditSec: 0, shortageSec: 0 },
  );
  const selectedMonthSummary = (state.reportSummary?.months ?? []).find((item) => item.monthKey === state.monthKey);
  const reportMonths = state.reportSummary?.months ?? [];
  const netSec = selectedMonthSummary?.netBalanceSec ?? totals.creditSec - totals.shortageSec;
  const currentMonthKey = getMonthKey();
  const isFutureMonth = state.monthKey > currentMonthKey;
  const isPastMonth = state.monthKey < currentMonthKey;
  const summarySubtitle = excludeWorkFromHome
    ? "In-office totals only"
    : isFutureMonth
      ? "Future month preview"
      : "Month totals";
  const totalWorkedValue = isFutureMonth ? EMPTY_VALUE : formatCompactDuration(totals.workedSec);
  const daysPresentValue = isFutureMonth ? EMPTY_VALUE : String(totals.presentDays);
  const monthNetValue = isFutureMonth ? EMPTY_VALUE : formatSignedDuration(netSec);
  const monthCasualTaken = state.daySummaries.reduce(
    (sum, item) => sum + (
      item.isPaidLeave && (!isHalfDayLeaveType(item.paidLeaveType) || Boolean(item.primarySession))
        ? getCasualLeaveUsage(item.paidLeaveType as LeaveType)
        : 0
    ),
    0,
  );
  const monthSickTaken = state.daySummaries.reduce(
    (sum, item) => sum + (item.isPaidLeave ? getSickLeaveUsage(item.paidLeaveType as LeaveType) : 0),
    0,
  );
  const selectedMonthIndex = Math.max(0, Number(state.monthKey.slice(5, 7)) - 1);
  const yearToSelectedCasualUsed = reportMonths
    .filter((item) => Number(item.monthKey.slice(5, 7)) - 1 <= selectedMonthIndex)
    .reduce((sum, item) => sum + item.casualLeaveUsed, 0);
  const yearToSelectedSickUsed = reportMonths
    .filter((item) => Number(item.monthKey.slice(5, 7)) - 1 <= selectedMonthIndex)
    .reduce((sum, item) => sum + item.sickLeaveUsed, 0);
  const effectiveCasualUsed = state.settings.casualLeaveCarryOver ? yearToSelectedCasualUsed : monthCasualTaken;
  const effectiveSickUsed = state.settings.sickLeaveCarryOver ? yearToSelectedSickUsed : monthSickTaken;
  const casualRemainingRaw = state.settings.annualCasualLeaveCount - effectiveCasualUsed;
  const sickRemainingRaw = state.settings.annualSickLeaveCount - effectiveSickUsed;
  const casualRemaining = Math.max(0, casualRemainingRaw);
  const sickRemaining = Math.max(0, sickRemainingRaw);
  const lossOfPayCount = selectedMonthSummary?.lopDays ?? state.daySummaries.filter((item) => item.isPaidLeave && item.paidLeaveType === "lop").length;
  const hasLeaveConflict = casualRemainingRaw < 0 || sickRemainingRaw < 0;

  useEffect(() => {
    monthAnim.setValue(0);
    Animated.timing(monthAnim, {
      toValue: 1,
      duration: 190,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [monthAnim, state.monthKey]);

  useEffect(() => {
    setCasualDraft(String(state.settings.annualCasualLeaveCount));
    setSickDraft(String(state.settings.annualSickLeaveCount));
  }, [state.settings.annualCasualLeaveCount, state.settings.annualSickLeaveCount]);

  const handleSaveLeaveSettings = async () => {
    const nextCasual = Number(casualDraft);
    const nextSick = Number(sickDraft);
    if (!Number.isFinite(nextCasual) || nextCasual < 0 || !Number.isFinite(nextSick) || nextSick < 0) {
      pushToast("warning", "Leave counts must be 0 or more.");
      return;
    }
    await saveAppSettings({
      annualCasualLeaveCount: Math.floor(nextCasual),
      annualSickLeaveCount: Math.floor(nextSick),
    });
    setLeaveModalVisible(false);
  };

  return (
    <View style={styles.container}>
      <Animated.View
        style={[
          styles.animatedWrap,
          {
            backgroundColor: tokens.colors.background.primary,
            opacity: monthAnim,
            transform: [
              {
                translateX: monthAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [12, 0],
                }),
              },
            ],
          },
        ]}
      >
        <View style={styles.headerBlock}>
          <Text style={[styles.headerTitle, { color: tokens.colors.text.primary }]}>Report Summary</Text>
          <Text style={[styles.headerSubtitle, { color: tokens.colors.text.secondary }]}>{summarySubtitle}</Text>
        </View>
        <View style={[styles.filterRow, { backgroundColor: tokens.colors.background.secondary, borderColor: tokens.colors.border }]}>
          <View style={styles.filterTextWrap}>
            <Text style={[styles.filterTitle, { color: tokens.colors.text.primary }]}>Hide WFH</Text>
            <Text style={[styles.filterSubtitle, { color: tokens.colors.text.secondary }]}>Show in-office days and hours only</Text>
          </View>
          <Switch value={excludeWorkFromHome} onValueChange={setExcludeWorkFromHome} />
        </View>
        {daysNeedingPrimary.length > 0 ? (
          <View style={[styles.warningCard, { backgroundColor: tokens.colors.background.secondary, borderColor: tokens.colors.danger }]}>
            <Text style={[styles.warningTitle, { color: tokens.colors.danger }]}>Primary session needed</Text>
            <Text style={[styles.warningText, { color: tokens.colors.text.secondary }]}>
              {daysNeedingPrimary.length} day{daysNeedingPrimary.length === 1 ? "" : "s"} in this month need a primary session. Until that is set, totals can look incomplete.
            </Text>
          </View>
        ) : null}
        {hasLeaveConflict ? (
          <View style={[styles.warningCard, { backgroundColor: tokens.colors.background.secondary, borderColor: tokens.colors.warning }]}>
            <Text style={[styles.warningTitle, { color: tokens.colors.warning }]}>Leave count conflict</Text>
            <Text style={[styles.warningText, { color: tokens.colors.text.secondary }]}>
              Annual leave settings are below the leave already used. Update the leave counts to resolve this.
            </Text>
          </View>
        ) : null}
        <View style={styles.statsGrid}>
          <View style={[styles.statCard, { backgroundColor: tokens.colors.background.secondary, borderColor: tokens.colors.border }]}>
            <Text style={[styles.statValue, { color: tokens.colors.text.primary }]}>{totalWorkedValue}</Text>
            <Text style={[styles.statLabel, { color: tokens.colors.text.secondary }]}>Total worked</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: tokens.colors.background.secondary, borderColor: tokens.colors.border }]}>
            <Text style={[styles.statValue, { color: tokens.colors.text.primary }]}>{daysPresentValue}</Text>
            <Text style={[styles.statLabel, { color: tokens.colors.text.secondary }]}>Days present</Text>
          </View>
          <View
            style={[
              styles.statCard,
              styles.highlightCard,
              {
                backgroundColor: tokens.colors.background.secondary,
                borderColor: netSec >= 0 ? tokens.colors.success : tokens.colors.warning,
              },
            ]}
          >
            <Text style={[styles.statValue, { color: isFutureMonth ? tokens.colors.text.primary : netSec >= 0 ? tokens.colors.success : tokens.colors.warning }]}>
              {monthNetValue}
            </Text>
            <Text style={[styles.statLabel, { color: tokens.colors.text.secondary }]}>Month net balance</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: tokens.colors.background.secondary, borderColor: tokens.colors.border }]}>
            <Text style={[styles.statValue, { color: tokens.colors.text.primary }]}>{isFutureMonth ? EMPTY_VALUE : String(lossOfPayCount)}</Text>
            <Text style={[styles.statLabel, { color: tokens.colors.text.secondary }]}>Loss of pay</Text>
          </View>
          <Pressable
            onPress={() => setLeaveModalVisible(true)}
            style={[styles.statCard, styles.wideStatCard, { backgroundColor: tokens.colors.background.secondary, borderColor: tokens.colors.accent }]}
          >
            {isPastMonth ? (
              <>
                <Text style={[styles.leaveLine, { color: tokens.colors.text.primary }]}>
                  Casual taken {formatLeaveAmount(monthCasualTaken)}
                </Text>
                <Text style={[styles.leaveLine, { color: tokens.colors.text.primary }]}>
                  Sick taken {formatLeaveAmount(monthSickTaken)}
                </Text>
              </>
            ) : (
              <View style={styles.leaveSummaryRow}>
                <View style={styles.leaveSummaryBlock}>
                  <Text style={[styles.leaveLine, { color: tokens.colors.text.primary }]}>
                    Casual left {formatLeaveAmount(casualRemaining)}
                  </Text>
                  <Text style={[styles.leaveTakenLine, { color: tokens.colors.text.secondary }]}>
                    Taken this month {formatLeaveAmount(monthCasualTaken)}
                  </Text>
                </View>
                <View style={styles.leaveSummaryBlock}>
                  <Text style={[styles.leaveLine, { color: tokens.colors.text.primary }]}>
                    Sick left {formatLeaveAmount(sickRemaining)}
                  </Text>
                  <Text style={[styles.leaveTakenLine, { color: tokens.colors.text.secondary }]}>
                    Taken this month {formatLeaveAmount(monthSickTaken)}
                  </Text>
                </View>
              </View>
            )}
            <Text style={[styles.statLabel, { color: tokens.colors.text.secondary }]}>Leave indicator</Text>
          </Pressable>
        </View>

        <View style={styles.sectionGap} />
        <View style={styles.headerBlock}>
          <Text style={[styles.headerTitle, { color: tokens.colors.text.primary }]}>Daily Sessions</Text>
          <Text style={[styles.headerSubtitle, { color: tokens.colors.text.secondary }]}>Punch, break, and balance details</Text>
        </View>
        {visibleDays.length === 0 ? (
          <Text style={{ color: tokens.colors.text.secondary }}>No sessions found for this month.</Text>
        ) : (
          visibleDays.map((day) => {
            const isActiveDay = day.sessions.some((session) => !session.punch_out);
            const dayStatus = day.isPaidLeave
              ? getLeaveTypeLabel(day.paidLeaveType ?? "paid")
              : isActiveDay
                ? "Active"
                : day.isWorkFromHome
                  ? "WFH credit"
                  : day.overtimeSec > 0
                    ? `Credit ${formatSignedDuration(day.overtimeSec)}`
                    : day.shortfallSec > 0
                      ? `Shortage ${formatSignedDuration(-day.shortfallSec)}`
                      : "Target Met";
            const dayStatusColor = isActiveDay
              ? "#06B6D4"
            : day.isPaidLeave
                ? getLeaveTypeColor(day.paidLeaveType ?? "paid")
                : day.isWorkFromHome
                  ? tokens.colors.mutedTeal
              : day.overtimeSec > 0
                ? tokens.colors.success
                : day.shortfallSec > 0
                  ? tokens.colors.warning
                  : tokens.colors.text.secondary;

            return (
              <View key={day.date} style={[styles.dayBlock, { backgroundColor: tokens.colors.background.secondary, borderColor: tokens.colors.border }]}>
                <View style={styles.dayHeader}>
                  <Text style={[styles.dayTitle, { color: tokens.colors.text.primary }]}>{day.date}</Text>
                  <Text style={{ color: dayStatusColor }}>{dayStatus}</Text>
                </View>
                <Text style={{ color: tokens.colors.text.secondary }}>
                  Total worked {formatCompactDuration(day.totalWorkingHoursSec)} | Month running total {formatCompactDuration(day.monthRunningTotalSec)}
                </Text>
                {day.sessions.length > 0 && !day.primarySession ? (
                  <Text style={{ color: tokens.colors.danger, fontWeight: "600" }}>
                    No Primary. Choose the main session for this day.
                  </Text>
                ) : null}
                {day.sessions.map((session) => (
                  <SessionCard
                    key={session.id}
                    session={session}
                    onEdit={() => onEditSession(session.id)}
                    onDelete={() => onDeleteSession(session.id)}
                    onSetPrimary={session.is_primary ? undefined : () => void actions.handleSetPrimarySession(day.date, session.id)}
                  />
                ))}
              </View>
            );
          })
        )}
      </Animated.View>
      <CenteredModal visible={leaveModalVisible} onClose={() => setLeaveModalVisible(false)}>
        <Text style={[styles.modalTitle, { color: tokens.colors.text.primary }]}>Leave Indicator</Text>
        <View style={[styles.modalSummaryCard, { backgroundColor: tokens.colors.background.secondary, borderColor: hasLeaveConflict ? tokens.colors.warning : tokens.colors.border }]}>
          <Text style={[styles.modalSummaryLine, { color: tokens.colors.text.primary }]}>
            Casual left {formatLeaveAmount(casualRemaining)}
          </Text>
          <Text style={[styles.modalSummaryLine, { color: tokens.colors.text.primary }]}>
            Sick left {formatLeaveAmount(sickRemaining)}
          </Text>
          {hasLeaveConflict ? (
            <Text style={[styles.modalSummaryNote, { color: tokens.colors.warning }]}>
              Increase the annual leave counts to match the leave already used.
            </Text>
          ) : null}
        </View>
        <View style={styles.modalFieldGroup}>
          <Text style={[styles.modalLabel, { color: tokens.colors.text.secondary }]}>Annual Casual Leaves</Text>
          <TextInput
            value={casualDraft}
            onChangeText={setCasualDraft}
            keyboardType="number-pad"
            selectionColor={tokens.colors.accent}
            style={[styles.modalInput, { backgroundColor: tokens.colors.background.tertiary, borderColor: tokens.colors.border, color: tokens.colors.text.primary }]}
          />
        </View>
        <View style={styles.modalFieldGroup}>
          <Text style={[styles.modalLabel, { color: tokens.colors.text.secondary }]}>Annual Sick Leaves</Text>
          <TextInput
            value={sickDraft}
            onChangeText={setSickDraft}
            keyboardType="number-pad"
            selectionColor={tokens.colors.accent}
            style={[styles.modalInput, { backgroundColor: tokens.colors.background.tertiary, borderColor: tokens.colors.border, color: tokens.colors.text.primary }]}
          />
        </View>
        <View style={styles.modalFooter}>
          <PunchButton label="Close" variant="secondary" onPress={() => setLeaveModalVisible(false)} />
          <PunchButton label="Save" onPress={() => void handleSaveLeaveSettings()} />
        </View>
      </CenteredModal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 14,
  },
  headerBlock: {
    gap: 3,
    paddingBottom: 2,
  },
  warningCard: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 3,
  },
  warningTitle: {
    fontSize: 13,
    fontWeight: "700",
  },
  warningText: {
    fontSize: 12,
    lineHeight: 16,
  },
  animatedWrap: {
    gap: 14,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
  },
  headerSubtitle: {
    fontSize: 12,
  },
  filterRow: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  filterTextWrap: {
    flex: 1,
    gap: 2,
  },
  filterTitle: {
    fontSize: 12.5,
    fontWeight: "700",
  },
  filterSubtitle: {
    fontSize: 11.5,
    lineHeight: 15,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    justifyContent: "space-between",
  },
  sectionGap: {
    height: 6,
  },
  statCard: {
    width: "48.5%",
    borderRadius: 16,
    borderWidth: 1,
    padding: 11,
    gap: 3,
  },
  wideStatCard: {
    width: "100%",
  },
  highlightCard: {
    borderWidth: 1.5,
  },
  statValue: {
    fontSize: 18,
    fontWeight: "700",
  },
  statLabel: {
    fontSize: 11.5,
    fontWeight: "500",
  },
  leaveLine: {
    fontSize: 14.5,
    fontWeight: "700",
  },
  leaveTakenLine: {
    fontSize: 11.5,
    lineHeight: 15,
  },
  leaveSummaryRow: {
    flexDirection: "row",
    gap: 12,
  },
  leaveSummaryBlock: {
    flex: 1,
    gap: 2,
  },
  dayBlock: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  dayHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  dayTitle: {
    fontWeight: "700",
    fontSize: 15,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
  },
  modalFieldGroup: {
    gap: 6,
  },
  modalSummaryCard: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 3,
  },
  modalSummaryLine: {
    fontSize: 13,
    fontWeight: "700",
  },
  modalSummaryNote: {
    fontSize: 11.5,
    lineHeight: 15,
    marginTop: 2,
  },
  modalLabel: {
    fontSize: 13,
    fontWeight: "600",
  },
  modalInput: {
    minHeight: 42,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  modalFooter: {
    flexDirection: "row",
    gap: 8,
  },
});
