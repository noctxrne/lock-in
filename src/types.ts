export type Settings = {
  workStartTime: string;
  workEndTime: string;
  requiredWorkHours: number;
  breakAllowanceMinutes: number;
  darkMode: boolean;
  breakWarningThresholdMinutes: number;
  annualCasualLeaveCount: number;
  annualSickLeaveCount: number;
  casualLeaveCarryOver: boolean;
  sickLeaveCarryOver: boolean;
};

export type LeaveType =
  | "casual"
  | "sick"
  | "half_day"
  | "half_day_morning"
  | "half_day_afternoon"
  | "half_day_sick_morning"
  | "half_day_sick_afternoon"
  | "paid"
  | "lop";

export type SessionRecord = {
  id: number;
  date: string;
  punch_in: string | null;
  punch_out: string | null;
  is_manual: number;
  is_auto_out: number;
  is_primary: number;
  settings_snapshot: string;
  working_hours_sec: number;
  overtime_sec: number;
  shortfall_sec: number;
  created_at: string;
  updated_at: string;
};

export type BreakRecord = {
  id: number;
  session_id: number;
  break_in: string;
  break_out: string | null;
  created_at: string;
  updated_at: string;
};

export type AuditLogRecord = {
  id: number;
  event_type: string;
  session_id: number | null;
  description: string;
  old_value: string | null;
  new_value: string | null;
  timestamp: string;
};

export type OvertimeOffsetRecord = {
  id: number;
  target_date: string;
  source_year: number;
  applied_seconds: number;
  note: string | null;
  created_at: string;
};

export type DayCreditRecord = {
  id: number;
  date: string;
  leave_type?: LeaveType;
  created_at: string;
};

export type DayNoteRecord = {
  id: number;
  date: string;
  note: string;
  created_at: string;
  updated_at: string;
};

export type SessionWithBreaks = SessionRecord & {
  breaks: BreakRecord[];
};

export type SessionCalculation = {
  workingHoursSec: number;
  overtimeSec: number;
  shortfallSec: number;
  breakDurationSec: number;
};

export type DaySummary = {
  date: string;
  primarySession?: SessionWithBreaks;
  sessions: SessionWithBreaks[];
  isPaidLeave: boolean;
  paidLeaveType: LeaveType | null;
  isWorkFromHome: boolean;
  note: DayNoteRecord | null;
  totalWorkingHoursSec: number;
  overtimeSec: number;
  shortfallSec: number;
  presentDaysInMonth: number;
  monthRunningTotalSec: number;
  offsetAppliedSec: number;
};

export type ReportMonth = {
  monthKey: string;
  monthLabel: string;
  daysWorked: number;
  totalWorkingHoursSec: number;
  overtimeSec: number;
  shortfallSec: number;
  netBalanceSec: number;
  casualLeaveUsed: number;
  sickLeaveUsed: number;
  lopDays: number;
};

export type ReportSummary = {
  year: number;
  totalWorkingHoursSec: number;
  totalDaysWorked: number;
  longestDayDate: string | null;
  longestDaySec: number;
  averageDailyHoursSec: number;
  casualLeaveUsed: number;
  sickLeaveUsed: number;
  months: ReportMonth[];
  shortfallDays: Array<{
    date: string;
    shortfallSec: number;
    offsetAppliedSec: number;
  }>;
};

export type ToastMessage = {
  id: string;
  type: "success" | "warning" | "error" | "info";
  message: string;
};
