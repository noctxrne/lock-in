import { LeaveType } from "@/types";

export function getLeaveTypeLabel(leaveType: LeaveType) {
  switch (leaveType) {
    case "casual":
      return "Casual Leave";
    case "sick":
      return "Sick Leave";
    case "half_day":
      return "Half Day";
    case "half_day_morning":
      return "Half Day (Morning Off)";
    case "half_day_afternoon":
      return "Half Day (Afternoon Off)";
    case "paid":
      return "Normal Paid Leave";
    case "lop":
      return "Loss of Pay";
    default:
      return "Leave";
  }
}

export function getLeaveTypeShortLabel(leaveType: LeaveType) {
  switch (leaveType) {
    case "casual":
      return "CL";
    case "sick":
      return "SL";
    case "half_day":
    case "half_day_morning":
    case "half_day_afternoon":
      return "HD";
    case "paid":
      return "PL";
    case "lop":
      return "LOP";
    default:
      return "LV";
  }
}

export function getLeaveTypeColor(leaveType: LeaveType) {
  switch (leaveType) {
    case "casual":
      return "#5B21B6";
    case "sick":
      return "#A78BFA";
    case "half_day":
    case "half_day_morning":
    case "half_day_afternoon":
      return "#8B5CF6";
    case "paid":
      return "#C084FC";
    case "lop":
      return "#E11D48";
    default:
      return "#A78BFA";
  }
}

export function getLeaveTypeTint(leaveType: LeaveType, darkMode: boolean) {
  switch (leaveType) {
    case "casual":
      return darkMode ? "rgba(91, 33, 182, 0.22)" : "rgba(91, 33, 182, 0.12)";
    case "sick":
      return darkMode ? "rgba(167, 139, 250, 0.20)" : "rgba(167, 139, 250, 0.14)";
    case "half_day":
    case "half_day_morning":
    case "half_day_afternoon":
      return darkMode ? "rgba(139, 92, 246, 0.20)" : "rgba(139, 92, 246, 0.12)";
    case "paid":
      return darkMode ? "rgba(192, 132, 252, 0.20)" : "rgba(192, 132, 252, 0.12)";
    case "lop":
      return darkMode ? "rgba(225, 29, 72, 0.22)" : "rgba(225, 29, 72, 0.12)";
    default:
      return "transparent";
  }
}

const VALID_LEAVE_TYPES: ReadonlySet<LeaveType> = new Set([
  "casual",
  "sick",
  "half_day",
  "half_day_morning",
  "half_day_afternoon",
  "paid",
  "lop",
]);

export function isValidLeaveType(value: unknown): value is LeaveType {
  return typeof value === "string" && VALID_LEAVE_TYPES.has(value as LeaveType);
}

export function isHalfDayLeaveType(leaveType: string | null | undefined): boolean {
  return leaveType === "half_day" || leaveType === "half_day_morning" || leaveType === "half_day_afternoon";
}

export function getLeaveCreditedWorkSec(leaveType: LeaveType, requiredWorkSec: number) {
  if (isHalfDayLeaveType(leaveType)) {
    return Math.floor(requiredWorkSec / 2);
  }
  return 0;
}

export function getCasualLeaveUsage(leaveType: LeaveType) {
  return leaveType === "casual" ? 1 : isHalfDayLeaveType(leaveType) ? 0.5 : 0;
}

export function getSickLeaveUsage(leaveType: LeaveType) {
  return leaveType === "sick" ? 1 : 0;
}

export function formatLeaveAmount(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}
