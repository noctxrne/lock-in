import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { AppState as RNAppState, InteractionManager, Platform, useColorScheme } from "react-native";
import * as FileSystem from "expo-file-system/legacy";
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
  getDaySummaries,
  getReportSummary,
  getSessionsByMonth,
  getYearsWithSessions,
  markDateAsPaidLeaveWithType,
  punchIn,
  punchOut,
  recoverActiveSessionIfNeeded,
  setPrimarySession,
  unmarkDateAsPaidLeave,
  updateSession,
} from "@/db/sessions";
import { AuditLogRecord, DaySummary, LeaveType, ReportSummary, SessionWithBreaks, Settings, ToastMessage } from "@/types";
import { getMonthKey, getTodayDateKey, parseLocalDateTime, toDateTimeOnDate } from "@/utils/formatters";
import {
  cancelAllLockInNotifications,
  requestNotificationPermissions,
  scheduleAutoPunchOutNotification,
  scheduleBreakWarningNotification,
} from "@/utils/notifications";
import { defaultSettings, getBreakAllowanceUsedSec } from "@/utils/timeCalculations";

export type ThemeMode = "system" | "light" | "dark";

const THEME_STORAGE_KEY = "lockin.themeMode";
const THEME_FILE_NAME = "lockin-theme-mode.json";

async function loadSavedThemeMode(): Promise<ThemeMode> {
  try {
    if (Platform.OS === "web" && typeof window !== "undefined" && window.localStorage) {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === "system" || saved === "light" || saved === "dark") {
        return saved;
      }
      return "system";
    }
    const baseDir = FileSystem.documentDirectory ?? FileSystem.cacheDirectory;
    if (!baseDir) {
      return "system";
    }
    const uri = `${baseDir}${THEME_FILE_NAME}`;
    const info = await FileSystem.getInfoAsync(uri);
    if (!info.exists) {
      return "system";
    }
    const raw = await FileSystem.readAsStringAsync(uri);
    const parsed = JSON.parse(raw) as { themeMode?: string };
    if (parsed.themeMode === "system" || parsed.themeMode === "light" || parsed.themeMode === "dark") {
      return parsed.themeMode;
    }
  } catch {
    // Fallback cleanly to system theme
  }
  return "system";
}

async function persistThemeMode(mode: ThemeMode): Promise<void> {
  try {
    if (Platform.OS === "web" && typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(THEME_STORAGE_KEY, mode);
      return;
    }
    const baseDir = FileSystem.documentDirectory ?? FileSystem.cacheDirectory;
    if (!baseDir) {
      return;
    }
    await FileSystem.writeAsStringAsync(`${baseDir}${THEME_FILE_NAME}`, JSON.stringify({ themeMode: mode }));
  } catch {
    // Non-fatal persistence error
  }
}

type AppState = {
  ready: boolean;
  loading: boolean;
  settings: Settings;
  themeMode: ThemeMode;
  resolvedDarkMode: boolean;
  sessions: SessionWithBreaks[];
  activeSession: SessionWithBreaks | null;
  auditLogs: AuditLogRecord[];
  lastSeenAuditId: number | null;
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
  setMonthKey: (monthKey: string) => Promise<void>;
  setSelectedReportYear: (year: number) => Promise<void>;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
  markActivitySeen: () => void;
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
  | { type: "SET_THEME_MODE"; payload: ThemeMode }
  | { type: "SET_SESSIONS"; payload: SessionWithBreaks[] }
  | { type: "SET_ACTIVE_SESSION"; payload: SessionWithBreaks | null }
  | { type: "SET_AUDIT_LOGS"; payload: AuditLogRecord[] }
  | { type: "SET_LAST_SEEN_AUDIT_ID"; payload: number | null }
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
    case "SET_THEME_MODE":
      return { ...state, themeMode: action.payload };
    case "SET_SESSIONS":
      return { ...state, sessions: action.payload };
    case "SET_ACTIVE_SESSION":
      return { ...state, activeSession: action.payload };
    case "SET_AUDIT_LOGS":
      return {
        ...state,
        auditLogs: action.payload,
        lastSeenAuditId:
          state.lastSeenAuditId === null && action.payload.length > 0
            ? action.payload[0].id
            : state.lastSeenAuditId,
      };
    case "SET_LAST_SEEN_AUDIT_ID":
      return { ...state, lastSeenAuditId: action.payload };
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
      return { ...state, toasts: [action.payload] };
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
  themeMode: "system",
  resolvedDarkMode: false,
  sessions: [],
  activeSession: null,
  auditLogs: [],
  lastSeenAuditId: null,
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
  const systemScheme = useColorScheme();
  const [webPrefersDark, setWebPrefersDark] = useState<boolean>(() => {
    if (Platform.OS === "web" && typeof window !== "undefined" && typeof window.matchMedia === "function") {
      return window.matchMedia("(prefers-color-scheme: dark)").matches;
    }
    return false;
  });
  const latestMonthRequestRef = useRef(initialMonthKey);

  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setWebPrefersDark(mq.matches);
    const handler = (event: MediaQueryListEvent) => setWebPrefersDark(event.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  useEffect(() => {
    void loadSavedThemeMode().then((mode) => {
      dispatch({ type: "SET_THEME_MODE", payload: mode });
    });
  }, []);

  const systemIsDark = Platform.OS === "web" ? webPrefersDark : systemScheme === "dark";
  const resolvedDarkMode =
    state.themeMode === "system" ? systemIsDark : state.themeMode === "dark";

  const pushToast = useCallback((type: ToastMessage["type"], message: string) => {
    const id = `${Date.now()}-${Math.random()}`;
    dispatch({ type: "ADD_TOAST", payload: { id, type, message } });
  }, []);

  const dismissToast = useCallback((id: string) => {
    dispatch({ type: "DISMISS_TOAST", payload: id });
  }, []);

  const markActivitySeen = useCallback(() => {
    const topId = state.auditLogs[0]?.id ?? 0;
    dispatch({ type: "SET_LAST_SEEN_AUDIT_ID", payload: topId });
  }, [state.auditLogs]);

  const loadMonth = useCallback(async (monthKey: string) => {
    latestMonthRequestRef.current = monthKey;
    const [summary, sessions] = await Promise.all([
      getDaySummaries(monthKey),
      getSessionsByMonth(monthKey),
    ]);
    if (latestMonthRequestRef.current === monthKey) {
      dispatch({ type: "SET_DAY_SUMMARIES", payload: summary });
      dispatch({ type: "SET_SESSIONS", payload: sessions });
    }
  }, []);

  const monthKeyRef = useRef(state.monthKey);
  const reportYearRef = useRef(state.selectedReportYear);
  monthKeyRef.current = state.monthKey;
  reportYearRef.current = state.selectedReportYear;
  const [isForeground, setIsForeground] = useState(() => RNAppState.currentState === "active");

  const loadReport = useCallback(async (year: number) => {
    const [summary, years] = await Promise.all([getReportSummary(year), getYearsWithSessions()]);
    dispatch({ type: "SET_REPORT_SUMMARY", payload: summary });
    dispatch({ type: "SET_REPORT_YEARS", payload: years });
  }, []);

  const refreshAll = useCallback(async () => {
    dispatch({ type: "SET_LOADING", payload: true });
    try {
      const recovered = await recoverActiveSessionIfNeeded();
      if (recovered.autoClosed) {
        pushToast("info", "An open session was auto-closed at work end.");
      }

      const monthKey = monthKeyRef.current;
      const reportYear = reportYearRef.current;

      const [settings, activeSession, auditLogs, todayLeave] = await Promise.all([
        getSettings(),
        getActiveSession(),
        listAuditLogs(200),
        getPaidLeaveByDate(getTodayDateKey(new Date())),
      ]);

      dispatch({ type: "SET_SETTINGS", payload: settings });
      dispatch({ type: "SET_ACTIVE_SESSION", payload: activeSession });
      dispatch({ type: "SET_AUDIT_LOGS", payload: auditLogs });
      dispatch({ type: "SET_ACTIVE_LEAVE_TYPE", payload: (todayLeave?.leave_type as LeaveType) ?? null });

      await Promise.all([loadMonth(monthKey), loadReport(reportYear)]);
    } catch (error) {
      pushToast("error", error instanceof Error ? error.message : "Something went wrong.");
    } finally {
      dispatch({ type: "SET_LOADING", payload: false });
      dispatch({ type: "SET_READY", payload: true });
    }
  }, [loadMonth, loadReport, pushToast]);

  useEffect(() => {
    const task = InteractionManager.runAfterInteractions(() => {
      void (async () => {
        const granted = await requestNotificationPermissions();
        dispatch({ type: "SET_NOTIFICATION_PERMISSION", payload: granted });
        await refreshAll();
      })();
    });
    return () => {
      task.cancel();
    };
  }, [refreshAll]);

  useEffect(() => {
    const handleActiveSessionCheck = async () => {
      const recovered = await recoverActiveSessionIfNeeded();
      if (recovered.autoClosed) {
        pushToast("info", "An open session was auto-closed at work end.");
        await refreshAll();
      }
    };

    const subscription = RNAppState.addEventListener("change", (nextState) => {
      const active = nextState === "active";
      setIsForeground(active);
      if (active) {
        void handleActiveSessionCheck();
      }
    });

    return () => {
      subscription.remove();
    };
  }, [pushToast, refreshAll]);

  useEffect(() => {
    if (!state.activeSession || !isForeground) {
      return;
    }

    const workEnd = toDateTimeOnDate(state.activeSession.date, state.settings.workEndTime);
    const punchInAt = state.activeSession.punch_in ? parseLocalDateTime(state.activeSession.punch_in) : null;
    if (
      punchInAt
      && punchInAt.getTime() >= workEnd.getTime()
      && getTodayDateKey() === state.activeSession.date
    ) {
      return;
    }
    const msUntilEnd = workEnd.getTime() - Date.now();

    const timer = setTimeout(() => {
      void (async () => {
        const recovered = await recoverActiveSessionIfNeeded();
        if (recovered.autoClosed) {
          pushToast("info", "An open session was auto-closed at work end.");
          await refreshAll();
        }
      })();
    }, Math.max(1000, msUntilEnd));

    return () => {
      clearTimeout(timer);
    };
  }, [isForeground, pushToast, refreshAll, state.activeSession, state.settings.workEndTime]);

  const syncNotificationsForActiveSession = useCallback(async () => {
    await cancelAllLockInNotifications();
    const active = await getActiveSession();
    if (!active) {
      return;
    }
    const breakUsedSec = getBreakAllowanceUsedSec({
      date: active.date,
      punchIn: active.punch_in,
      breaks: active.breaks,
      settings: state.settings,
      sessionEndFallback: null,
      isHalfDayMorning: state.activeLeaveType === "half_day_morning",
    });
    const isHalfDay = state.activeLeaveType === "half_day" || state.activeLeaveType === "half_day_morning" || state.activeLeaveType === "half_day_afternoon";
    if (state.notificationPermissionGranted) {
      await scheduleAutoPunchOutNotification(active.date, state.settings);
      await scheduleBreakWarningNotification({
        breakUsedSec,
        date: active.date,
        settings: state.settings,
        isHalfDay,
      });
    } else {
      pushToast("info", "Notifications are off, so Lock-In will use in-app reminders.");
    }
  }, [pushToast, state.activeLeaveType, state.notificationPermissionGranted, state.settings]);

  const wrapMutation = useCallback(
    async (job: () => Promise<void>, successMessage?: string) => {
      dispatch({ type: "SET_LOADING", payload: true });
      try {
        await job();
        await refreshAll();
        await syncNotificationsForActiveSession();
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

  const setThemeMode = useCallback(
    async (mode: ThemeMode) => {
      dispatch({ type: "SET_THEME_MODE", payload: mode });
      await persistThemeMode(mode);
      const nextDark = mode === "system" ? systemIsDark : mode === "dark";
      await updateSetting("darkMode", nextDark);
      const updated = await getSettings();
      dispatch({ type: "SET_SETTINGS", payload: updated });
    },
    [systemIsDark],
  );

  const actions = useMemo(
    () => ({
      handlePunchIn: async () =>
        wrapMutation(async () => {
          await punchIn();
        }, "Punched in."),
      handlePunchOut: async () =>
        wrapMutation(async () => {
          await punchOut();
        }, "Punched out."),
      handleBreakToggle: async () =>
        wrapMutation(async () => {
          const active = await getActiveSession();
          const onBreak = active?.breaks.some((item) => !item.break_out);
          if (onBreak) {
            await breakOut();
          } else {
            await breakIn();
          }
        }, "Break updated."),
      handleCreateManualSession: async (...args: Parameters<typeof createManualSession>) =>
        wrapMutation(async () => {
          await createManualSession(...args);
        }, "Entry saved."),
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
        }, "Day type updated."),
      handleUnmarkPaidLeave: async (date: string) =>
        wrapMutation(async () => {
          await unmarkDateAsPaidLeave(date);
        }, "Day type cleared."),
      handleSaveDayNote: async (date: string, note: string) =>
        wrapMutation(async () => {
          await saveDayNote(date, note);
        }, note.trim() ? "Note saved." : "Note removed."),
    }),
    [wrapMutation],
  );

  const setMonthKey = useCallback(
    async (monthKey: string) => {
      dispatch({ type: "SET_MONTH_KEY", payload: monthKey });
      const reportYear = Number(monthKey.slice(0, 4));
      dispatch({ type: "SET_REPORT_YEAR", payload: reportYear });
      await Promise.all([loadMonth(monthKey), loadReport(reportYear)]);
    },
    [loadMonth, loadReport],
  );

  const setSelectedReportYear = useCallback(
    async (year: number) => {
      dispatch({ type: "SET_REPORT_YEAR", payload: year });
      await loadReport(year);
    },
    [loadReport],
  );

  const resolvedState = useMemo(
    () => ({
      ...state,
      resolvedDarkMode,
      settings: {
        ...state.settings,
        darkMode: resolvedDarkMode,
      },
    }),
    [resolvedDarkMode, state],
  );

  const contextValue = useMemo<AppContextValue>(
    () => ({
      state: resolvedState,
      refreshAll,
      setMonthKey,
      setSelectedReportYear,
      setThemeMode,
      markActivitySeen,
      updateAppSetting,
      saveAppSettings,
      pushToast,
      dismissToast,
      actions,
    }),
    [
      resolvedState,
      refreshAll,
      setMonthKey,
      setSelectedReportYear,
      setThemeMode,
      markActivitySeen,
      updateAppSetting,
      saveAppSettings,
      pushToast,
      dismissToast,
      actions,
    ],
  );

  return <AppContext.Provider value={contextValue}>{children}</AppContext.Provider>;
}

export function useAppContext() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useAppContext must be used within AppProvider.");
  }
  return context;
}
