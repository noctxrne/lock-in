import { useEffect, useMemo, useState } from "react";
import { Alert, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { ListRow } from "@/components/ListRow";
import { ProgressBar } from "@/components/ProgressBar";
import { Screen } from "@/components/Screen";
import { Section } from "@/components/Section";
import { Tag } from "@/components/Tag";
import { useAppContext } from "@/context/AppContext";
import { getSessionsByMonth } from "@/db/sessions";
import { useAppActive } from "@/hooks/useAppActive";
import { useSessionStats } from "@/hooks/useSessionStats";
import { CreateSessionModal } from "@/modals/CreateSessionModal";
import { SessionEditModal } from "@/modals/SessionEditModal";
import { useThemeTokens } from "@/theme";
import { SessionWithBreaks } from "@/types";
import {
  formatClockParts,
  formatCompactDuration,
  formatDurationParts,
  formatFullDate,
  formatHoursMinutes,
  formatTime24,
  getLocalDateParts,
  getMonthKey,
  getTodayDateKey,
  parseLocalDateTime,
  toDateTimeOnDate,
} from "@/utils/formatters";
import { getLeaveTypeLabel, getLeaveTypeTone } from "@/utils/leaveUtils";
import { calculateBreakDurationSec } from "@/utils/timeCalculations";
import { validateSession } from "@/utils/validators";

const WEEK_LETTERS = ["M", "T", "W", "T", "F", "S", "S"] as const;
const CHART_MAX_HEIGHT = 24;

function getWeekDays(referenceDate: Date) {
  const local = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
  const sundayIdx = local.getDay();
  const mondayOffset = sundayIdx === 0 ? -6 : 1 - sundayIdx;
  const monday = new Date(local);
  monday.setDate(local.getDate() + mondayOffset);

  return Array.from({ length: 7 }, (_, index) => {
    const dayDate = new Date(monday);
    dayDate.setDate(monday.getDate() + index);
    const parts = getLocalDateParts(dayDate);
    return {
      dateKey: `${parts.year}-${parts.month}-${parts.day}`,
      monthKey: getMonthKey(dayDate),
      letter: WEEK_LETTERS[index],
    };
  });
}

export function PunchScreen() {
  const { state, actions, pushToast } = useAppContext();
  const tokens = useThemeTokens();
  const isFocused = useIsFocused();
  const isAppActive = useAppActive();
  const [now, setNow] = useState(() => new Date());
  const {
    active,
    breakDurationSec,
    breakRemainingSec,
    isOnBreak,
    lateArrivalSec,
    requiredPunchOutIso,
  } = useSessionStats(now);

  const [showRequiredPunchOut, setShowRequiredPunchOut] = useState(false);
  const [showAllSessionsSheet, setShowAllSessionsSheet] = useState(false);
  const [createVisible, setCreateVisible] = useState(false);
  const [editingSession, setEditingSession] = useState<SessionWithBreaks | null>(null);
  const [extraWeekSessions, setExtraWeekSessions] = useState<SessionWithBreaks[]>([]);

  const hasActiveSession = Boolean(state.activeSession);

  useEffect(() => {
    if (!isFocused || !isAppActive) {
      return;
    }

    setNow(new Date());

    if (hasActiveSession) {
      const interval = setInterval(() => setNow(new Date()), 1000);
      return () => clearInterval(interval);
    }

    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    const scheduleNextMinute = () => {
      const msUntilNextMinute = 60_000 - (Date.now() % 60_000) + 25;
      timeoutId = setTimeout(() => {
        setNow(new Date());
        scheduleNextMinute();
      }, msUntilNextMinute);
    };
    scheduleNextMinute();

    return () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, [hasActiveSession, isAppActive, isFocused]);

  const todayKey = getTodayDateKey(now);
  const weekDays = useMemo(() => getWeekDays(now), [todayKey]);

  const extraMonthKeys = useMemo(() => {
    const unique = new Set(weekDays.map((item) => item.monthKey));
    unique.delete(state.monthKey);
    return [...unique];
  }, [state.monthKey, weekDays]);

  useEffect(() => {
    if (extraMonthKeys.length === 0) {
      setExtraWeekSessions([]);
      return;
    }
    let mounted = true;
    void Promise.all(extraMonthKeys.map((mk) => getSessionsByMonth(mk)))
      .then((results) => {
        if (mounted) {
          setExtraWeekSessions(results.flat());
        }
      })
      .catch(() => {
        // Fallback silently to state.sessions if unavailable
      });
    return () => {
      mounted = false;
    };
  }, [extraMonthKeys, state.sessions]);

  const weekSessions = useMemo(() => {
    const weekIncludesCurrentMonth = weekDays.some((item) => item.monthKey === state.monthKey);
    if (!weekIncludesCurrentMonth) {
      return extraWeekSessions;
    }
    if (extraWeekSessions.length === 0) {
      return state.sessions;
    }
    return [...state.sessions, ...extraWeekSessions];
  }, [extraWeekSessions, state.monthKey, state.sessions, weekDays]);

  const isHalfDay =
    state.activeLeaveType === "half_day" ||
    state.activeLeaveType === "half_day_morning" ||
    state.activeLeaveType === "half_day_afternoon";

  const breakAllowanceSec = isHalfDay
    ? (state.settings.breakAllowanceMinutes * 60) / 2
    : state.settings.breakAllowanceMinutes * 60;

  const targetWorkSec = Math.max(
    1,
    Math.round((isHalfDay ? state.settings.requiredWorkHours / 2 : state.settings.requiredWorkHours) * 3600),
  );

  const todaySummary = useMemo(
    () => state.daySummaries.find((item) => item.date === todayKey),
    [state.daySummaries, todayKey],
  );

  const todaySessions = useMemo(
    () =>
      state.sessions
        .filter((item) => item.date === todayKey)
        .sort((a, b) => (a.punch_in ?? "").localeCompare(b.punch_in ?? "")),
    [state.sessions, todayKey],
  );

  const elapsedActiveGrossSec = active?.punch_in
    ? Math.max(0, Math.floor((now.getTime() - parseLocalDateTime(active.punch_in).getTime()) / 1000))
    : 0;
  const liveNetWorkedSec = Math.max(0, elapsedActiveGrossSec - breakDurationSec);

  const completedTodaySec = todaySummary?.totalWorkingHoursSec ?? 0;
  const workedTodaySec = active
    ? active.is_primary === 1
      ? liveNetWorkedSec
      : completedTodaySec + liveNetWorkedSec
    : completedTodaySec;

  const isOverTarget = workedTodaySec > targetWorkSec;
  const isTargetReached = workedTodaySec >= targetWorkSec;
  const progressRatio = Math.min(1, workedTodaySec / targetWorkSec);
  const exceededBreakSec = Math.max(0, lateArrivalSec + breakDurationSec - breakAllowanceSec);

  const workStartToday = toDateTimeOnDate(todayKey, state.settings.workStartTime);
  const earlyStartAheadSec =
    active?.punch_in && parseLocalDateTime(active.punch_in) < workStartToday
      ? Math.floor((workStartToday.getTime() - parseLocalDateTime(active.punch_in).getTime()) / 1000)
      : 0;

  const deltaDisplay = useMemo(() => {
    if (isOverTarget) {
      return {
        text: `+${formatCompactDuration(workedTodaySec - targetWorkSec)} overtime`,
        color: tokens.colors.accentAmber,
        barTone: "amber" as const,
      };
    }
    if (isTargetReached) {
      return {
        text: "Target met",
        color: tokens.colors.brand,
        barTone: "brand" as const,
      };
    }
    const remainingSec = Math.max(0, targetWorkSec - workedTodaySec);
    if (active && earlyStartAheadSec >= 60) {
      return {
        text: `+${formatCompactDuration(earlyStartAheadSec)} ahead · ${formatHoursMinutes(remainingSec)} left`,
        color: tokens.colors.brand,
        barTone: "brand" as const,
      };
    }
    return {
      text: `${formatHoursMinutes(remainingSec)} remaining`,
      color: tokens.colors.inkMuted,
      barTone: "brand" as const,
    };
  }, [active, earlyStartAheadSec, isOverTarget, isTargetReached, targetWorkSec, tokens.colors.accentAmber, tokens.colors.brand, tokens.colors.inkMuted, workedTodaySec]);

  const statusTag = useMemo(() => {
    if (isOnBreak) {
      const openBreak = active?.breaks.find((item) => !item.break_out);
      const since = openBreak ? formatTime24(openBreak.break_in) : "";
      return {
        label: since ? `On break · since ${since}` : "On break",
        tone: "amber" as const,
      };
    }
    if (active) {
      return {
        label: `On shift · since ${formatTime24(active.punch_in)}`,
        tone: isOverTarget ? ("amber" as const) : ("brand" as const),
      };
    }
    if (isTargetReached && todaySessions.length > 0) {
      return {
        label: isOverTarget ? "Shift complete · overtime" : "Shift complete",
        tone: isOverTarget ? ("amber" as const) : ("brand" as const),
      };
    }
    return {
      label: "Off shift",
      tone: "neutral" as const,
    };
  }, [active, isOnBreak, isOverTarget, isTargetReached, todaySessions.length]);

  const clockParts = formatClockParts(now);
  const timerParts = formatDurationParts(liveNetWorkedSec);

  const weekBars = useMemo(() => {
    const source = weekSessions.length > 0 ? weekSessions : state.sessions;
    const byDate = new Map<string, number>();

    for (const session of source) {
      if (session.is_primary !== 1) {
        continue;
      }
      if (!session.punch_out && session.date === todayKey) {
        byDate.set(session.date, liveNetWorkedSec);
      } else {
        byDate.set(session.date, session.working_hours_sec);
      }
    }

    const maxScale = Math.max(targetWorkSec * 1.15, ...[...byDate.values()]);

    return weekDays.map((day) => {
      const sec = byDate.get(day.dateKey) ?? 0;
      const ratio = sec > 0 ? Math.min(1, sec / Math.max(1, maxScale)) : 0;
      const barHeight = sec > 0 ? Math.max(3, Math.round(ratio * CHART_MAX_HEIGHT)) : 0;
      const targetRatio = Math.min(1, targetWorkSec / Math.max(1, maxScale));
      return {
        ...day,
        sec,
        barHeight,
        targetBottom: Math.round(targetRatio * CHART_MAX_HEIGHT),
        isToday: day.dateKey === todayKey,
        isOver: sec > targetWorkSec,
      };
    });
  }, [liveNetWorkedSec, state.sessions, targetWorkSec, todayKey, weekDays, weekSessions]);

  const weekTotalSec = useMemo(
    () => weekBars.reduce((sum, item) => sum + item.sec, 0),
    [weekBars],
  );

  const confirmPunchOut = () => {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      if (window.confirm("Punch out? This will close your active session.")) {
        void actions.handlePunchOut();
      }
      return;
    }

    Alert.alert("Punch out?", "This will close your active session.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Punch out",
        style: "destructive",
        onPress: () => void actions.handlePunchOut(),
      },
    ]);
  };

  const confirmDiscardActive = () => {
    if (!active) {
      return;
    }
    if (Platform.OS === "web" && typeof window !== "undefined") {
      if (window.confirm("Discard this active session? This cannot be undone.")) {
        void actions.handleDeleteSession(active.id);
      }
      return;
    }

    Alert.alert("Discard session?", "This active session and its breaks will be deleted.", [
      { text: "Keep session", style: "cancel" },
      {
        text: "Discard session",
        style: "destructive",
        onPress: () => void actions.handleDeleteSession(active.id),
      },
    ]);
  };

  const handleConfirmDeleteSession = (sessionId: number) => {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      if (window.confirm("Delete this session and its breaks?")) {
        setEditingSession(null);
        void actions.handleDeleteSession(sessionId);
      }
      return;
    }

    Alert.alert("Delete session?", "This will remove the session and its breaks.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          setEditingSession(null);
          void actions.handleDeleteSession(sessionId);
        },
      },
    ]);
  };

  const visibleSessions = todaySessions.slice(0, 3);
  const headerSubtitle = formatFullDate(now);

  if (!state.ready) {
    return (
      <Screen title="Lock-In" subtitle={headerSubtitle}>
        <View style={{ gap: tokens.spacing.md }}>
          <View style={[styles.skeletonPill, { backgroundColor: tokens.colors.surfaceAlt, borderRadius: tokens.radius.pill }]} />
          <View
            style={[
              styles.skeletonHero,
              {
                backgroundColor: tokens.colors.surface,
                borderColor: tokens.colors.line,
                borderRadius: tokens.radius.card,
              },
            ]}
          />
          <View
            style={[
              styles.skeletonButton,
              {
                backgroundColor: tokens.colors.surfaceAlt,
                borderRadius: tokens.radius.card,
              },
            ]}
          />
        </View>
      </Screen>
    );
  }

  return (
    <Screen
      title="Lock-In"
      subtitle={headerSubtitle}
      rightAction={{
        kind: "icon",
        icon: "plus",
        accessibilityLabel: "Add manual entry",
        onPress: () => setCreateVisible(true),
      }}
      contentStyle={{ paddingTop: tokens.spacing.sm, paddingBottom: tokens.spacing.lg, gap: tokens.spacing.md }}
    >
      {/* 1. Status line */}
      <View style={[styles.statusLine, { gap: tokens.spacing.sm }]}>
        <Tag label={statusTag.label} tone={statusTag.tone} dot />
        {state.activeLeaveType ? (
          <Tag
            label={getLeaveTypeLabel(state.activeLeaveType)}
            tone={getLeaveTypeTone(state.activeLeaveType)}
          />
        ) : null}
      </View>

      {/* 2. Progress block + 3. Live timer */}
      <View
        style={[
          styles.heroCard,
          {
            backgroundColor: tokens.colors.surface,
            borderColor: tokens.colors.line,
            borderRadius: tokens.radius.card,
            padding: tokens.spacing.md,
            gap: tokens.spacing.sm,
          },
        ]}
      >
        <View style={{ gap: tokens.spacing.xs }}>
          <View style={styles.heroHeaderRow}>
            <View style={[styles.heroAmountRow, { gap: tokens.spacing.xs }]}>
              <Text style={[tokens.typography.display, { color: tokens.colors.ink }]}>
                {formatHoursMinutes(workedTodaySec)}
              </Text>
              <Text style={[tokens.typography.secondary, tokens.tabularNums, { color: tokens.colors.inkMuted }]}>
                of {formatHoursMinutes(targetWorkSec)}
              </Text>
            </View>
          </View>

          <ProgressBar
            progress={progressRatio}
            tone={deltaDisplay.barTone}
            accessibilityLabel={`Daily work progress: ${formatHoursMinutes(workedTodaySec)} of ${formatHoursMinutes(targetWorkSec)}`}
          />

          <Text style={[tokens.typography.secondary, tokens.tabularNums, { color: deltaDisplay.color }]}>
            {deltaDisplay.text}
          </Text>
        </View>

        <View style={[styles.hairline, { backgroundColor: tokens.colors.line }]} />

        <View style={{ gap: tokens.spacing.xs }}>
          <View style={[styles.clockBaselineRow, { gap: tokens.spacing.xs }]}>
            <Text style={[tokens.typography.clock, { color: tokens.colors.ink }]}>
              {active ? timerParts.hoursMinutes : clockParts.time}
            </Text>
            <Text style={[tokens.typography.secondary, tokens.tabularNums, { color: tokens.colors.inkMuted }]}>
              {active ? `:${timerParts.seconds}` : clockParts.meridiem}
            </Text>
          </View>

          {active ? (
            <View style={{ gap: tokens.spacing.xs }}>
              <View style={[styles.metaRow, { gap: tokens.spacing.sm }]}>
                <Text
                  style={[
                    tokens.typography.secondary,
                    tokens.tabularNums,
                    { color: exceededBreakSec > 0 ? tokens.colors.danger : tokens.colors.inkMuted },
                  ]}
                >
                  {exceededBreakSec > 0
                    ? breakDurationSec === 0 && lateArrivalSec > 0
                      ? `Late arrival exceeded allowance by ${formatCompactDuration(exceededBreakSec)}`
                      : `Break exceeded by ${formatCompactDuration(exceededBreakSec)}`
                    : `Break buffer ${formatCompactDuration(breakRemainingSec)} left`}
                </Text>
                {requiredPunchOutIso ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={showRequiredPunchOut ? "Hide target punch-out" : "Show target punch-out"}
                    onPress={() => setShowRequiredPunchOut((current) => !current)}
                    style={({ pressed }) => [
                      styles.estOutButton,
                      {
                        minHeight: tokens.sizes.touchMin,
                        paddingHorizontal: tokens.spacing.xs,
                        marginVertical: -tokens.spacing.sm,
                        opacity: pressed ? 0.65 : 1,
                      },
                    ]}
                  >
                    <Text style={[tokens.typography.secondaryStrong, tokens.tabularNums, { color: tokens.colors.brand }]}>
                      {showRequiredPunchOut ? `Out ${formatTime24(requiredPunchOutIso)}` : "Est. punch-out"}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          ) : null}
        </View>
      </View>

      {/* 4. Actions */}
      <View style={{ gap: tokens.spacing.sm }}>
        {!active ? (
          <>
            <Button
              label="Punch in"
              variant="primary"
              icon="fingerprint"
              fullWidth
              onPress={() => void actions.handlePunchIn()}
            />
            <Button
              label="Add entry"
              variant="secondary"
              icon="plus"
              fullWidth
              onPress={() => setCreateVisible(true)}
            />
          </>
        ) : isOnBreak ? (
          <>
            <Button
              label="End break"
              variant="primary"
              icon="play-outline"
              fullWidth
              onPress={() => void actions.handleBreakToggle()}
            />
            <Button
              label="Punch out"
              variant="secondary"
              icon="logout"
              fullWidth
              onPress={confirmPunchOut}
            />
            <Button
              label="Discard session"
              variant="dangerText"
              size="compact"
              fullWidth
              onPress={confirmDiscardActive}
            />
          </>
        ) : (
          <>
            <Button
              label="Punch out"
              variant="primary"
              icon="logout"
              fullWidth
              onPress={confirmPunchOut}
            />
            <Button
              label="Start break"
              variant="secondary"
              icon="coffee-outline"
              fullWidth
              onPress={() => void actions.handleBreakToggle()}
            />
            <Button
              label="Discard session"
              variant="dangerText"
              size="compact"
              fullWidth
              onPress={confirmDiscardActive}
            />
          </>
        )}
      </View>

      {/* 5. Today's sessions */}
      <Section
        title="Today's sessions"
        actionLabel={todaySessions.length > 3 ? "View all" : undefined}
        onActionPress={todaySessions.length > 3 ? () => setShowAllSessionsSheet(true) : undefined}
        card
      >
        {todaySessions.length === 0 ? (
          <EmptyState
            compact
            icon="clock-outline"
            heading="No sessions yet"
            body="Punch in or add a manual entry."
            actionLabel="Add entry"
            onAction={() => setCreateVisible(true)}
          />
        ) : (
          visibleSessions.map((session, index) => {
            const isLive = !session.punch_out;
            const sessionDuration = isLive ? liveNetWorkedSec : session.working_hours_sec;
            const breakCount = session.breaks.length;
            const breakDur = calculateBreakDurationSec(session.breaks, session.punch_out);
            const subtitle =
              breakCount > 0
                ? `${breakCount} break${breakCount === 1 ? "" : "s"} · ${formatCompactDuration(breakDur)}`
                : todaySessions.length > 1 && session.is_primary === 1
                  ? "Primary session"
                  : undefined;

            return (
              <ListRow
                key={session.id}
                title={`${formatTime24(session.punch_in)} – ${isLive ? "Live" : formatTime24(session.punch_out)}`}
                subtitle={subtitle}
                trailing={
                  <Text style={[tokens.typography.heading, tokens.tabularNums, { color: tokens.colors.ink }]}>
                    {formatHoursMinutes(sessionDuration)}
                  </Text>
                }
                chevron
                showDivider={index < visibleSessions.length - 1}
                dividerInset={tokens.spacing.lg}
                onPress={() => setEditingSession(session)}
                accessibilityLabel={`Session ${formatTime24(session.punch_in)} to ${isLive ? "now" : formatTime24(session.punch_out)}, ${formatHoursMinutes(sessionDuration)}. Tap to edit.`}
              />
            );
          })
        )}
      </Section>

      {/* 6. This week */}
      <Section
        title={`This week · ${formatHoursMinutes(weekTotalSec)}`}
        card
      >
        <View style={{ padding: tokens.spacing.md, gap: tokens.spacing.xs }}>
          <View style={styles.chartWrap}>
            <View
              pointerEvents="none"
              style={[
                styles.targetDash,
                {
                  bottom: weekBars[0]?.targetBottom ?? CHART_MAX_HEIGHT,
                  borderColor: tokens.colors.lineStrong,
                },
              ]}
            />
            <View style={[styles.weekGrid, { gap: tokens.spacing.sm }]}>
              {weekBars.map((bar) => (
                <View key={bar.dateKey} style={styles.weekCol}>
                  <View
                    style={[
                      styles.barSlot,
                      {
                        width: tokens.spacing.lg,
                        height: CHART_MAX_HEIGHT,
                        backgroundColor: bar.isToday ? tokens.colors.brandTint : "transparent",
                        borderRadius: tokens.radius.control,
                      },
                    ]}
                  >
                    {bar.barHeight > 0 ? (
                      <View
                        style={[
                          styles.barFill,
                          {
                            width: tokens.spacing.sm,
                            height: Math.min(CHART_MAX_HEIGHT, bar.barHeight),
                            backgroundColor: bar.isOver ? tokens.colors.accentAmber : tokens.colors.brand,
                            borderRadius: tokens.radius.pill,
                          },
                        ]}
                      />
                    ) : null}
                  </View>
                  <Text
                    style={[
                      tokens.typography.label,
                      {
                        color: bar.isToday ? tokens.colors.brand : tokens.colors.inkMuted,
                        marginTop: tokens.spacing.xs,
                      },
                    ]}
                  >
                    {bar.letter}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </View>
      </Section>

      {/* All sessions sheet */}
      <BottomSheet visible={showAllSessionsSheet} onClose={() => setShowAllSessionsSheet(false)}>
        <Text style={[tokens.typography.heading, { color: tokens.colors.ink }]}>
          Today's sessions
        </Text>
        <View
          style={[
            styles.sheetList,
            {
              borderColor: tokens.colors.line,
              borderRadius: tokens.radius.card,
            },
          ]}
        >
          {todaySessions.map((session, index) => {
            const isLive = !session.punch_out;
            const sessionDuration = isLive ? liveNetWorkedSec : session.working_hours_sec;
            return (
              <ListRow
                key={session.id}
                title={`${formatTime24(session.punch_in)} – ${isLive ? "Live" : formatTime24(session.punch_out)}`}
                subtitle={session.is_primary === 1 ? "Primary session" : undefined}
                trailing={
                  <Text style={[tokens.typography.heading, tokens.tabularNums, { color: tokens.colors.ink }]}>
                    {formatHoursMinutes(sessionDuration)}
                  </Text>
                }
                chevron
                showDivider={index < todaySessions.length - 1}
                dividerInset={tokens.spacing.lg}
                onPress={() => {
                  setShowAllSessionsSheet(false);
                  setEditingSession(session);
                }}
              />
            );
          })}
        </View>
      </BottomSheet>

      <CreateSessionModal
        visible={createVisible}
        date={todayKey}
        onCancel={() => setCreateVisible(false)}
        onSave={async (payload) => {
          const validationError = validateSession({
            punchIn: payload.punchIn,
            punchOut: payload.punchOut,
            breaks: payload.breaks.map((item) => ({ start: item.break_in, end: item.break_out })),
          });
          if (validationError) {
            pushToast("error", validationError);
            return;
          }
          if (!payload.punchOut && state.activeSession) {
            pushToast("error", "Another active session already exists. Finish or switch it before creating a new active session.");
            return;
          }
          if (state.activeLeaveType) {
            pushToast("error", "This date is marked as paid leave. Remove it before adding a session.");
            return;
          }
          await actions.handleCreateManualSession({
            date: todayKey,
            punchIn: payload.punchIn,
            punchOut: payload.punchOut,
            breaks: payload.breaks,
          });
          setCreateVisible(false);
        }}
      />

      <SessionEditModal
        visible={Boolean(editingSession)}
        date={editingSession?.date ?? todayKey}
        session={editingSession}
        onCancel={() => setEditingSession(null)}
        onSave={async (payload) => {
          if (!editingSession) {
            return;
          }
          const validationError = validateSession({
            punchIn: payload.punchIn,
            punchOut: payload.punchOut,
            breaks: payload.breaks.map((item) => ({ start: item.break_in, end: item.break_out })),
          });
          if (validationError) {
            pushToast("error", validationError);
            return;
          }
          if (!payload.punchOut && state.activeSession && state.activeSession.id !== editingSession.id) {
            pushToast("error", "Another active session already exists. Finish it before setting this session as active.");
            return;
          }
          const targetId = editingSession.id;
          await actions.handleUpdateSession({
            sessionId: targetId,
            punchIn: payload.punchIn,
            punchOut: payload.punchOut,
            breaks: payload.breaks,
          });
          setEditingSession(null);
        }}
        onDelete={
          editingSession ? () => handleConfirmDeleteSession(editingSession.id) : undefined
        }
        onSetPrimary={
          editingSession && todaySessions.length > 1 && editingSession.is_primary !== 1
            ? () => {
                const targetId = editingSession.id;
                const targetDate = editingSession.date;
                setEditingSession(null);
                void actions.handleSetPrimarySession(targetDate, targetId);
              }
            : undefined
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  statusLine: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
  },
  heroCard: {
    borderWidth: 1,
  },
  heroHeaderRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
  },
  heroAmountRow: {
    flexDirection: "row",
    alignItems: "baseline",
  },
  hairline: {
    height: 1,
    width: "100%",
  },
  clockBaselineRow: {
    flexDirection: "row",
    alignItems: "baseline",
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
  },
  estOutButton: {
    justifyContent: "center",
    alignItems: "flex-end",
  },
  chartWrap: {
    position: "relative",
  },
  targetDash: {
    position: "absolute",
    left: 0,
    right: 0,
    borderTopWidth: 1,
    borderStyle: "dashed",
    zIndex: 0,
  },
  weekGrid: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
  },
  weekCol: {
    flex: 1,
    alignItems: "center",
  },
  barSlot: {
    alignItems: "center",
    justifyContent: "flex-end",
    overflow: "hidden",
  },
  barFill: {
    width: "100%",
  },
  sheetList: {
    borderWidth: 1,
    overflow: "hidden",
  },
  skeletonPill: {
    width: 120,
    height: 24,
  },
  skeletonHero: {
    height: 196,
    borderWidth: 1,
  },
  skeletonButton: {
    height: 52,
  },
});
