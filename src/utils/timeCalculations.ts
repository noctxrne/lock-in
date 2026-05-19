import { BreakRecord, SessionCalculation, Settings } from "@/types";
import { getTodayDateKey, parseLocalDateTime, toDateTimeOnDate, toIso } from "./formatters";

export function defaultSettings(): Settings {
  return {
    workStartTime: "09:00",
    workEndTime: "18:00",
    requiredWorkHours: 8,
    breakAllowanceMinutes: 60,
    darkMode: false,
    breakWarningThresholdMinutes: 5,
    annualCasualLeaveCount: 0,
    annualSickLeaveCount: 0,
    casualLeaveCarryOver: true,
    sickLeaveCarryOver: true,
  };
}

export function calculateBreakDurationSec(
  breaks: Array<Pick<BreakRecord, "break_in" | "break_out">>,
  sessionEndFallback?: string | null,
) {
  return breaks.reduce((total, current) => {
    const end = current.break_out ?? sessionEndFallback;
    if (!end) {
      return total;
    }

    const diff = (parseLocalDateTime(end).getTime() - parseLocalDateTime(current.break_in).getTime()) / 1000;
    return total + Math.max(0, Math.floor(diff));
  }, 0);
}

export function calculateLateArrivalSec(
  date: string,
  punchIn: string | null,
  settings: Settings,
) {
  if (!punchIn) {
    return 0;
  }

  const workStart = toDateTimeOnDate(date, settings.workStartTime);
  const actualIn = parseLocalDateTime(punchIn);
  return Math.max(0, Math.floor((actualIn.getTime() - workStart.getTime()) / 1000));
}

export function getBreakAllowanceUsedSec({
  date,
  punchIn,
  breaks,
  settings,
  sessionEndFallback,
}: {
  date: string;
  punchIn: string | null;
  breaks: Array<Pick<BreakRecord, "break_in" | "break_out">>;
  settings: Settings;
  sessionEndFallback?: string | null;
}) {
  const breakDurationSec = calculateBreakDurationSec(breaks, sessionEndFallback);
  const lateArrivalSec = calculateLateArrivalSec(date, punchIn, settings);
  return breakDurationSec + lateArrivalSec;
}

export function getRequiredPunchOutIso({
  date,
  punchIn,
  breaks,
  settings,
  sessionEndFallback,
}: {
  date: string;
  punchIn: string | null;
  breaks: Array<Pick<BreakRecord, "break_in" | "break_out">>;
  settings: Settings;
  sessionEndFallback?: string | null;
}) {
  if (!punchIn) {
    return null;
  }

  const actualIn = parseLocalDateTime(punchIn);
  const workStart = toDateTimeOnDate(date, settings.workStartTime);
  const effectiveStart = new Date(Math.max(actualIn.getTime(), workStart.getTime()));
  const breakDurationSec = calculateBreakDurationSec(breaks, sessionEndFallback);
  const requiredSec = Math.round(settings.requiredWorkHours * 3600);
  return toIso(new Date(effectiveStart.getTime() + (requiredSec + breakDurationSec) * 1000));
}

export function calculateSessionMetrics({
  date,
  punchIn,
  punchOut,
  breaks,
  settings,
}: {
  date: string;
  punchIn: string;
  punchOut: string;
  breaks: Array<Pick<BreakRecord, "break_in" | "break_out">>;
  settings: Settings;
}): SessionCalculation {
  const workStart = toDateTimeOnDate(date, settings.workStartTime);
  const workEnd = toDateTimeOnDate(date, settings.workEndTime);
  const actualIn = parseLocalDateTime(punchIn);
  const actualOut = parseLocalDateTime(punchOut);
  const effectiveStart = new Date(Math.max(actualIn.getTime(), workStart.getTime()));
  const effectiveEnd = new Date(Math.min(actualOut.getTime(), workEnd.getTime()));

  const grossDurationSec = effectiveEnd > effectiveStart
    ? Math.floor((effectiveEnd.getTime() - effectiveStart.getTime()) / 1000)
    : 0;
  const breakDurationSec = calculateBreakDurationSec(breaks, punchOut);
  const workingHoursSec = Math.max(0, grossDurationSec - breakDurationSec);
  const requiredSec = Math.round(settings.requiredWorkHours * 3600);

  return {
    workingHoursSec,
    overtimeSec: Math.max(0, workingHoursSec - requiredSec),
    shortfallSec: Math.max(0, requiredSec - workingHoursSec),
    breakDurationSec,
  };
}

export function shouldAutoPunchOut(sessionDate: string, settings: Settings, now = new Date()) {
  const workEnd = toDateTimeOnDate(sessionDate, settings.workEndTime);
  return now.getTime() >= workEnd.getTime() || getTodayDateKey(now) > sessionDate;
}

export function getBreakRemainingSec(usedSec: number, settings: Settings) {
  return Math.max(0, settings.breakAllowanceMinutes * 60 - usedSec);
}

export function getBreakWarningTriggerSec(settings: Settings) {
  return Math.max(
    0,
    settings.breakAllowanceMinutes * 60 - settings.breakWarningThresholdMinutes * 60,
  );
}
