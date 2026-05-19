import { OvertimeOffsetRecord, SessionRecord } from "@/types";

export function calculateOvertimeBankSec(
  year: number,
  sessions: SessionRecord[],
  offsets: OvertimeOffsetRecord[],
) {
  const overtime = sessions
    .filter((session) => session.is_primary === 1 && Number(session.date.slice(0, 4)) === year)
    .reduce((sum, session) => sum + session.overtime_sec, 0);
  const applied = offsets
    .filter((offset) => offset.source_year === year)
    .reduce((sum, offset) => sum + offset.applied_seconds, 0);
  return Math.max(0, overtime - applied);
}

export function getOffsetAppliedForDate(offsets: OvertimeOffsetRecord[], date: string) {
  return offsets
    .filter((offset) => offset.target_date === date)
    .reduce((sum, offset) => sum + offset.applied_seconds, 0);
}
