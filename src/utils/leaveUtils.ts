import { LeaveType } from "@/types";
import { darkColors, lightColors } from "@/theme/tokens";

export function getLeaveTypeLabel(leaveType: LeaveType) {
  switch (leaveType) {
    case "casual":
      return "Casual leave";
    case "sick":
      return "Sick leave";
    case "half_day":
      return "Half day";
    case "half_day_morning":
      return "Half day (morning off)";
    case "half_day_afternoon":
      return "Half day (afternoon off)";
    case "paid":
      return "Paid leave";
    case "lop":
      return "Loss of pay";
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

export function getLeaveTypeTone(leaveType: LeaveType): "amber" | "blue" | "danger" {
  switch (leaveType) {
    case "paid":
      return "blue";
    case "lop":
      return "danger";
    case "casual":
    case "sick":
    case "half_day":
    case "half_day_morning":
    case "half_day_afternoon":
    default:
      return "amber";
  }
}

export function getLeaveTypeColor(leaveType: LeaveType, darkMode = false) {
  const palette = darkMode ? darkColors : lightColors;
  const tone = getLeaveTypeTone(leaveType);
  if (tone === "blue") {
    return palette.accentBlue;
  }
  if (tone === "danger") {
    return palette.danger;
  }
  return palette.accentAmber;
}

export function getLeaveTypeTint(leaveType: LeaveType, darkMode: boolean) {
  const palette = darkMode ? darkColors : lightColors;
  const tone = getLeaveTypeTone(leaveType);
  if (tone === "blue") {
    return palette.blueTint;
  }
  if (tone === "danger") {
    return palette.dangerTint;
  }
  return palette.amberTint;
}

export function getLeaveCreditedWorkSec(leaveType: LeaveType, requiredWorkSec: number) {
  if (leaveType === "half_day" || leaveType === "half_day_morning" || leaveType === "half_day_afternoon") {
    return Math.floor(requiredWorkSec / 2);
  }
  return 0;
}

export function getCasualLeaveUsage(leaveType: LeaveType) {
  return leaveType === "casual"
    ? 1
    : leaveType === "half_day" || leaveType === "half_day_morning" || leaveType === "half_day_afternoon"
      ? 0.5
      : 0;
}

export function getSickLeaveUsage(leaveType: LeaveType) {
  return leaveType === "sick" ? 1 : 0;
}

export function formatLeaveAmount(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}
