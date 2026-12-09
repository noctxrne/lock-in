import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Animated, PanResponder, ScrollView, StyleSheet, Text, View } from "react-native";
import { CenteredModal } from "@/components/CenteredModal";
import { SafeAreaView } from "react-native-safe-area-context";
import { MonthNavigator } from "@/components/MonthNavigator";
import { PunchButton } from "@/components/PunchButton";
import { SegmentedControl } from "@/components/SegmentedControl";
import { PrimarySessionPrompt } from "@/components/PrimarySessionPrompt";
import { useAppContext } from "@/context/AppContext";
import { CalendarSubView } from "@/history-subviews/CalendarSubView";
import { MonthlyListSubView } from "@/history-subviews/MonthlyListSubView";
import { MonthJumpModal } from "@/modals/MonthJumpModal";
import { CreateSessionModal } from "@/modals/CreateSessionModal";
import { SessionEditModal } from "@/modals/SessionEditModal";
import { useThemeTokens } from "@/theme";
import { formatDateLabel, formatMonthYearLabel, getMonthKey, getTodayDateKey, parseLocalDateTime, shiftMonthKey } from "@/utils/formatters";
import { getLeaveTypeLabel, isHalfDayLeaveType, isHalfDayMorningLeaveType, isSickHalfDayLeaveType } from "@/utils/leaveUtils";
import { calculateSessionMetrics } from "@/utils/timeCalculations";
import { LeaveType } from "@/types";

type ViewMode = "Calendar" | "Report";

export function HistoryScreen() {
  const { state, actions, setMonthKey } = useAppContext();
  const tokens = useThemeTokens(state.settings.darkMode);
  const [view, setView] = useState<ViewMode>("Calendar");
  const [bodyWidth, setBodyWidth] = useState(0);
  const pagerTranslate = useRef(new Animated.Value(0)).current;
  const pagerStartOffset = useRef(0);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [monthJumpVisible, setMonthJumpVisible] = useState(false);
  const [createDate, setCreateDate] = useState<string | null>(null);
  const [editingSessionId, setEditingSessionId] = useState<number | null>(null);
  const [dayTypeModalDate, setDayTypeModalDate] = useState<string | null>(null);
  const [halfDayModalDate, setHalfDayModalDate] = useState<string | null>(null);
  const [halfDayPeriod, setHalfDayPeriod] = useState<"morning" | "afternoon">("morning");
  const [halfDayLeaveCategory, setHalfDayLeaveCategory] = useState<"casual" | "sick">("casual");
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
  const animateToView = useCallback((nextView: ViewMode) => {
    if (!bodyWidth) {
      setView(nextView);
      return;
    }
    setView(nextView);
    Animated.spring(pagerTranslate, {
      toValue: nextView === "Calendar" ? 0 : -bodyWidth,
      useNativeDriver: true,
      tension: 90,
      friction: 12,
    }).start();
  }, [bodyWidth, pagerTranslate]);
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

          if (Math.abs(gestureState.dx) < threshold && Math.abs(gestureState.vx) < flickVelocity) {
            Animated.spring(pagerTranslate, {
              toValue: draggedTo > -bodyWidth / 2 ? 0 : -bodyWidth,
              useNativeDriver: true,
              tension: 90,
              friction: 12,
            }).start();
            return;
          }
          animateToView(draggedTo > -bodyWidth / 2 ? "Calendar" : "Report");
        },
        onPanResponderTerminate: () => {
          Animated.spring(pagerTranslate, {
            toValue: pagerStartOffset.current > -bodyWidth / 2 ? 0 : -bodyWidth,
            useNativeDriver: true,
            tension: 90,
            friction: 12,
          }).start();
        },
      }),
    [animateToView, bodyWidth, calendarOverlayVisible, createDate, editingSession, monthJumpVisible, pagerTranslate, pendingManualSession],
  );
  const navigatorLabel = view === "Calendar"
    ? selectedDate
      ? formatDateLabel(selectedDate)
      : `${formatMonthYearLabel(state.monthKey)}`
    : formatMonthYearLabel(state.monthKey);
  const navigatorHelper = view === "Calendar"
    ? "Tap to jump to a date"
    : "Tap to jump to a month";

  const handleDeleteSession = useCallback(
    (sessionId: number) => {
      Alert.alert("Delete session", "This will remove the session and its breaks.", [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: () => void actions.handleDeleteSession(sessionId) },
      ]);
    },
    [actions],
  );

  const handleCreateSessionSave = async (payload: {
    punchIn: string;
    punchOut: string | null;
    breaks: Array<{ break_in: string; break_out: string | null }>;
    makeActive?: boolean;
  }) => {
    if (!createDate) {
      return;
    }
    const targetDate = createDate;
    const targetPunchOut = payload.punchOut;
    const makeActive = Boolean(payload.makeActive);
    const daySummary = getDaySummary(createDate);
    const isFullDayLeave = Boolean(daySummary?.isPaidLeave && !isHalfDayLeaveType(daySummary.paidLeaveType));
    const creditLabel = isFullDayLeave && daySummary?.paidLeaveType
      ? getLeaveTypeLabel(daySummary.paidLeaveType)
      : null;
    if (creditLabel) {
      Alert.alert(
        `This date is marked as ${creditLabel}`,
        `Choose one: keep ${creditLabel} or remove it and add the session. Both cannot co-exist.`,
        [
          { text: `Keep ${creditLabel}`, style: "cancel" },
          {
            text: "Remove and Add Session",
            onPress: () => {
              void (async () => {
                if (daySummary?.isPaidLeave) {
                  await actions.handleUnmarkPaidLeave(targetDate);
                }
                if (daySummary?.isWorkFromHome) {
                  await actions.handleUnmarkWorkFromHome(targetDate);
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
          },
        ],
      );
      return;
    }

    const continueCreate = async () => {
      const existing = state.sessions.filter((session) => session.date === createDate);
      if (makeActive && existing.length > 0) {
        const calculations = targetPunchOut
          ? calculateSessionMetrics({
              date: createDate,
              punchIn: payload.punchIn,
              punchOut: targetPunchOut,
              breaks: payload.breaks,
              settings: state.settings,
              isHalfDay: isHalfDayLeaveType(daySummary?.paidLeaveType),
            })
          : {
              workingHoursSec: 0,
            };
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
        Alert.alert("Active session must be today", "Only a session on today’s date can be made active.");
        return;
      }

      if (parseLocalDateTime(payload.punchIn) > today) {
        Alert.alert("Punch in time is in the future", "An active session must start at or before the current time.");
        return;
      }

      const workStart = parseLocalDateTime(`${targetDate}T${state.settings.workStartTime}:00`);
      const workEnd = parseLocalDateTime(`${targetDate}T${state.settings.workEndTime}:00`);
      if (today < workStart || today > workEnd) {
        Alert.alert("Outside working hours", "This session cannot be made active because the current time is outside the configured working hours.");
        return;
      }

      if (state.activeSession) {
        Alert.alert(
          "Another active session exists",
          "Only one session can stay active. Do you want to keep the current active session or switch to this new one?",
          [
            { text: "Keep Current Active", style: "cancel" },
            {
              text: "Switch to New Active",
              onPress: () => {
                void (async () => {
                  await actions.handlePunchOut();
                  if (state.sessions.filter((session) => session.date === createDate).length > 0) {
                    Alert.alert(
                      "This day already has sessions",
                      "Create this new active session and then choose which session should stay primary?",
                      [
                        { text: "Cancel", style: "cancel" },
                        { text: "Continue", onPress: () => void continueCreate() },
                      ],
                    );
                    return;
                  }
                  await continueCreate();
                })();
              },
            },
          ],
        );
        return;
      }
    }

      if (state.sessions.filter((session) => session.date === createDate).length > 0) {
        Alert.alert(
          "This day already has sessions",
          "Create another session for this day and then choose which session should stay primary?",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Continue", onPress: () => void continueCreate() },
        ],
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

  const handleMarkWorkFromHome = (date: string) => {
    const daySummary = getDaySummary(date);
    if (daySummary?.isWorkFromHome) {
      void actions.handleUnmarkWorkFromHome(date);
      return;
    }

    if (daySummary?.isPaidLeave) {
      Alert.alert(
        `This date is already ${getLeaveTypeLabel(daySummary.paidLeaveType ?? "paid").toLowerCase()}`,
        "Do you want to keep that leave type or switch this date to work from home?",
        [
          { text: "Keep Leave", style: "cancel" },
          {
            text: "Switch to Work From Home",
            onPress: () => {
              void actions.handleMarkWorkFromHome(date);
            },
          },
        ],
      );
      return;
    }

    void actions.handleMarkWorkFromHome(date);
  };

  const handleAssignDayType = (date: string) => {
    setDayTypeModalDate(date);
  };

  const openHalfDayModal = (date: string) => {
    const existingLeaveType = getDaySummary(date)?.paidLeaveType;
    setHalfDayPeriod(
      existingLeaveType && isHalfDayLeaveType(existingLeaveType) && !isHalfDayMorningLeaveType(existingLeaveType)
        ? "afternoon"
        : "morning",
    );
    setHalfDayLeaveCategory(isSickHalfDayLeaveType(existingLeaveType) ? "sick" : "casual");
    setDayTypeModalDate(null);
    setHalfDayModalDate(date);
  };

  const applyDayType = (date: string, leaveType: LeaveType | "wfh" | "clear") => {
    const daySummary = getDaySummary(date);
    if (leaveType === "clear") {
      if (daySummary?.isPaidLeave) {
        void actions.handleUnmarkPaidLeave(date);
      } else if (daySummary?.isWorkFromHome) {
        void actions.handleUnmarkWorkFromHome(date);
      }
      return;
    }
    if (leaveType === "wfh") {
      handleMarkWorkFromHome(date);
      return;
    }

    const applyLeave = (leaveType: LeaveType) => {
      const summary = getDaySummary(date);
      if (summary?.sessions.length && !isHalfDayLeaveType(leaveType)) {
        Alert.alert(
          "This date already has a session",
          "Choose one: keep the session or replace it with this day type.",
          [
            { text: "Keep Session", style: "cancel" },
            {
              text: "Replace Session",
              style: "destructive",
              onPress: () => {
                void (async () => {
                  for (const session of summary.sessions) {
                    await actions.handleDeleteSession(session.id);
                  }
                  if (summary.isWorkFromHome) {
                    await actions.handleUnmarkWorkFromHome(date);
                  }
                  await actions.handleMarkPaidLeave(date, leaveType);
                })();
              },
            },
          ],
        );
        return;
      }
      if (summary?.isWorkFromHome) {
        Alert.alert(
          "This date is already work from home",
          "Switch this date to the new day type?",
          [
            { text: "Keep WFH", style: "cancel" },
            {
              text: "Switch",
              onPress: () => {
                void actions.handleMarkPaidLeave(date, leaveType);
              },
            },
          ],
        );
        return;
      }
      void actions.handleMarkPaidLeave(date, leaveType);
    };
    applyLeave(leaveType);
  };

  return (
    <SafeAreaView edges={["top"]} style={[styles.screen, { backgroundColor: tokens.colors.background.primary }]}>
      <View style={[styles.topRail, { backgroundColor: tokens.colors.background.primary }]}>
        <View style={styles.stickyWrap}>
          <SegmentedControl options={["Calendar", "Report"]} value={view} onChange={animateToView} />
        </View>
        <View style={[styles.stickyWrap, styles.navigatorWrap]}>
          <MonthNavigator
            label={navigatorLabel}
            helperLabel={navigatorHelper}
            onPrev={() => void moveMonth(-1)}
            onNext={() => void moveMonth(1)}
            onOpenPicker={() => setMonthJumpVisible(true)}
            onToday={() => void handleToday()}
          />
        </View>
      </View>
      <View style={styles.bodyWrap}>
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
                  style={{ backgroundColor: tokens.colors.background.primary }}
                  contentContainerStyle={styles.content}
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
                    onAssignDayType={handleAssignDayType}
                  />
                </ScrollView>
              </View>
              <View style={{ width: bodyWidth }}>
                <ScrollView
                  style={{ backgroundColor: tokens.colors.background.primary }}
                  contentContainerStyle={styles.content}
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
        onSave={(payload) => {
          if (!editingSession) {
            return;
          }
          void actions.handleUpdateSession({
            sessionId: editingSession.id,
            punchIn: payload.punchIn,
            punchOut: payload.punchOut,
            breaks: payload.breaks,
          });
          setEditingSessionId(null);
        }}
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
      <CenteredModal visible={Boolean(dayTypeModalDate)} onClose={() => setDayTypeModalDate(null)}>
        <Text style={[styles.dayTypeModalTitle, { color: tokens.colors.text.primary }]}>Assign Day Type</Text>
        <Text style={[styles.dayTypeModalSubtitle, { color: tokens.colors.text.secondary }]}>Choose the day type for this date.</Text>
        <View style={styles.dayTypeModalActions}>
          <PunchButton size="compact" label="Casual Leave" variant="secondary" onPress={() => {
            if (!dayTypeModalDate) {
              return;
            }
            setDayTypeModalDate(null);
            applyDayType(dayTypeModalDate, "casual");
          }} />
          <PunchButton size="compact" label="Sick Leave" variant="secondary" onPress={() => {
            if (!dayTypeModalDate) {
              return;
            }
            setDayTypeModalDate(null);
            applyDayType(dayTypeModalDate, "sick");
          }} />
          <PunchButton size="compact" label="Half Day" variant="secondary" onPress={() => {
            if (!dayTypeModalDate) {
              return;
            }
            openHalfDayModal(dayTypeModalDate);
          }} />
          <PunchButton size="compact" label="Normal Paid Leave" variant="secondary" onPress={() => {
            if (!dayTypeModalDate) {
              return;
            }
            setDayTypeModalDate(null);
            applyDayType(dayTypeModalDate, "paid");
          }} />
          <PunchButton size="compact" label="Loss of Pay" variant="secondary" onPress={() => {
            if (!dayTypeModalDate) {
              return;
            }
            setDayTypeModalDate(null);
            applyDayType(dayTypeModalDate, "lop");
          }} />
          {dayTypeModalDate && !getDaySummary(dayTypeModalDate)?.isWorkFromHome ? (
            <PunchButton size="compact" label="Work From Home" variant="secondary" onPress={() => {
              if (!dayTypeModalDate) {
                return;
              }
              setDayTypeModalDate(null);
              applyDayType(dayTypeModalDate, "wfh");
            }} />
          ) : null}
          {dayTypeModalDate && (getDaySummary(dayTypeModalDate)?.isPaidLeave || getDaySummary(dayTypeModalDate)?.isWorkFromHome) ? (
            <PunchButton size="compact" label="Clear Day Type" onPress={() => {
              if (!dayTypeModalDate) {
                return;
              }
              setDayTypeModalDate(null);
              applyDayType(dayTypeModalDate, "clear");
            }} />
          ) : null}
        </View>
      </CenteredModal>
      <CenteredModal visible={Boolean(halfDayModalDate)} onClose={() => setHalfDayModalDate(null)}>
        <Text style={[styles.dayTypeModalTitle, { color: tokens.colors.text.primary }]}>Half Day</Text>
        <Text style={[styles.dayTypeModalSubtitle, { color: tokens.colors.text.secondary }]}>
          Select off period and whether to deduct from Casual or Sick leave.
        </Text>
        <View style={styles.halfDaySection}>
          <Text style={[styles.halfDaySectionLabel, { color: tokens.colors.text.secondary }]}>Time Off</Text>
          <View style={styles.halfDayRow}>
            <PunchButton
              size="compact"
              label="Morning Off"
              variant={halfDayPeriod === "morning" ? "primary" : "secondary"}
              onPress={() => setHalfDayPeriod("morning")}
            />
            <PunchButton
              size="compact"
              label="Afternoon Off"
              variant={halfDayPeriod === "afternoon" ? "primary" : "secondary"}
              onPress={() => setHalfDayPeriod("afternoon")}
            />
          </View>
        </View>
        <View style={styles.halfDaySection}>
          <Text style={[styles.halfDaySectionLabel, { color: tokens.colors.text.secondary }]}>Leave Type</Text>
          <View style={styles.halfDayRow}>
            <PunchButton
              size="compact"
              label="Casual Leave"
              variant={halfDayLeaveCategory === "casual" ? "primary" : "secondary"}
              onPress={() => setHalfDayLeaveCategory("casual")}
            />
            <PunchButton
              size="compact"
              label="Sick Leave"
              variant={halfDayLeaveCategory === "sick" ? "primary" : "secondary"}
              onPress={() => setHalfDayLeaveCategory("sick")}
            />
          </View>
        </View>
        <View style={styles.halfDayRow}>
          <PunchButton
            size="compact"
            label="Cancel"
            variant="secondary"
            onPress={() => setHalfDayModalDate(null)}
          />
          <PunchButton
            size="compact"
            label="Confirm"
            variant="primary"
            onPress={() => {
              if (!halfDayModalDate) {
                return;
              }
              const targetDate = halfDayModalDate;
              const resolvedLeaveType: LeaveType =
                halfDayLeaveCategory === "sick"
                  ? halfDayPeriod === "morning"
                    ? "half_day_sick_morning"
                    : "half_day_sick_afternoon"
                  : halfDayPeriod === "morning"
                    ? "half_day_morning"
                    : "half_day_afternoon";
              setHalfDayModalDate(null);
              applyDayType(targetDate, resolvedLeaveType);
            }}
          />
        </View>
      </CenteredModal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },

  topRail: {
    paddingHorizontal: 12,
    paddingTop: 6,
  },

  stickyWrap: {
    paddingBottom: 6,
  },

  navigatorWrap: {
    marginTop: -2,
  },

  bodyWrap: {
    flex: 1,
  },

  pagerViewport: {
    flex: 1,
    overflow: "hidden",
  },

  pagerRail: {
    flexDirection: "row",
    flex: 1,
  },

  content: {
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 28,
  },
  dayTypeModalTitle: {
    fontSize: 18,
    fontWeight: "700",
  },
  dayTypeModalSubtitle: {
    fontSize: 12,
    lineHeight: 16,
  },
  dayTypeModalActions: {
    gap: 8,
  },
  halfDaySection: {
    gap: 6,
  },
  halfDaySectionLabel: {
    fontSize: 12,
    fontWeight: "600",
  },
  halfDayRow: {
    flexDirection: "row",
    gap: 8,
  },
});
