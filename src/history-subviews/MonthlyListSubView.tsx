import { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { ListRow } from "@/components/ListRow";
import { NumberStepper } from "@/components/NumberStepper";
import { Section } from "@/components/Section";
import { SessionCard } from "@/components/SessionCard";
import { useAppContext } from "@/context/AppContext";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useThemeTokens } from "@/theme";
import { LeaveType } from "@/types";
import { formatCompactDuration, formatDateLabel, formatHoursMinutes, formatSignedDuration, getMonthKey } from "@/utils/formatters";
import { formatLeaveAmount, getCasualLeaveUsage, getLeaveTypeColor, getLeaveTypeLabel, getSickLeaveUsage } from "@/utils/leaveUtils";

const EMPTY_VALUE = "--";

export function MonthlyListSubView({
  onEditSession,
  onDeleteSession,
}: {
  onEditSession: (sessionId: number) => void;
  onDeleteSession: (sessionId: number) => void;
}) {
  const { state, actions, saveAppSettings, pushToast } = useAppContext();
  const tokens = useThemeTokens();
  const reducedMotion = useReducedMotion();
  const monthAnim = useRef(new Animated.Value(1)).current;
  const [leaveSheetVisible, setLeaveSheetVisible] = useState(false);
  const [casualDraft, setCasualDraft] = useState(state.settings.annualCasualLeaveCount);
  const [sickDraft, setSickDraft] = useState(state.settings.annualSickLeaveCount);
  const [casualText, setCasualText] = useState(String(state.settings.annualCasualLeaveCount));
  const [sickText, setSickText] = useState(String(state.settings.annualSickLeaveCount));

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
  const totalWorkedValue = isFutureMonth ? EMPTY_VALUE : formatHoursMinutes(totals.workedSec);
  const daysPresentValue = isFutureMonth ? EMPTY_VALUE : `${totals.presentDays} ${totals.presentDays === 1 ? "day" : "days"}`;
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
    if (reducedMotion) {
      monthAnim.setValue(1);
      return;
    }
    monthAnim.setValue(0);
    Animated.timing(monthAnim, {
      toValue: 1,
      duration: tokens.motion.state,
      easing: tokens.motion.easeOutCubic,
      useNativeDriver: true,
    }).start();
  }, [monthAnim, reducedMotion, state.monthKey, tokens.motion.easeOutCubic, tokens.motion.state]);

  useEffect(() => {
    setCasualDraft(state.settings.annualCasualLeaveCount);
    setSickDraft(state.settings.annualSickLeaveCount);
    setCasualText(String(state.settings.annualCasualLeaveCount));
    setSickText(String(state.settings.annualSickLeaveCount));
  }, [state.settings.annualCasualLeaveCount, state.settings.annualSickLeaveCount]);

  const handleSaveLeaveSettings = async () => {
    const nextCasual = Number(casualText);
    const nextSick = Number(sickText);
    if (!Number.isFinite(nextCasual) || nextCasual < 0 || !Number.isFinite(nextSick) || nextSick < 0) {
      pushToast("warning", "Leave counts must be 0 or more.");
      return;
    }
    await saveAppSettings({
      annualCasualLeaveCount: Math.floor(nextCasual),
      annualSickLeaveCount: Math.floor(nextSick),
    });
    setLeaveSheetVisible(false);
  };

  return (
    <Animated.View style={{ opacity: monthAnim, gap: tokens.spacing.lg }}>
      {daysNeedingPrimary.length > 0 ? (
        <Text style={[tokens.typography.secondary, { color: tokens.colors.danger }]}>
          {daysNeedingPrimary.length} {daysNeedingPrimary.length === 1 ? "day needs" : "days need"} a primary session before totals are final.
        </Text>
      ) : null}

      {hasLeaveConflict ? (
        <Text style={[tokens.typography.secondary, { color: tokens.colors.accentAmber }]}>
          Annual leave allowance is lower than the leave already used.
        </Text>
      ) : null}

      {/* Monthly summary card */}
      <View
        style={[
          styles.summaryCard,
          {
            backgroundColor: tokens.colors.surface,
            borderColor: tokens.colors.line,
            borderRadius: tokens.radius.card,
          },
        ]}
      >
        <View style={styles.summaryRow}>
          <View style={[styles.summaryCell, { borderRightColor: tokens.colors.line, padding: tokens.spacing.lg }]}>
            <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>Total worked</Text>
            <Text style={[tokens.typography.heading, tokens.tabularNums, { color: tokens.colors.ink }]}>
              {totalWorkedValue}
            </Text>
          </View>
          <View style={[styles.summaryCell, { padding: tokens.spacing.lg }]}>
            <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>Days present</Text>
            <Text style={[tokens.typography.heading, tokens.tabularNums, { color: tokens.colors.ink }]}>
              {daysPresentValue}
            </Text>
          </View>
        </View>

        <View style={[styles.summaryRow, { borderTopWidth: 1, borderTopColor: tokens.colors.line }]}>
          <View style={[styles.summaryCell, { borderRightColor: tokens.colors.line, padding: tokens.spacing.lg }]}>
            <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>Net balance</Text>
            <Text
              style={[
                tokens.typography.heading,
                tokens.tabularNums,
                {
                  color: isFutureMonth
                    ? tokens.colors.ink
                    : netSec >= 0
                      ? tokens.colors.brand
                      : tokens.colors.accentAmber,
                },
              ]}
            >
              {monthNetValue}
            </Text>
          </View>
          <View style={[styles.summaryCell, { padding: tokens.spacing.lg }]}>
            <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>Loss of pay</Text>
            <Text style={[tokens.typography.heading, tokens.tabularNums, { color: tokens.colors.ink }]}>
              {isFutureMonth ? EMPTY_VALUE : `${lossOfPayCount} ${lossOfPayCount === 1 ? "day" : "days"}`}
            </Text>
          </View>
        </View>
      </View>

      {/* Leave balance */}
      <Section title="Leave balance" card>
        <ListRow
          title={
            isPastMonth
              ? `${formatLeaveAmount(monthCasualTaken)} casual · ${formatLeaveAmount(monthSickTaken)} sick taken`
              : `${formatLeaveAmount(casualRemaining)} casual · ${formatLeaveAmount(sickRemaining)} sick remaining`
          }
          subtitle="Tap to adjust annual leave allowance"
          chevron
          showDivider={false}
          onPress={() => setLeaveSheetVisible(true)}
        />
      </Section>

      {/* Daily sessions */}
      <Section title="Daily breakdown">
        {visibleDays.length === 0 ? (
          <View
            style={[
              styles.summaryCard,
              {
                backgroundColor: tokens.colors.surface,
                borderColor: tokens.colors.line,
                borderRadius: tokens.radius.card,
              },
            ]}
          >
            <EmptyState
              compact
              icon="calendar-blank-outline"
              heading="No logs this month"
              body="Sessions and leave days recorded in this month appear here."
            />
          </View>
        ) : (
          <View style={{ gap: tokens.spacing.md }}>
            {visibleDays.map((day) => {
              const isActiveDay = day.sessions.some((session) => !session.punch_out);
              const dayStatus = day.isPaidLeave
                ? getLeaveTypeLabel(day.paidLeaveType ?? "paid")
                : isActiveDay
                  ? "Active"
                  : day.overtimeSec > 0
                    ? formatSignedDuration(day.overtimeSec)
                    : day.shortfallSec > 0
                      ? formatSignedDuration(-day.shortfallSec)
                      : "On target";
              const dayStatusColor = isActiveDay
                ? tokens.colors.brand
                : day.isPaidLeave
                  ? getLeaveTypeColor(day.paidLeaveType ?? "paid", tokens.darkMode)
                  : day.overtimeSec > 0
                    ? tokens.colors.brand
                    : day.shortfallSec > 0
                      ? tokens.colors.accentAmber
                      : tokens.colors.inkMuted;

              return (
                <View
                  key={day.date}
                  style={[
                    styles.summaryCard,
                    {
                      backgroundColor: tokens.colors.surface,
                      borderColor: tokens.colors.line,
                      borderRadius: tokens.radius.card,
                    },
                  ]}
                >
                  <View style={[styles.dayHeader, { padding: tokens.spacing.lg }]}>
                    <View style={styles.dayHeaderLeft}>
                      <Text style={[tokens.typography.heading, { color: tokens.colors.ink }]}>
                        {formatDateLabel(day.date)}
                      </Text>
                      <Text style={[tokens.typography.secondary, tokens.tabularNums, { color: tokens.colors.inkMuted }]}>
                        {formatCompactDuration(day.totalWorkingHoursSec)} worked · {formatCompactDuration(day.monthRunningTotalSec)} running
                      </Text>
                    </View>
                    <Text style={[tokens.typography.secondaryStrong, tokens.tabularNums, { color: dayStatusColor }]}>
                      {dayStatus}
                    </Text>
                  </View>

                  {day.sessions.length > 0 && !day.primarySession ? (
                    <Text
                      style={[
                        tokens.typography.secondary,
                        { color: tokens.colors.danger, paddingHorizontal: tokens.spacing.lg, paddingBottom: tokens.spacing.sm },
                      ]}
                    >
                      No primary session selected for this date.
                    </Text>
                  ) : null}

                  {day.sessions.length > 0 ? (
                    <View style={[styles.divider, { backgroundColor: tokens.colors.line }]} />
                  ) : null}

                  {day.sessions.map((session, index) => (
                    <SessionCard
                      key={session.id}
                      session={session}
                      showDivider={index < day.sessions.length - 1}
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
            })}
          </View>
        )}
      </Section>

      <BottomSheet visible={leaveSheetVisible} onClose={() => setLeaveSheetVisible(false)}>
        <Text style={[tokens.typography.heading, { color: tokens.colors.ink }]}>Leave allowance</Text>
        <Text style={[tokens.typography.secondary, tokens.tabularNums, { color: hasLeaveConflict ? tokens.colors.accentAmber : tokens.colors.inkMuted }]}>
          Remaining: {formatLeaveAmount(casualRemaining)} casual · {formatLeaveAmount(sickRemaining)} sick
        </Text>

        <View
          style={[
            styles.summaryCard,
            {
              backgroundColor: tokens.colors.surface,
              borderColor: tokens.colors.line,
              borderRadius: tokens.radius.card,
            },
          ]}
        >
          <ListRow
            title="Casual leave (yr)"
            showDivider
            dividerInset={tokens.spacing.lg}
            trailing={
              <NumberStepper
                label="Casual leave"
                valueText={casualText}
                numericValue={casualDraft}
                min={0}
                max={365}
                onChangeText={(text) => {
                  setCasualText(text);
                  setCasualDraft(Math.max(0, Number(text) || 0));
                }}
                onStep={(next) => {
                  setCasualDraft(next);
                  setCasualText(String(next));
                }}
              />
            }
          />
          <ListRow
            title="Sick leave (yr)"
            showDivider={false}
            trailing={
              <NumberStepper
                label="Sick leave"
                valueText={sickText}
                numericValue={sickDraft}
                min={0}
                max={365}
                onChangeText={(text) => {
                  setSickText(text);
                  setSickDraft(Math.max(0, Number(text) || 0));
                }}
                onStep={(next) => {
                  setSickDraft(next);
                  setSickText(String(next));
                }}
              />
            }
          />
        </View>

        <View style={[styles.sheetFooter, { gap: tokens.spacing.sm }]}>
          <Button label="Cancel" variant="secondary" flex onPress={() => setLeaveSheetVisible(false)} />
          <Button label="Save changes" variant="primary" flex onPress={() => void handleSaveLeaveSettings()} />
        </View>
      </BottomSheet>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  summaryCard: {
    borderWidth: 1,
    overflow: "hidden",
  },
  summaryRow: {
    flexDirection: "row",
  },
  summaryCell: {
    flex: 1,
    gap: 4,
    borderRightWidth: 1,
    borderRightColor: "transparent",
  },
  dayHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  dayHeaderLeft: {
    flex: 1,
    gap: 2,
  },
  divider: {
    height: 1,
  },
  sheetFooter: {
    flexDirection: "row",
  },
});
