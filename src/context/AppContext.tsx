import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef } from "react";
import { AppState as RNAppState, InteractionManager } from "react-native";
import { listAuditLogs } from "@/db/audit";
import { saveDayNote } from "@/db/dayNotes";
import { getSettings, updateSetting, updateSettings } from "@/db/settings";
import { getPaidLeaveByDate } from "@/db/paidLeave";
import {
  applyOvertime,
  breakIn,
  breakOut,
  createManualSession,
  deleteSession,
  getActiveSession,
  getMonthData,
  getReportSummary,
  getYearsWithSessions,
  markDateAsPaidLeaveWithType,
  markDateAsWorkFromHome,
  punchIn,
  punchOut,
  recoverActiveSessionIfNeeded,
  setPrimarySession,
  unmarkDateAsPaidLeave,
  unmarkDateAsWorkFromHome,
  updateSession,
} from "@/db/sessions";
import { AuditLogRecord, DaySummary, LeaveType, ReportSummary, SessionWithBreaks, Settings, ToastMessage } from "@/types";
import { getMonthKey, getTodayDateKey, parseLocalDateTime, toDateTimeOnDate } from "@/utils/formatters";
import { isHalfDayLeaveType, isHalfDayMorningLeaveType } from "@/utils/leaveUtils";
import {
  cancelAllLockInNotifications,
  getNotificationPermissionStatus,
  requestNotificationPermissions,
  scheduleAutoPunchOutNotification,
  scheduleBreakWarningNotification,
} from "@/utils/notifications";
import { defaultSettings, getBreakAllowanceUsedSec } from "@/utils/timeCalculations";

type AppState = {
  ready: boolean;
  loading: boolean;
  settings: Settings;
  sessions: SessionWithBreaks[];
  activeSession: SessionWithBreaks | null;
  auditLogs: AuditLogRecord[];
  monthKey: string;
  daySummaries: DaySummary[];
  selectedReportYear: number;
  reportSummary: ReportSummary | null;
  reportYears: number[];
  activeLeaveType: LeaveType | null;
  toasts: ToastMessage[];
  notificationPermissionGranted: boolean;
};

type AppContextValue = {
  state: AppState;
  refreshAll: () => Promise<void>;
  refreshReport: (year?: number) => Promise<void>;
  refreshAuditLogs: () => Promise<void>;
  setMonthKey: (monthKey: string) => Promise<void>;
  setSelectedReportYear: (year: number) => Promise<void>;
  updateAppSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => Promise<void>;
  saveAppSettings: (settings: Partial<Settings>) => Promise<void>;
  pushToast: (type: ToastMessage["type"], message: string) => void;
  dismissToast: (id: string) => void;
  actions: {
    handlePunchIn: () => Promise<void>;
    handlePunchOut: () => Promise<void>;
    handleBreakToggle: () => Promise<void>;
    handleCreateManualSession: typeof createManualSession;
    handleUpdateSession: typeof updateSession;
    handleDeleteSession: (sessionId: number) => Promise<void>;
    handleSetPrimarySession: (date: string, sessionId: number) => Promise<void>;
    handleApplyOvertime: typeof applyOvertime;
    handleMarkPaidLeave: (date: string, leaveType: LeaveType) => Promise<void>;
    handleUnmarkPaidLeave: (date: string) => Promise<void>;
    handleMarkWorkFromHome: (date: string) => Promise<void>;
    handleUnmarkWorkFromHome: (date: string) => Promise<void>;
    handleSaveDayNote: (date: string, note: string) => Promise<void>;
  };
};

const initialMonthKey = getMonthKey();
const initialReportYear = Number(getTodayDateKey().slice(0, 4));

const AppContext = createContext<AppContextValue | null>(null);

type Action =
  | { type: "SET_LOADING"; payload: boolean }
  | { type: "SET_READY"; payload: boolean }
  | { type: "SET_SETTINGS"; payload: Settings }
  | { type: "SET_SESSIONS"; payload: SessionWithBreaks[] }
  | { type: "SET_ACTIVE_SESSION"; payload: SessionWithBreaks | null }
  | { type: "SET_AUDIT_LOGS"; payload: AuditLogRecord[] }
  | { type: "SET_MONTH_KEY"; payload: string }
  | { type: "SET_ACTIVE_LEAVE_TYPE"; payload: LeaveType | null }
  | { type: "SET_DAY_SUMMARIES"; payload: DaySummary[] }
  | { type: "SET_REPORT_YEAR"; payload: number }
  | { type: "SET_REPORT_SUMMARY"; payload: ReportSummary | null }
  | { type: "SET_REPORT_YEARS"; payload: number[] }
  | { type: "ADD_TOAST"; payload: ToastMessage }
  | { type: "DISMISS_TOAST"; payload: string }
  | { type: "SET_NOTIFICATION_PERMISSION"; payload: boolean };

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case "SET_LOADING":
      return { ...state, loading: action.payload };
    case "SET_READY":
      return { ...state, ready: action.payload };
    case "SET_SETTINGS":
      return { ...state, settings: action.payload };
    case "SET_SESSIONS":
      return { ...state, sessions: action.payload };
    case "SET_ACTIVE_SESSION":
      return { ...state, activeSession: action.payload };
    case "SET_AUDIT_LOGS":
      return { ...state, auditLogs: action.payload };
    case "SET_MONTH_KEY":
      return { ...state, monthKey: action.payload };
    case "SET_ACTIVE_LEAVE_TYPE":
      return { ...state, activeLeaveType: action.payload };
    case "SET_DAY_SUMMARIES":
      return { ...state, daySummaries: action.payload };
    case "SET_REPORT_YEAR":
      return { ...state, selectedReportYear: action.payload };
    case "SET_REPORT_SUMMARY":
      return { ...state, reportSummary: action.payload };
    case "SET_REPORT_YEARS":
      return { ...state, reportYears: action.payload };
    case "ADD_TOAST":
      return { ...state, toasts: [...state.toasts, action.payload] };
    case "DISMISS_TOAST":
      return { ...state, toasts: state.toasts.filter((toast) => toast.id !== action.payload) };
    case "SET_NOTIFICATION_PERMISSION":
      return { ...state, notificationPermissionGranted: action.payload };
    default:
      return state;
  }
}

const initialState: AppState = {
  ready: false,
  loading: false,
  settings: defaultSettings(),
  sessions: [],
  activeSession: null,
  auditLogs: [],
  monthKey: initialMonthKey,
  daySummaries: [],
  selectedReportYear: initialReportYear,
  reportSummary: null,
  reportYears: [initialReportYear],
  activeLeaveType: null,
  toasts: [],
  notificationPermissionGranted: false,
};

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const latestMonthRequestRef = useRef(initialMonthKey);
  const monthRequestIdRef = useRef(0);
  const latestReportRequestRef = useRef(0);
  const auditRequestIdRef = useRef(0);
  const reportRequestedRef = useRef(false);
  const auditRequestedRef = useRef(false);
  const refreshInFlightRef = useRef<Promise<void> | null>(null);
  const refreshQueuedRef = useRef(false);
  const monthKeyRef = useRef(state.monthKey);
  const reportYearRef = useRef(state.selectedReportYear);
  monthKeyRef.current = state.monthKey;
  reportYearRef.current = state.selectedReportYear;

  const pushToast = useCallback((type: ToastMessage["type"], message: string) => {
    const id = `${Date.now()}-${Math.random()}`;
    dispatch({ type: "ADD_TOAST", payload: { id, type, message } });
  }, []);

  const dismissToast = useCallback((id: string) => {
    dispatch({ type: "DISMISS_TOAST", payload: id });
  }, []);

  const loadMonth = useCallback(async (monthKey: string, preloadedSettings?: Settings) => {
    latestMonthRequestRef.current = monthKey;
    const requestId = ++monthRequestIdRef.current;
    const { summaries, sessions } = await getMonthData(monthKey, preloadedSettings);
    if (latestMonthRequestRef.current === monthKey && requestId === monthRequestIdRef.current) {
      dispatch({ type: "SET_DAY_SUMMARIES", payload: summaries });
      dispatch({ type: "SET_SESSIONS", payload: sessions });
    }
  }, []);

  const loadReport = useCallback(async (year: number, preloadedSettings?: Settings, includeYears = true) => {
    reportYearRef.current = year;
    const requestId = ++latestReportRequestRef.current;
    const [summary, years] = await Promise.all([
      getReportSummary(year, preloadedSettings),
      includeYears ? getYearsWithSessions() : Promise.resolve(null),
    ]);
    if (requestId === latestReportRequestRef.current && year === reportYearRef.current) {
      dispatch({ type: "SET_REPORT_SUMMARY", payload: summary });
    }
    if (years && requestId === latestReportRequestRef.current) {
      dispatch({ type: "SET_REPORT_YEARS", payload: years });
    }
  }, []);

  const refreshReport = useCallback(async (year = reportYearRef.current) => {
    reportRequestedRef.current = true;
    reportYearRef.current = year;
    try {
      await loadReport(year);
    } catch (error) {
      pushToast("error", error instanceof Error ? error.message : "Unable to load the report.");
    }
  }, [loadReport, pushToast]);

  const refreshAuditLogs = useCallback(async () => {
    auditRequestedRef.current = true;
    const requestId = ++auditRequestIdRef.current;
    try {
      const logs = await listAuditLogs();
      if (requestId === auditRequestIdRef.current) {
        dispatch({ type: "SET_AUDIT_LOGS", payload: logs });
      }
    } catch (error) {
      pushToast("error", error instanceof Error ? error.message : "Unable to load audit history.");
    }
  }, [pushToast]);

  const refreshAll = useCallback(async () => {
    if (refreshInFlightRef.current) {
      refreshQueuedRef.current = true;
      await refreshInFlightRef.current;
      return;
    }
    const refreshPromise = (async () => {
      do {
        refreshQueuedRef.current = false;
        dispatch({ type: "SET_LOADING", payload: true });
        try {
          const recovered = await recoverActiveSessionIfNeeded();
          if (recovered.autoClosed) {
            pushToast("info", "An open session was auto-closed at Work End Time.");
          }
          const [settings, activeSession, todayLeave] = await Promise.all([
            getSettings(),
            getActiveSession(),
            getPaidLeaveByDate(getTodayDateKey(new Date())),
          ]);
          dispatch({ type: "SET_SETTINGS", payload: settings });
          dispatch({ type: "SET_ACTIVE_SESSION", payload: activeSession });
          dispatch({ type: "SET_ACTIVE_LEAVE_TYPE", payload: todayLeave?.leave_type as LeaveType ?? null });
          const followUps: Promise<unknown>[] = [loadMonth(monthKeyRef.current, settings)];
          if (reportRequestedRef.current) followUps.push(loadReport(reportYearRef.current, settings));
          if (auditRequestedRef.current) followUps.push(refreshAuditLogs());
          await Promise.all(followUps);
        } catch (error) {
          pushToast("error", error instanceof Error ? error.message : "Something went wrong.");
        } finally {
          dispatch({ type: "SET_LOADING", payload: false });
          dispatch({ type: "SET_READY", payload: true });
        }
      } while (refreshQueuedRef.current);
    })();
    refreshInFlightRef.current = refreshPromise;
    try {
      await refreshPromise;
    } finally {
      if (refreshInFlightRef.current === refreshPromise) refreshInFlightRef.current = null;
    }
  }, [loadMonth, loadReport, pushToast, refreshAuditLogs]);

  useEffect(() => {
    InteractionManager.runAfterInteractions(() => {
      void (async () => {
        await refreshAll();
      })();
    });
  }, [refreshAll]);

  useEffect(() => {
    const handleActiveSessionCheck = async () => {
      const recovered = await recoverActiveSessionIfNeeded();
      if (recovered.autoClosed) {
        pushToast("info", "An open session was auto-closed at Work End Time.");
        await refreshAll();
      }
    };

    const subscription = RNAppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        void handleActiveSessionCheck();
      }
    });

    return () => {
      subscription.remove();
    };
  }, [pushToast, refreshAll]);

  useEffect(() => {
    if (!state.activeSession) {
      return;
    }

    const workEnd = toDateTimeOnDate(state.activeSession.date, state.settings.workEndTime);
    const punchedInAfterWorkEnd = Boolean(
      state.activeSession.punch_in
      && parseLocalDateTime(state.activeSession.punch_in).getTime() >= workEnd.getTime(),
    );
    const nextTriggerTime = punchedInAfterWorkEnd && getTodayDateKey(new Date()) === state.activeSession.date
      ? new Date(`${state.activeSession.date}T00:00:00`).getTime() + 24 * 3600 * 1000
      : workEnd.getTime();
    const msUntilTrigger = nextTriggerTime - Date.now();

    const timer = setTimeout(() => {
      void (async () => {
        const recovered = await recoverActiveSessionIfNeeded();
        if (recovered.autoClosed) {
          pushToast("info", "An open session was auto-closed at Work End Time.");
          await refreshAll();
        }
      })();
    }, Math.max(1000, msUntilTrigger));

    return () => {
      clearTimeout(timer);
    };
  }, [pushToast, refreshAll, state.activeSession, state.settings.workEndTime]);

  const syncNotificationsForActiveSession = useCallback(async (requestPermission = false) => {
    await cancelAllLockInNotifications();
    const active = await getActiveSession();
    if (!active) {
      return;
    }
    const [latestSettings, dateLeave] = await Promise.all([
      getSettings(),
      getPaidLeaveByDate(active.date),
    ]);
    const leaveType = dateLeave?.leave_type;
    const isHalfDayMorning = isHalfDayMorningLeaveType(leaveType);
    const isHalfDay = isHalfDayLeaveType(leaveType);
    const isOnBreak = active.breaks.some((item) => !item.break_out);
    const breakUsedSec = getBreakAllowanceUsedSec({
      date: active.date,
      punchIn: active.punch_in,
      breaks: active.breaks,
      settings: latestSettings,
      sessionEndFallback: null,
      isHalfDayMorning,
    });
    let permissionGranted = state.notificationPermissionGranted || await getNotificationPermissionStatus();
    if (!permissionGranted && requestPermission) {
      permissionGranted = await requestNotificationPermissions();
      dispatch({ type: "SET_NOTIFICATION_PERMISSION", payload: permissionGranted });
    }
    if (permissionGranted) {
      await scheduleAutoPunchOutNotification(active.date, latestSettings);
      if (isOnBreak) {
        await scheduleBreakWarningNotification({
          breakUsedSec,
          date: active.date,
          settings: latestSettings,
          isHalfDay,
        });
      }
    } else if (!permissionGranted && requestPermission) {
      pushToast("info", "Notifications are off, so Lock-In will use in-app reminders.");
    }
  }, [pushToast, state.notificationPermissionGranted]);

  const wrapMutation = useCallback(
    async (job: () => Promise<void>, successMessage?: string, requestNotificationPermission = false) => {
      dispatch({ type: "SET_LOADING", payload: true });
      try {
        await job();
        await refreshAll();
        await syncNotificationsForActiveSession(requestNotificationPermission);
        if (successMessage) {
          pushToast("success", successMessage);
        }
      } catch (error) {
        pushToast("error", error instanceof Error ? error.message : "Unable to complete that action.");
      } finally {
        dispatch({ type: "SET_LOADING", payload: false });
      }
    },
    [pushToast, refreshAll, syncNotificationsForActiveSession],
  );

  const updateAppSetting = useCallback(
    async <K extends keyof Settings>(key: K, value: Settings[K]) => {
      await wrapMutation(async () => {
        await updateSetting(key, value);
      }, "Setting saved.");
    },
    [wrapMutation],
  );

  const saveAppSettings = useCallback(
    async (settings: Partial<Settings>) => {
      await wrapMutation(async () => {
        await updateSettings(settings);
      }, "Settings saved.");
    },
    [wrapMutation],
  );

  const actions = useMemo(
    () => ({
      handlePunchIn: async () =>
        wrapMutation(async () => {
          await punchIn();
        }, "Session started.", true),
      handlePunchOut: async () =>
        wrapMutation(async () => {
          await punchOut();
        }, "Session closed."),
      handleBreakToggle: async () =>
        wrapMutation(async () => {
          const active = await getActiveSession();
          const onBreak = active?.breaks.some((item) => !item.break_out);
          if (onBreak) {
            await breakOut();
          } else {
            await breakIn();
          }
        }, "Break status updated."),
      handleCreateManualSession: async (...args: Parameters<typeof createManualSession>) =>
        wrapMutation(async () => {
          await createManualSession(...args);
        }, "Manual session created."),
      handleUpdateSession: async (...args: Parameters<typeof updateSession>) =>
        wrapMutation(async () => {
          await updateSession(...args);
        }, "Session updated."),
      handleDeleteSession: async (sessionId: number) =>
        wrapMutation(async () => {
          await deleteSession(sessionId);
        }, "Session deleted."),
      handleSetPrimarySession: async (date: string, sessionId: number) =>
        wrapMutation(async () => {
          await setPrimarySession(date, sessionId);
        }, "Primary session updated."),
      handleApplyOvertime: async (...args: Parameters<typeof applyOvertime>) =>
        wrapMutation(async () => {
          await applyOvertime(...args);
        }, "Overtime applied."),
      handleMarkPaidLeave: async (date: string, leaveType: LeaveType) =>
        wrapMutation(async () => {
          await markDateAsPaidLeaveWithType(date, leaveType);
        }, `Marked as ${leaveType} leave.`),
      handleUnmarkPaidLeave: async (date: string) =>
        wrapMutation(async () => {
          await unmarkDateAsPaidLeave(date);
        }, "Paid leave removed."),
      handleMarkWorkFromHome: async (date: string) =>
        wrapMutation(async () => {
          await markDateAsWorkFromHome(date);
        }, "Marked as work from home."),
      handleUnmarkWorkFromHome: async (date: string) =>
        wrapMutation(async () => {
          await unmarkDateAsWorkFromHome(date);
        }, "Work from home removed."),
      handleSaveDayNote: async (date: string, note: string) =>
        wrapMutation(async () => {
          await saveDayNote(date, note);
        }, note.trim() ? "Note saved." : "Note removed."),
    }),
    [wrapMutation],
  );

  const setMonthKey = useCallback(
    async (monthKey: string) => {
      const prevYear = reportYearRef.current;
      dispatch({ type: "SET_MONTH_KEY", payload: monthKey });
      const reportYear = Number(monthKey.slice(0, 4));
      if (reportYear !== prevYear) {
        dispatch({ type: "SET_REPORT_YEAR", payload: reportYear });
        reportRequestedRef.current = true;
        await Promise.all([loadMonth(monthKey), loadReport(reportYear, undefined, false)]);
      } else {
        await loadMonth(monthKey);
      }
    },
    [loadMonth, loadReport],
  );

  const setSelectedReportYear = useCallback(
    async (year: number) => {
      dispatch({ type: "SET_REPORT_YEAR", payload: year });
      reportRequestedRef.current = true;
      await loadReport(year, undefined, false);
    },
    [loadReport],
  );

  const contextValue = useMemo<AppContextValue>(
    () => ({
      state,
      refreshAll,
      refreshReport,
      refreshAuditLogs,
      setMonthKey,
      setSelectedReportYear,
      updateAppSetting,
      saveAppSettings,
      pushToast,
      dismissToast,
      actions,
    }),
    [
      actions,
      dismissToast,
      pushToast,
      refreshAll,
      refreshReport,
      refreshAuditLogs,
      saveAppSettings,
      setMonthKey,
      setSelectedReportYear,
      state,
      updateAppSetting,
    ],
  );

  return (
    <AppContext.Provider value={contextValue}>
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useAppContext must be used within AppProvider.");
  }
  return context;
}
