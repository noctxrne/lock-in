import { useEffect, useRef, useState } from "react";
import { Feather } from "@expo/vector-icons";
import { Animated, Easing, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { CenteredModal } from "@/components/CenteredModal";
import { PunchButton } from "@/components/PunchButton";
import { SessionCard } from "@/components/SessionCard";
import { useAppContext } from "@/context/AppContext";
import { useThemeTokens } from "@/theme";
import { LeaveType } from "@/types";
import { formatCompactDuration, formatDateLabel, formatSignedDuration, getMonthKey } from "@/utils/formatters";
import { formatLeaveAmount, getLeaveTypeColor, getLeaveTypeLabel, getCasualLeaveUsage, getSickLeaveUsage } from "@/utils/leaveUtils";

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
  const darkMode = state.settings.darkMode;
  const monthAnim = useRef(new Animated.Value(1)).current;
  const [leaveModalVisible, setLeaveModalVisible] = useState(false);
  const [casualDraft, setCasualDraft] = useState(String(state.settings.annualCasualLeaveCount));
  const [sickDraft, setSickDraft] = useState(String(state.settings.annualSickLeaveCount));
  const visibleDays = state.daySummaries.filter((item) => item.sessions.length > 0 || item.isPaidLeave);
  const daysNeedingPrimary = visibleDays.filter((item) => item.sessions.length > 0 && !item.primarySession);
  const totals = state.daySummaries.reduce(
    (accumulator, item) => ({
      workedSec: accumulator.workedSec + item.totalWorkingHoursSec,
      presentDays: accumulator.presentDays + (item.sessions.length > 0 ? 1 : 0),
      creditSec: accumulator.creditSec + item.overtimeSec,
      shortageSec: accumulator.shortageSec + item.shortfallSec,
    }),
    { workedSec: 0, presentDays: 0, creditSec: 0, shortageSec: 0 },
  );
  const selectedMonthSummary = (state.reportSummary?.months ?? []).find((item) => item.monthKey === state.monthKey);
  const reportMonths = state.reportSummary?.months ?? [];
  const netSec = selectedMonthSummary?.netBalanceSec ?? totals.creditSec - totals.shortageSec;
  const currentMonthKey = getMonthKey();
  const isFutureMonth = state.monthKey > currentMonthKey;
  const isPastMonth = state.monthKey < currentMonthKey;
  const totalWorkedValue = isFutureMonth ? EMPTY_VALUE : formatCompactDuration(totals.workedSec);
  const daysPresentValue = isFutureMonth ? EMPTY_VALUE : `${totals.presentDays} day${totals.presentDays === 1 ? "" : "s"}`;
  const monthNetValue = isFutureMonth ? EMPTY_VALUE : formatSignedDuration(netSec);
  const monthCasualTaken = state.daySummaries.reduce(
    (sum, item) => sum + (item.isPaidLeave ? getCasualLeaveUsage(item.paidLeaveType as LeaveType) : 0),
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
  const lossOfPayCount =
    selectedMonthSummary?.lopDays ??
    state.daySummaries.filter((item) => item.isPaidLeave && item.paidLeaveType === "lop").length;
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

  const cardBg = darkMode ? tokens.colors.surfaceLow : tokens.colors.surfaceLowest;

  return (
    <View style={styles.container}>
      <Animated.View
        style={[
          styles.animatedWrap,
          {
            backgroundColor: tokens.colors.surface,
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
        {daysNeedingPrimary.length > 0 ? (
          <View
            style={[
              styles.warningCard,
              {
                backgroundColor: tokens.colors.errorContainer,
                borderColor: tokens.colors.danger,
                borderRadius: tokens.radius.card,
              },
            ]}
          >
            <Text style={[tokens.typography.badge, { color: tokens.colors.onErrorContainer, fontSize: 13 }]}>
              Primary session needed
            </Text>
            <Text style={[tokens.typography.bodySm, { color: tokens.colors.onErrorContainer }]}>
              {daysNeedingPrimary.length} day{daysNeedingPrimary.length === 1 ? "" : "s"} need a primary session before totals are final.
            </Text>
          </View>
        ) : null}

        {hasLeaveConflict ? (
          <View
            style={[
              styles.warningCard,
              {
                backgroundColor: tokens.colors.warningContainer,
                borderColor: tokens.colors.warning,
                borderRadius: tokens.radius.card,
              },
            ]}
          >
            <Text style={[tokens.typography.badge, { color: tokens.colors.onWarningContainer, fontSize: 13 }]}>
              Leave count conflict
            </Text>
            <Text style={[tokens.typography.bodySm, { color: tokens.colors.onWarningContainer }]}>
              Annual leave allowance is lower than the leave already used.
            </Text>
          </View>
        ) : null}

        <View
          style={[
            styles.summaryTable,
            {
              backgroundColor: cardBg,
              borderColor: tokens.colors.outlineVariant,
              borderRadius: tokens.radius.card,
            },
          ]}
        >
          <View style={styles.summaryRow}>
            <View style={[styles.summaryCell, { borderRightColor: tokens.colors.outlineVariant }]}>
              <Text style={[tokens.typography.badge, { color: tokens.colors.outline }]}>Total worked</Text>
              <Text style={[tokens.typography.monoMd, { color: tokens.colors.onSurface }]}>{totalWorkedValue}</Text>
            </View>
            <View style={styles.summaryCell}>
              <Text style={[tokens.typography.badge, { color: tokens.colors.outline }]}>Days present</Text>
              <Text style={[tokens.typography.monoMd, { color: tokens.colors.onSurface }]}>{daysPresentValue}</Text>
            </View>
          </View>
          <View style={[styles.summaryRow, { borderTopWidth: 1, borderTopColor: tokens.colors.outlineVariant }]}>
            <View style={[styles.summaryCell, { borderRightColor: tokens.colors.outlineVariant }]}>
              <Text style={[tokens.typography.badge, { color: tokens.colors.outline }]}>Net balance</Text>
              <Text
                style={[
                  tokens.typography.monoMd,
                  {
                    color: isFutureMonth
                      ? tokens.colors.onSurface
                      : netSec >= 0
                        ? tokens.colors.success
                        : tokens.colors.warning,
                  },
                ]}
              >
                {monthNetValue}
              </Text>
            </View>
            <View style={styles.summaryCell}>
              <Text style={[tokens.typography.badge, { color: tokens.colors.outline }]}>Loss of pay</Text>
              <Text style={[tokens.typography.monoMd, { color: tokens.colors.onSurface }]}>
                {isFutureMonth ? EMPTY_VALUE : `${lossOfPayCount} day${lossOfPayCount === 1 ? "" : "s"}`}
              </Text>
            </View>
          </View>
        </View>

        <Pressable
          onPress={() => setLeaveModalVisible(true)}
          style={[
            styles.leaveCard,
            {
              backgroundColor: cardBg,
              borderColor: tokens.colors.outlineVariant,
              borderRadius: tokens.radius.card,
            },
          ]}
        >
          <View style={styles.leaveCardBody}>
            <Text style={[tokens.typography.label, { color: tokens.colors.onSurface }]}>Leave Balance</Text>
            {isPastMonth ? (
              <Text style={[tokens.typography.bodySm, { color: tokens.colors.onSurfaceVariant }]}>
                {formatLeaveAmount(monthCasualTaken)} Casual taken · {formatLeaveAmount(monthSickTaken)} Sick taken
              </Text>
            ) : (
              <Text style={[tokens.typography.bodySm, { color: tokens.colors.onSurfaceVariant }]}>
                {formatLeaveAmount(casualRemaining)} Casual · {formatLeaveAmount(sickRemaining)} Sick remaining
              </Text>
            )}
          </View>
          <Feather name="chevron-right" size={18} color={tokens.colors.outline} />
        </Pressable>

        <Text style={[tokens.typography.sectionHeading, { color: tokens.colors.onSurface, marginTop: 4 }]}>
          Daily Sessions
        </Text>

        {visibleDays.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              {
                backgroundColor: cardBg,
                borderColor: tokens.colors.outlineVariant,
                borderRadius: tokens.radius.card,
              },
            ]}
          >
            <Text style={[tokens.typography.bodySm, { color: tokens.colors.onSurfaceVariant }]}>
              No sessions logged for this month.
            </Text>
          </View>
        ) : (
          visibleDays.map((day) => {
            const isActiveDay = day.sessions.some((session) => !session.punch_out);
            const dayStatus = day.isPaidLeave
              ? getLeaveTypeLabel(day.paidLeaveType ?? "paid")
              : isActiveDay
                ? "Active"
                : day.overtimeSec > 0
                  ? `Credit ${formatSignedDuration(day.overtimeSec)}`
                  : day.shortfallSec > 0
                    ? `Shortage ${formatSignedDuration(-day.shortfallSec)}`
                    : "Target Met";
            const dayStatusColor = isActiveDay
              ? tokens.colors.accent
              : day.isPaidLeave
                ? getLeaveTypeColor(day.paidLeaveType ?? "paid")
                : day.overtimeSec > 0
                  ? tokens.colors.success
                  : day.shortfallSec > 0
                    ? tokens.colors.warning
                    : tokens.colors.onSurfaceVariant;

            return (
              <View key={day.date} style={styles.dayGroup}>
                <View style={styles.dayHeader}>
                  <View>
                    <Text style={[tokens.typography.label, { color: tokens.colors.onSurface }]}>
                      {formatDateLabel(day.date)}
                    </Text>
                    <Text style={[tokens.typography.bodySm, { color: tokens.colors.onSurfaceVariant }]}>
                      {formatCompactDuration(day.totalWorkingHoursSec)} worked · {formatCompactDuration(day.monthRunningTotalSec)} running
                    </Text>
                  </View>
                  <Text style={[tokens.typography.badge, { color: dayStatusColor }]}>{dayStatus}</Text>
                </View>

                {day.sessions.length > 0 && !day.primarySession ? (
                  <Text style={[tokens.typography.badge, { color: tokens.colors.danger }]}>
                    No Primary — select the main session for this day.
                  </Text>
                ) : null}

                {day.sessions.map((session) => (
                  <SessionCard
                    key={session.id}
                    session={session}
                    onEdit={() => onEditSession(session.id)}
                    onDelete={() => onDeleteSession(session.id)}
                    onSetPrimary={
                      session.is_primary
                        ? undefined
                        : () => void actions.handleSetPrimarySession(day.date, session.id)
                    }
                  />
                ))}
              </View>
            );
          })
        )}
      </Animated.View>

      <CenteredModal visible={leaveModalVisible} onClose={() => setLeaveModalVisible(false)}>
        <Text style={[tokens.typography.sectionHeading, { color: tokens.colors.onSurface }]}>Leave Allowance</Text>
        <View
          style={[
            styles.modalSummaryCard,
            {
              backgroundColor: hasLeaveConflict
                ? tokens.colors.warningContainer
                : darkMode
                  ? tokens.colors.surfaceContainer
                  : tokens.colors.surfaceLow,
              borderColor: hasLeaveConflict ? tokens.colors.warning : tokens.colors.outlineVariant,
              borderRadius: tokens.radius.sm,
            },
          ]}
        >
          <Text
            style={[
              tokens.typography.monoSm,
              { color: hasLeaveConflict ? tokens.colors.onWarningContainer : tokens.colors.onSurface },
            ]}
          >
            Casual left {formatLeaveAmount(casualRemaining)}
          </Text>
          <Text
            style={[
              tokens.typography.monoSm,
              { color: hasLeaveConflict ? tokens.colors.onWarningContainer : tokens.colors.onSurface },
            ]}
          >
            Sick left {formatLeaveAmount(sickRemaining)}
          </Text>
          {hasLeaveConflict ? (
            <Text style={[tokens.typography.bodySm, { color: tokens.colors.onWarningContainer }]}>
              Increase annual counts to cover leave already used.
            </Text>
          ) : null}
        </View>
        <View style={styles.modalFieldGroup}>
          <Text style={[tokens.typography.badge, { color: tokens.colors.outline }]}>Annual Casual Leaves</Text>
          <TextInput
            value={casualDraft}
            onChangeText={setCasualDraft}
            keyboardType="number-pad"
            selectionColor={tokens.colors.primary}
            style={[
              styles.modalInput,
              {
                backgroundColor: darkMode ? tokens.colors.surfaceContainer : tokens.colors.surfaceLow,
                borderColor: tokens.colors.outlineVariant,
                borderRadius: tokens.radius.input,
                color: tokens.colors.onSurface,
              },
            ]}
          />
        </View>
        <View style={styles.modalFieldGroup}>
          <Text style={[tokens.typography.badge, { color: tokens.colors.outline }]}>Annual Sick Leaves</Text>
          <TextInput
            value={sickDraft}
            onChangeText={setSickDraft}
            keyboardType="number-pad"
            selectionColor={tokens.colors.primary}
            style={[
              styles.modalInput,
              {
                backgroundColor: darkMode ? tokens.colors.surfaceContainer : tokens.colors.surfaceLow,
                borderColor: tokens.colors.outlineVariant,
                borderRadius: tokens.radius.input,
                color: tokens.colors.onSurface,
              },
            ]}
          />
        </View>
        <View style={styles.modalFooter}>
          <PunchButton label="Cancel" variant="secondary" onPress={() => setLeaveModalVisible(false)} />
          <PunchButton label="Save Changes" onPress={() => void handleSaveLeaveSettings()} />
        </View>
      </CenteredModal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  animatedWrap: {
    gap: 12,
  },
  warningCard: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 3,
  },
  summaryTable: {
    borderWidth: 1,
    overflow: "hidden",
  },
  summaryRow: {
    flexDirection: "row",
  },
  summaryCell: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 4,
    borderRightWidth: 1,
    borderRightColor: "transparent",
  },
  leaveCard: {
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  leaveCardBody: {
    flex: 1,
    gap: 2,
  },
  emptyCard: {
    borderWidth: 1,
    padding: 16,
  },
  dayGroup: {
    gap: 8,
    paddingTop: 4,
  },
  dayHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8,
    paddingHorizontal: 2,
  },
  modalFieldGroup: {
    gap: 6,
  },
  modalSummaryCard: {
    borderWidth: 1,
    padding: 12,
    gap: 4,
  },
  modalInput: {
    minHeight: 42,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  modalFooter: {
    flexDirection: "row",
    gap: 8,
  },
});
