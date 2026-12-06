import { useEffect, useMemo, useState } from "react";
import { useAppContext } from "@/context/AppContext";
import { useAppActive } from "@/hooks/useAppActive";
import {
  calculateBreakDurationSec,
  calculateLateArrivalSec,
  getBreakAllowanceUsedSec,
  getBreakRemainingSec,
  getRequiredPunchOutIso,
} from "@/utils/timeCalculations";
import { toIso } from "@/utils/formatters";

export function useSessionStats(currentDate?: Date) {
  const { state } = useAppContext();
  const isAppActive = useAppActive();
  const [internalNow, setInternalNow] = useState(() => new Date());

  useEffect(() => {
    if (currentDate || !isAppActive) {
      return;
    }
    setInternalNow(new Date());
    const interval = setInterval(() => {
      setInternalNow(new Date());
    }, 1000);
    return () => clearInterval(interval);
  }, [currentDate, isAppActive]);

  const now = currentDate ?? internalNow;
  const nowIso = useMemo(() => toIso(now), [now]);

  return useMemo(() => {
    const active = state.activeSession;
    const breakDurationSec = active ? calculateBreakDurationSec(active.breaks, nowIso) : 0;
    const isHalfDay = state.activeLeaveType === "half_day" || state.activeLeaveType === "half_day_morning" || state.activeLeaveType === "half_day_afternoon";
    const isHalfDayMorning = state.activeLeaveType === "half_day_morning";
    const lateArrivalSec = active ? calculateLateArrivalSec(active.date, active.punch_in, state.settings, isHalfDayMorning) : 0;
    const breakAllowanceUsedSec = active
      ? getBreakAllowanceUsedSec({
          date: active.date,
          punchIn: active.punch_in,
          breaks: active.breaks,
          settings: state.settings,
          sessionEndFallback: nowIso,
          isHalfDayMorning,
        })
      : 0;
    const requiredPunchOutIso = active
      ? getRequiredPunchOutIso({
          date: active.date,
          punchIn: active.punch_in,
          breaks: active.breaks,
          settings: state.settings,
          sessionEndFallback: nowIso,
          isHalfDay,
        })
      : null;
    const breakRemainingSec = getBreakRemainingSec(breakAllowanceUsedSec, state.settings, isHalfDay);
    return {
      active,
      breakAllowanceUsedSec,
      breakDurationSec,
      breakRemainingSec,
      lateArrivalSec,
      breakCount: active?.breaks.length ?? 0,
      isOnBreak: active?.breaks.some((item) => !item.break_out) ?? false,
      requiredPunchOutIso,
    };
  }, [nowIso, state.activeSession, state.settings, state.activeLeaveType]);
}
