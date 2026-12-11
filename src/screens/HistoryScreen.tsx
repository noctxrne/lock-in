import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Animated, PanResponder, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { BottomSheet } from "@/components/BottomSheet";
import { ListRow } from "@/components/ListRow";
import { MonthNavigator } from "@/components/MonthNavigator";
import { PrimarySessionPrompt } from "@/components/PrimarySessionPrompt";
import { Screen } from "@/components/Screen";
import { SegmentedControl } from "@/components/SegmentedControl";
import { useAppContext } from "@/context/AppContext";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { CalendarSubView } from "@/history-subviews/CalendarSubView";
import { MonthlyListSubView } from "@/history-subviews/MonthlyListSubView";
import { CreateSessionModal } from "@/modals/CreateSessionModal";
import { MonthJumpModal } from "@/modals/MonthJumpModal";
import { SessionEditModal } from "@/modals/SessionEditModal";
import { useScreenHorizontalPadding, useThemeTokens } from "@/theme";
import { LeaveType } from "@/types";
import { formatDateLabel, formatMonthYearLabel, getMonthKey, getTodayDateKey, parseLocalDateTime, shiftMonthKey } from "@/utils/formatters";
import { getLeaveTypeColor, getLeaveTypeLabel } from "@/utils/leaveUtils";
import { calculateSessionMetrics } from "@/utils/timeCalculations";
import { validateSession } from "@/utils/validators";

type ViewMode = "Calendar" | "Report";

const DAY_TYPE_OPTIONS: Array<{ type: LeaveType; label: string; subtitle: string }> = [
  { type: "casual", label: "Casual leave", subtitle: "Uses 1 day from casual quota" },
  { type: "sick", label: "Sick leave", subtitle: "Uses 1 day from sick quota" },
  { type: "half_day_morning", label: "Half day (morning off)", subtitle: "Uses 0.5 casual day · half target" },
  { type: "half_day_afternoon", label: "Half day (afternoon off)", subtitle: "Uses 0.5 casual day · half target" },
  { type: "paid", label: "Paid leave", subtitle: "Standard paid leave or holiday" },
  { type: "lop", label: "Loss of pay", subtitle: "Unpaid leave day" },
];

export function HistoryScreen() {
  const { state, actions, setMonthKey, pushToast } = useAppContext();
  const tokens = useThemeTokens();
  const horizontalPadding = useScreenHorizontalPadding();
  const reducedMotion = useReducedMotion();

  const [view, setView] = useState<ViewMode>("Calendar");
  const [bodyWidth, setBodyWidth] = useState(0);
  const pagerTranslate = useRef(new Animated.Value(0)).current;
  const pagerStartOffset = useRef(0);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [monthJumpVisible, setMonthJumpVisible] = useState(false);
  const [createDate, setCreateDate] = useState<string | null>(null);
  const [editingSessionId, setEditingSessionId] = useState<number | null>(null);
  const [dayTypeModalDate, setDayTypeModalDate] = useState<string | null>(null);
  const [pendingManualSession, setPendingManualSession] = useState<{
    date: string;
    punchIn: string;
    punchOut: string | null;
    breaks: Array<{ break_in: string; break_out: string | null }>;
    workingHoursSec: number;
    makeActive: boolean;
  } | null>(null);
  const [calendarOverlayVisible, setCalendarOverlayVisible] = useState(false);

  const editingSession = useMemo(
    () => state.sessions.find((session) => session.id === editingSessionId) ?? null,
    [editingSessionId, state.sessions],
  );
  const getDaySummary = (date: string) => state.daySummaries.find((item) => item.date === date);

  const setHistoryMonth = useCallback(
    async (monthKey: string, nextSelectedDate?: string | null) => {
      setSelectedDate(nextSelectedDate ?? null);
      await setMonthKey(monthKey);
    },
    [setMonthKey],
  );

  const moveMonth = useCallback(
    async (direction: -1 | 1) => {
      await setHistoryMonth(shiftMonthKey(state.monthKey, direction));
    },
    [setHistoryMonth, state.monthKey],
  );

  const handleToday = useCallback(async () => {
    const today = getTodayDateKey();
    await setHistoryMonth(getMonthKey(), view === "Calendar" ? today : null);
  }, [setHistoryMonth, view]);

  const animateToView = useCallback(
    (nextView: ViewMode) => {
      setView(nextView);
      if (!bodyWidth) {
        return;
      }
      const targetX = nextView === "Calendar" ? 0 : -bodyWidth;
      if (reducedMotion) {
        pagerTranslate.setValue(targetX);
        return;
      }
      Animated.timing(pagerTranslate, {
        toValue: targetX,
        duration: tokens.motion.state,
        easing: tokens.motion.easeOutCubic,
        useNativeDriver: true,
      }).start();
    },
    [bodyWidth, pagerTranslate, reducedMotion, tokens.motion.easeOutCubic, tokens.motion.state],
  );

  useEffect(() => {
    if (!bodyWidth) {
      return;
    }
    pagerTranslate.setValue(view === "Calendar" ? 0 : -bodyWidth);
  }, [bodyWidth, pagerTranslate]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: () => false,
        onMoveShouldSetPanResponder: (_event, gestureState) =>
          !calendarOverlayVisible
          && !monthJumpVisible
          && !createDate
          && !editingSession
          && !pendingManualSession
          && !dayTypeModalDate
          && bodyWidth > 0
          && Math.abs(gestureState.dx) > 8
          && Math.abs(gestureState.dx) > Math.abs(gestureState.dy),
        onPanResponderGrant: () => {
          pagerTranslate.stopAnimation((value) => {
            pagerStartOffset.current = value;
          });
        },
        onPanResponderMove: (_event, gestureState) => {
          const nextValue = Math.max(-bodyWidth, Math.min(0, pagerStartOffset.current + gestureState.dx));
          pagerTranslate.setValue(nextValue);
          const nextView = nextValue > -bodyWidth / 2 ? "Calendar" : "Report";
          if (nextView !== view) {
            setView(nextView);
          }
        },
        onPanResponderRelease: (_event, gestureState) => {
          if (!bodyWidth) {
            return;
          }
          const draggedTo = Math.max(-bodyWidth, Math.min(0, pagerStartOffset.current + gestureState.dx));
          const threshold = bodyWidth * 0.1;
          const flickVelocity = 0.28;
          const startedFromCalendar = pagerStartOffset.current > -bodyWidth / 2;

          if (startedFromCalendar) {
            if (gestureState.vx <= -flickVelocity || gestureState.dx <= -threshold) {
              animateToView("Report");
              return;
            }
            if (gestureState.vx >= flickVelocity || gestureState.dx >= threshold) {
              animateToView("Calendar");
              return;
            }
          } else {
            if (gestureState.vx >= flickVelocity || gestureState.dx >= threshold) {
              animateToView("Calendar");
              return;
            }
            if (gestureState.vx <= -flickVelocity || gestureState.dx <= -threshold) {
              animateToView("Report");
              return;
            }
          }

          animateToView(draggedTo > -bodyWidth / 2 ? "Calendar" : "Report");
        },
        onPanResponderTerminate: () => {
          animateToView(pagerStartOffset.current > -bodyWidth / 2 ? "Calendar" : "Report");
        },
      }),
    [animateToView, bodyWidth, calendarOverlayVisible, createDate, dayTypeModalDate, editingSession, monthJumpVisible, pagerTranslate, pendingManualSession, view],
  );

  const navigatorLabel = formatMonthYearLabel(state.monthKey);

  const confirmAction = (
    title: string,
    message: string,
    confirmText: string,
    onConfirm: () => void,
    destructive = false,
  ) => {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      if (window.confirm(`${title}\n\n${message}`)) {
        onConfirm();
      }
      return;
    }
    Alert.alert(title, message, [
      { text: "Cancel", style: "cancel" },
      { text: confirmText, style: destructive ? "destructive" : "default", onPress: onConfirm },
    ]);
  };

  const notifyMessage = (title: string, message: string) => {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.alert(`${title}\n\n${message}`);
      return;
    }
    Alert.alert(title, message);
  };

  const handleDeleteSession = (sessionId: number) => {
    confirmAction(
      "Delete session",
      "This will remove the session and its breaks.",
      "Delete",
      () => {
        setEditingSessionId(null);
        void actions.handleDeleteSession(sessionId);
      },
      true,
    );
  };

  const handleCreateSessionSave = async (payload: {
    punchIn: string;
    punchOut: string | null;
    breaks: Array<{ break_in: string; break_out: string | null }>;
    makeActive?: boolean;
  }) => {
    if (!createDate) {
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
    const targetDate = createDate;
    const targetPunchOut = payload.punchOut;
    const makeActive = Boolean(payload.makeActive);
    const daySummary = getDaySummary(createDate);
    const creditLabel = daySummary?.isPaidLeave && daySummary.paidLeaveType
      ? getLeaveTypeLabel(daySummary.paidLeaveType)
      : null;
    if (creditLabel) {
      confirmAction(
        `This date is marked as ${creditLabel}`,
        `Remove ${creditLabel} and add the session, or cancel to keep it?`,
        "Remove and add",
        () => {
          void (async () => {
            if (daySummary?.isPaidLeave) {
              await actions.handleUnmarkPaidLeave(targetDate);
            }
            await actions.handleCreateManualSession({
              date: targetDate,
              punchIn: payload.punchIn,
              punchOut: targetPunchOut,
              breaks: payload.breaks,
            });
            setCreateDate(null);
          })();
        },
      );
      return;
    }

    const continueCreate = async () => {
      const existing = state.sessions.filter((session) => session.date === createDate);
      if (existing.length > 0) {
        const calculations = targetPunchOut
          ? calculateSessionMetrics({
              date: createDate,
              punchIn: payload.punchIn,
              punchOut: targetPunchOut,
              breaks: payload.breaks,
              settings: state.settings,
            })
          : { workingHoursSec: 0 };
        setPendingManualSession({
          date: createDate,
          punchIn: payload.punchIn,
          punchOut: targetPunchOut,
          breaks: payload.breaks,
          workingHoursSec: calculations.workingHoursSec,
          makeActive,
        });
        return;
      }

      await actions.handleCreateManualSession({
        date: createDate,
        punchIn: payload.punchIn,
        punchOut: targetPunchOut,
        breaks: payload.breaks,
      });
      setCreateDate(null);
    };

    if (makeActive) {
      const today = new Date();
      const currentDateKey = getTodayDateKey(today);
      if (targetDate !== currentDateKey) {
        notifyMessage("Active session must be today", "Only a session on today’s date can be made active.");
        return;
      }

      if (parseLocalDateTime(payload.punchIn) > today) {
        notifyMessage("Punch in time is in the future", "An active session must start at or before the current time.");
        return;
      }

      const workStart = parseLocalDateTime(`${targetDate}T${state.settings.workStartTime}:00`);
      const workEnd = parseLocalDateTime(`${targetDate}T${state.settings.workEndTime}:00`);
      if (today < workStart || today > workEnd) {
        notifyMessage("Outside working hours", "Current time is outside configured working hours.");
        return;
      }

      if (state.activeSession) {
        confirmAction(
          "Another active session exists",
          "Close the current active session and start this one?",
          "Switch active",
          () => {
            void (async () => {
              await actions.handlePunchOut();
              if (state.sessions.filter((session) => session.date === createDate).length > 0) {
                confirmAction(
                  "This day already has sessions",
                  "Create this session and choose which one stays primary?",
                  "Continue",
                  () => void continueCreate(),
                );
                return;
              }
              await continueCreate();
            })();
          },
        );
        return;
      }
    }

    if (state.sessions.filter((session) => session.date === createDate).length > 0) {
      confirmAction(
        "This day already has sessions",
        "Create another session for this day and choose which stays primary?",
        "Continue",
        () => void continueCreate(),
      );
      return;
    }
    await actions.handleCreateManualSession({
      date: createDate,
      punchIn: payload.punchIn,
      punchOut: targetPunchOut,
      breaks: payload.breaks,
    });
    setCreateDate(null);
  };

  const existingSessionsForPending = pendingManualSession
    ? state.sessions.filter((session) => session.date === pendingManualSession.date)
    : [];

  const confirmPrimaryChoice = async (choice: number | "new") => {
    if (!pendingManualSession) {
      return;
    }
    const pending = pendingManualSession;
    setPendingManualSession(null);
    setCreateDate(null);
    await actions.handleCreateManualSession({
      date: pending.date,
      punchIn: pending.punchIn,
      punchOut: pending.punchOut,
      breaks: pending.breaks,
      primaryChoiceSessionId: choice,
    });
  };

  const deferPrimaryChoice = async () => {
    if (!pendingManualSession) {
      return;
    }
    const pending = pendingManualSession;
    setPendingManualSession(null);
    setCreateDate(null);
    await actions.handleCreateManualSession({
      date: pending.date,
      punchIn: pending.punchIn,
      punchOut: pending.punchOut,
      breaks: pending.breaks,
      primaryChoiceSessionId: "none",
    });
  };

  const applyDayType = (date: string, leaveType: LeaveType | "clear") => {
    const daySummary = getDaySummary(date);
    if (leaveType === "clear") {
      if (daySummary?.isPaidLeave) {
        void actions.handleUnmarkPaidLeave(date);
      }
      return;
    }

    const summary = getDaySummary(date);
    if (summary?.sessions.length) {
      confirmAction(
        "This date already has a session",
        "Replace the existing session with this day type?",
        "Replace session",
        () => {
          void (async () => {
            for (const session of summary.sessions) {
              await actions.handleDeleteSession(session.id);
            }
            await actions.handleMarkPaidLeave(date, leaveType);
          })();
        },
        true,
      );
      return;
    }
    void actions.handleMarkPaidLeave(date, leaveType);
  };

  const editingDaySessions = editingSession
    ? state.sessions.filter((item) => item.date === editingSession.date)
    : [];

  return (
    <Screen title="Timeline" scroll={false}>
      <View
        style={{
          paddingHorizontal: horizontalPadding,
          paddingTop: tokens.spacing.md,
          paddingBottom: tokens.spacing.sm,
          gap: tokens.spacing.sm,
          backgroundColor: tokens.colors.bg,
        }}
      >
        <SegmentedControl options={["Calendar", "Report"]} value={view} onChange={animateToView} />
        <MonthNavigator
          label={navigatorLabel}
          onPrev={() => void moveMonth(-1)}
          onNext={() => void moveMonth(1)}
          onOpenPicker={() => setMonthJumpVisible(true)}
          onToday={() => void handleToday()}
        />
      </View>

      <View
        style={styles.pagerViewport}
        onLayout={(event) => {
          const nextWidth = event.nativeEvent.layout.width;
          if (nextWidth !== bodyWidth) {
            setBodyWidth(nextWidth);
          }
        }}
      >
        {bodyWidth > 0 ? (
          <Animated.View
            style={[
              styles.pagerRail,
              {
                width: bodyWidth * 2,
                transform: [{ translateX: pagerTranslate }],
              },
            ]}
          >
            <View style={{ width: bodyWidth }}>
              <ScrollView
                style={{ backgroundColor: tokens.colors.bg }}
                contentContainerStyle={{
                  paddingHorizontal: horizontalPadding,
                  paddingTop: tokens.spacing.xs,
                  paddingBottom: tokens.spacing.xl,
                }}
                showsVerticalScrollIndicator={false}
                {...panResponder.panHandlers}
              >
                <CalendarSubView
                  selectedDate={selectedDate}
                  onSelectDate={setSelectedDate}
                  onOverlayVisibilityChange={setCalendarOverlayVisible}
                  onEditSession={setEditingSessionId}
                  onDeleteSession={handleDeleteSession}
                  onCreateSession={setCreateDate}
                  onAssignDayType={setDayTypeModalDate}
                />
              </ScrollView>
            </View>
            <View style={{ width: bodyWidth }}>
              <ScrollView
                style={{ backgroundColor: tokens.colors.bg }}
                contentContainerStyle={{
                  paddingHorizontal: horizontalPadding,
                  paddingTop: tokens.spacing.xs,
                  paddingBottom: tokens.spacing.xl,
                }}
                showsVerticalScrollIndicator={false}
                {...panResponder.panHandlers}
              >
                <MonthlyListSubView
                  onEditSession={setEditingSessionId}
                  onDeleteSession={handleDeleteSession}
                />
              </ScrollView>
            </View>
          </Animated.View>
        ) : null}
      </View>

      <MonthJumpModal
        visible={monthJumpVisible}
        monthKey={state.monthKey}
        selectedDate={selectedDate}
        mode={view === "Calendar" ? "date" : "month"}
        onClose={() => setMonthJumpVisible(false)}
        onConfirm={({ monthKey, date }) => {
          setMonthJumpVisible(false);
          void setHistoryMonth(monthKey, view === "Calendar" ? date ?? null : null);
        }}
        onToday={() => {
          setMonthJumpVisible(false);
          void handleToday();
        }}
      />

      <CreateSessionModal
        visible={Boolean(createDate) && !pendingManualSession}
        date={createDate ?? state.monthKey}
        onCancel={() => setCreateDate(null)}
        onSave={(payload) => void handleCreateSessionSave(payload)}
      />

      <SessionEditModal
        visible={Boolean(editingSession)}
        date={editingSession?.date ?? state.monthKey}
        session={editingSession}
        onCancel={() => setEditingSessionId(null)}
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
          setEditingSessionId(null);
        }}
        onDelete={editingSession ? () => handleDeleteSession(editingSession.id) : undefined}
        onSetPrimary={
          editingSession && editingDaySessions.length > 1 && editingSession.is_primary !== 1
            ? () => {
                const targetId = editingSession.id;
                const targetDate = editingSession.date;
                setEditingSessionId(null);
                void actions.handleSetPrimarySession(targetDate, targetId);
              }
            : undefined
        }
      />

      <PrimarySessionPrompt
        visible={Boolean(pendingManualSession)}
        existingSessions={existingSessionsForPending}
        pendingSessionSummary={
          pendingManualSession
            ? {
                punchIn: pendingManualSession.punchIn,
                punchOut: pendingManualSession.punchOut,
                workingHoursSec: pendingManualSession.workingHoursSec,
              }
            : null
        }
        onPick={(choice) => void confirmPrimaryChoice(choice)}
        onDismiss={() => void deferPrimaryChoice()}
      />

      <BottomSheet visible={Boolean(dayTypeModalDate)} onClose={() => setDayTypeModalDate(null)}>
        <View style={styles.sheetHeader}>
          <Text style={[tokens.typography.heading, { color: tokens.colors.ink }]}>Day type</Text>
          {dayTypeModalDate ? (
            <Text style={[tokens.typography.secondary, { color: tokens.colors.inkMuted }]}>
              {formatDateLabel(dayTypeModalDate)}
            </Text>
          ) : null}
        </View>

        <View
          style={[
            styles.sheetListCard,
            {
              borderColor: tokens.colors.line,
              borderRadius: tokens.radius.card,
            },
          ]}
        >
          {DAY_TYPE_OPTIONS.map((option, index) => (
            <ListRow
              key={option.type}
              title={option.label}
              subtitle={option.subtitle}
              leadingDotColor={getLeaveTypeColor(option.type, tokens.darkMode)}
              showDivider={
                index < DAY_TYPE_OPTIONS.length - 1 ||
                Boolean(dayTypeModalDate && getDaySummary(dayTypeModalDate)?.isPaidLeave)
              }
              dividerInset={tokens.spacing.lg}
              onPress={() => {
                if (!dayTypeModalDate) {
                  return;
                }
                const targetDate = dayTypeModalDate;
                setDayTypeModalDate(null);
                applyDayType(targetDate, option.type);
              }}
            />
          ))}
          {dayTypeModalDate && getDaySummary(dayTypeModalDate)?.isPaidLeave ? (
            <ListRow
              title="Clear day type"
              leadingDotColor={tokens.colors.danger}
              showDivider={false}
              onPress={() => {
                if (!dayTypeModalDate) {
                  return;
                }
                const targetDate = dayTypeModalDate;
                setDayTypeModalDate(null);
                applyDayType(targetDate, "clear");
              }}
            />
          ) : null}
        </View>
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pagerViewport: {
    flex: 1,
    overflow: "hidden",
  },
  pagerRail: {
    flexDirection: "row",
    flex: 1,
  },
  sheetHeader: {
    gap: 2,
  },
  sheetListCard: {
    borderWidth: 1,
    overflow: "hidden",
  },
});
