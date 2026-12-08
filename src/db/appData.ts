import { getDb, withTransaction } from "@/db/client";
import { getSettings, invalidateSettingsCache } from "@/db/settings";
import { AuditLogRecord, BreakRecord, LeaveType, OvertimeOffsetRecord, SessionRecord, Settings } from "@/types";
import { formatMonthYearLabel, toIso } from "@/utils/formatters";
import { isHalfDayLeaveType, isValidLeaveType } from "@/utils/leaveUtils";
import { calculateSessionMetrics, defaultSettings } from "@/utils/timeCalculations";

type ExportSession = {
  date: string;
  punchIn: string | null;
  punchOut: string | null;
  isManual: boolean;
  isAutoOut: boolean;
  isPrimary: boolean;
  settings: Settings;
  breaks: Array<{
    breakIn: string;
    breakOut: string | null;
  }>;
};

type ExportAuditLog = {
  eventType: string;
  sessionId: number | null;
  description: string;
  oldValue: string | null;
  newValue: string | null;
  timestamp: string;
};

export type AppDataPayload = {
  version: number;
  exportedAt: string;
  settings?: Settings;
  sessions: ExportSession[];
  paidLeaveDates: Array<{ date: string; leaveType: LeaveType }>;
  workFromHomeDates: string[];
  dayNotes: Array<{ date: string; note: string }>;
  overtimeOffsets: Array<{
    targetDate: string;
    sourceYear: number;
    appliedSeconds: number;
    note?: string | null;
  }>;
  auditLogs?: ExportAuditLog[];
};

function isValidDateKey(date: unknown): date is string {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return false;
  }
  const [year, month, day] = date.split("-").map(Number);
  const parsed = new Date(year, month - 1, day);
  return parsed.getFullYear() === year && parsed.getMonth() === month - 1 && parsed.getDate() === day;
}

function isValidTimeHHMM(value: unknown): value is string {
  return typeof value === "string" && /^([01]\d|2[0-3]):([0-5]\d)$/.test(value);
}

function toTimeMinutes(value: string) {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

function sanitizeSettings(raw: unknown, fallback: Settings = defaultSettings()): Settings {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return fallback;
  }
  const input = raw as Partial<Record<keyof Settings, unknown>>;
  const workStartTime = isValidTimeHHMM(input.workStartTime) ? input.workStartTime : fallback.workStartTime;
  const workEndTime =
    isValidTimeHHMM(input.workEndTime) && toTimeMinutes(input.workEndTime) > toTimeMinutes(workStartTime)
      ? input.workEndTime
      : toTimeMinutes(fallback.workEndTime) > toTimeMinutes(workStartTime)
        ? fallback.workEndTime
        : "23:59";
  const requiredWorkHours =
    typeof input.requiredWorkHours === "number" && Number.isFinite(input.requiredWorkHours) && input.requiredWorkHours > 0
      ? input.requiredWorkHours
      : fallback.requiredWorkHours;
  const breakAllowanceMinutes =
    typeof input.breakAllowanceMinutes === "number" && Number.isFinite(input.breakAllowanceMinutes) && input.breakAllowanceMinutes >= 0
      ? Math.floor(input.breakAllowanceMinutes)
      : fallback.breakAllowanceMinutes;
  const breakWarningThresholdMinutes =
    typeof input.breakWarningThresholdMinutes === "number"
    && Number.isFinite(input.breakWarningThresholdMinutes)
    && input.breakWarningThresholdMinutes >= 0
    && input.breakWarningThresholdMinutes <= breakAllowanceMinutes
      ? Math.floor(input.breakWarningThresholdMinutes)
      : Math.min(fallback.breakWarningThresholdMinutes, breakAllowanceMinutes);
  const annualCasualLeaveCount =
    typeof input.annualCasualLeaveCount === "number" && Number.isFinite(input.annualCasualLeaveCount) && input.annualCasualLeaveCount >= 0
      ? Math.floor(input.annualCasualLeaveCount)
      : fallback.annualCasualLeaveCount;
  const annualSickLeaveCount =
    typeof input.annualSickLeaveCount === "number" && Number.isFinite(input.annualSickLeaveCount) && input.annualSickLeaveCount >= 0
      ? Math.floor(input.annualSickLeaveCount)
      : fallback.annualSickLeaveCount;

  return {
    workStartTime,
    workEndTime,
    requiredWorkHours,
    breakAllowanceMinutes,
    darkMode: typeof input.darkMode === "boolean" ? input.darkMode : fallback.darkMode,
    breakWarningThresholdMinutes,
    annualCasualLeaveCount,
    annualSickLeaveCount,
    casualLeaveCarryOver:
      typeof input.casualLeaveCarryOver === "boolean" ? input.casualLeaveCarryOver : fallback.casualLeaveCarryOver,
    sickLeaveCarryOver:
      typeof input.sickLeaveCarryOver === "boolean" ? input.sickLeaveCarryOver : fallback.sickLeaveCarryOver,
  };
}

function safeParseSettings(value: string | null | undefined) {
  if (!value) {
    return defaultSettings();
  }
  try {
    return sanitizeSettings(JSON.parse(value));
  } catch {
    return defaultSettings();
  }
}

async function getBreaksBySessionId() {
  const db = await getDb();
  const breaks = await db.getAllAsync<BreakRecord>("SELECT * FROM breaks ORDER BY break_in ASC");
  const grouped = new Map<number, BreakRecord[]>();
  for (const item of breaks) {
    const current = grouped.get(item.session_id) ?? [];
    current.push(item);
    grouped.set(item.session_id, current);
  }
  return grouped;
}

export async function exportAppData(): Promise<string> {
  const db = await getDb();
  const settings = await getSettings();
  const [sessions, paidLeave, workFromHome, dayNotes, overtimeOffsets, auditLogs] = await Promise.all([
    db.getAllAsync<SessionRecord>("SELECT * FROM sessions ORDER BY date ASC, created_at ASC"),
    db.getAllAsync<{ date: string; leave_type?: LeaveType }>("SELECT date, leave_type FROM paid_leave_days ORDER BY date ASC"),
    db.getAllAsync<{ date: string }>("SELECT date FROM work_from_home_days ORDER BY date ASC"),
    db.getAllAsync<{ date: string; note: string }>("SELECT date, note FROM day_notes ORDER BY date ASC"),
    db.getAllAsync<OvertimeOffsetRecord>("SELECT * FROM overtime_offsets ORDER BY target_date ASC, created_at ASC"),
    db.getAllAsync<AuditLogRecord>("SELECT * FROM audit_log ORDER BY timestamp ASC, id ASC"),
  ]);
  const breaksBySessionId = await getBreaksBySessionId();

  const payload: AppDataPayload = {
    version: 1,
    exportedAt: toIso(new Date()),
    settings,
    sessions: sessions.map((session) => ({
      date: session.date,
      punchIn: session.punch_in,
      punchOut: session.punch_out,
      isManual: session.is_manual === 1,
      isAutoOut: session.is_auto_out === 1,
      isPrimary: session.is_primary === 1,
      settings: safeParseSettings(session.settings_snapshot),
      breaks: (breaksBySessionId.get(session.id) ?? []).map((item) => ({
        breakIn: item.break_in,
        breakOut: item.break_out,
      })),
    })),
    paidLeaveDates: paidLeave.map((item) => ({ date: item.date, leaveType: item.leave_type ?? "paid" })),
    workFromHomeDates: workFromHome.map((item) => item.date),
    dayNotes,
    overtimeOffsets: overtimeOffsets.map((item) => ({
      targetDate: item.target_date,
      sourceYear: item.source_year,
      appliedSeconds: item.applied_seconds,
      note: item.note,
    })),
    auditLogs: auditLogs.map((item) => ({
      eventType: item.event_type,
      sessionId: item.session_id,
      description: item.description,
      oldValue: item.old_value,
      newValue: item.new_value,
      timestamp: item.timestamp,
    })),
  };

  return JSON.stringify(payload);
}

function monthNameToNumber(name: string) {
  const months = [
    "january",
    "february",
    "march",
    "april",
    "may",
    "june",
    "july",
    "august",
    "september",
    "october",
    "november",
    "december",
  ];
  return months.indexOf(name.trim().toLowerCase()) + 1;
}

function normalizeTimeString(raw: string) {
  const compact = raw.replace(/\s+/g, "").toLowerCase();
  const match = compact.match(/^(\d{1,2}):(\d{2})(am|pm)?$/);
  if (!match) {
    throw new Error(`Could not read time "${raw}".`);
  }
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const meridiem = match[3];
  if (meridiem) {
    if (hours === 12) {
      hours = meridiem === "am" ? 0 : 12;
    } else if (meridiem === "pm") {
      hours += 12;
    }
  }
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function buildIso(date: string, rawTime: string) {
  return `${date}T${normalizeTimeString(rawTime)}:00`;
}

function parseLegacyTextImport(raw: string): AppDataPayload {
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  let currentYear: number | null = null;
  let currentMonth: number | null = null;
  const sessions: ExportSession[] = [];
  const paidLeaveDates: Array<{ date: string; leaveType: LeaveType }> = [];
  const workFromHomeDates: string[] = [];

  for (const line of lines) {
    const headingMatch = line.match(/^([A-Za-z]+)\s+(\d{4})$/);
    if (headingMatch) {
      currentMonth = monthNameToNumber(headingMatch[1]);
      currentYear = Number(headingMatch[2]);
      if (!currentMonth) {
        throw new Error(`Could not read month heading "${line}".`);
      }
      continue;
    }

    const dayLineMatch = line.match(/^(\d{1,2})\s*-\s*(.+)$/i);
    if (!dayLineMatch) {
      continue;
    }
    if (!currentMonth || !currentYear) {
      throw new Error(`Add a month heading before day entries. Could not place "${line}".`);
    }

    const day = Number(dayLineMatch[1]);
    const detail = dayLineMatch[2].trim();
    const date = `${currentYear}-${String(currentMonth).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

    if (/^paid leave$/i.test(detail)) {
      paidLeaveDates.push({ date, leaveType: "paid" });
      continue;
    }
    if (/^work from home$/i.test(detail)) {
      workFromHomeDates.push(date);
      continue;
    }

    const timeRangeMatch = detail.match(/^(.+?)\s+to\s+(.+?)(\s*\(.*\))?$/i);
    if (!timeRangeMatch) {
      throw new Error(`Could not read session details for ${formatMonthYearLabel(`${currentYear}-${String(currentMonth).padStart(2, "0")}`)} ${day}.`);
    }

    const breakMatches = [...detail.matchAll(/\(([^()]+)\)/g)];
    const breaks = breakMatches.map((match) => {
      const parts = match[1].split(/\s*[-,]\s*/);
      if (parts.length !== 2) {
        throw new Error(`Could not read break "${match[1]}".`);
      }
      return {
        breakIn: buildIso(date, parts[0]),
        breakOut: buildIso(date, parts[1]),
      };
    });

    const punchIn = buildIso(date, timeRangeMatch[1]);
    const punchOut = buildIso(date, timeRangeMatch[2]);
    sessions.push({
      date,
      punchIn,
      punchOut,
      isManual: false,
      isAutoOut: normalizeTimeString(timeRangeMatch[2]) === "18:00",
      isPrimary: true,
      settings: defaultSettings(),
      breaks,
    });
  }

  return {
    version: 1,
    exportedAt: toIso(new Date()),
    sessions,
    paidLeaveDates,
    workFromHomeDates,
    dayNotes: [],
    overtimeOffsets: [],
  };
}

export function normalizePayload(raw: string): AppDataPayload {
  try {
    const parsed = JSON.parse(raw) as Partial<AppDataPayload>;
    if (parsed && Array.isArray(parsed.sessions)) {
      const sanitizedTopSettings = parsed.settings ? sanitizeSettings(parsed.settings) : undefined;
      return {
        version: 1,
        exportedAt: typeof parsed.exportedAt === "string" ? parsed.exportedAt : toIso(new Date()),
        settings: sanitizedTopSettings,
        sessions: parsed.sessions
          .filter((session) => session && isValidDateKey(session.date))
          .map((session) => ({
            date: session.date,
            punchIn: typeof session.punchIn === "string" ? session.punchIn : null,
            punchOut: typeof session.punchOut === "string" ? session.punchOut : null,
            isManual: Boolean(session.isManual),
            isAutoOut: Boolean(session.isAutoOut),
            isPrimary: session.isPrimary !== false,
            settings: sanitizeSettings(session.settings, sanitizedTopSettings ?? defaultSettings()),
            breaks: Array.isArray(session.breaks)
              ? session.breaks
                  .filter((item) => item && typeof item.breakIn === "string")
                  .map((item) => ({
                    breakIn: item.breakIn,
                    breakOut: typeof item.breakOut === "string" ? item.breakOut : null,
                  }))
              : [],
          })),
        paidLeaveDates: Array.isArray(parsed.paidLeaveDates)
          ? parsed.paidLeaveDates
              .map((item) =>
                typeof item === "string"
                  ? { date: item, leaveType: "paid" as LeaveType }
                  : item && typeof item === "object"
                    ? {
                        date: typeof item.date === "string" ? item.date : "",
                        leaveType: isValidLeaveType(item.leaveType) ? item.leaveType : ("paid" as LeaveType),
                      }
                    : { date: "", leaveType: "paid" as LeaveType },
              )
              .filter((item) => isValidDateKey(item.date))
          : [],
        workFromHomeDates: Array.isArray(parsed.workFromHomeDates)
          ? parsed.workFromHomeDates.filter((date) => isValidDateKey(date))
          : [],
        dayNotes: Array.isArray(parsed.dayNotes)
          ? parsed.dayNotes
              .filter((item) => item && isValidDateKey(item.date) && typeof item.note === "string" && item.note.trim().length > 0)
              .map((item) => ({ date: item.date, note: item.note.trim() }))
          : [],
        overtimeOffsets: Array.isArray(parsed.overtimeOffsets)
          ? parsed.overtimeOffsets.filter(
              (item) =>
                item
                && isValidDateKey(item.targetDate)
                && typeof item.sourceYear === "number"
                && Number.isFinite(item.sourceYear)
                && typeof item.appliedSeconds === "number"
                && Number.isFinite(item.appliedSeconds)
                && item.appliedSeconds >= 0,
            )
          : [],
        auditLogs: Array.isArray(parsed.auditLogs)
          ? parsed.auditLogs.filter(
              (item) =>
                item
                && typeof item.eventType === "string"
                && typeof item.description === "string"
                && typeof item.timestamp === "string",
            )
          : undefined,
      };
    }
  } catch {
    return parseLegacyTextImport(raw);
  }

  return parseLegacyTextImport(raw);
}

function chunkValues<T>(values: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < values.length; index += size) {
    chunks.push(values.slice(index, index + size));
  }
  return chunks;
}

export async function importAppData(raw: string, mode: "merge" | "replace" = "merge") {
  const payload = normalizePayload(raw);
  const currentSettings = await getSettings();
  const importedDates = new Set<string>([
    ...payload.sessions.map((item) => item.date),
    ...payload.paidLeaveDates.map((item) => item.date),
    ...payload.workFromHomeDates,
    ...payload.dayNotes.map((item) => item.date),
    ...payload.overtimeOffsets.map((item) => item.targetDate),
  ]);
  const leaveTypeByDate = new Map(payload.paidLeaveDates.map((item) => [item.date, item.leaveType]));

  await withTransaction(async (db) => {
    if (mode === "replace") {
      await db.runAsync("DELETE FROM breaks");
      await db.runAsync("DELETE FROM sessions");
      await db.runAsync("DELETE FROM overtime_offsets");
      await db.runAsync("DELETE FROM paid_leave_days");
      await db.runAsync("DELETE FROM work_from_home_days");
      await db.runAsync("DELETE FROM day_notes");
      await db.runAsync("DELETE FROM audit_log");
      await db.runAsync("DELETE FROM settings");
    } else if (importedDates.size > 0) {
      for (const dateBatch of chunkValues([...importedDates], 200)) {
        const placeholders = dateBatch.map(() => "?").join(", ");
        const existingSessions = await db.getAllAsync<{ id: number }>(
          `SELECT id FROM sessions WHERE date IN (${placeholders})`,
          dateBatch,
        );
        for (const sessionBatch of chunkValues(existingSessions.map((item) => item.id), 200)) {
          const sessionPlaceholders = sessionBatch.map(() => "?").join(", ");
          await db.runAsync(
            `DELETE FROM breaks WHERE session_id IN (${sessionPlaceholders})`,
            sessionBatch,
          );
        }
        await db.runAsync(`DELETE FROM sessions WHERE date IN (${placeholders})`, dateBatch);
        await db.runAsync(`DELETE FROM paid_leave_days WHERE date IN (${placeholders})`, dateBatch);
        await db.runAsync(`DELETE FROM work_from_home_days WHERE date IN (${placeholders})`, dateBatch);
        await db.runAsync(`DELETE FROM day_notes WHERE date IN (${placeholders})`, dateBatch);
        await db.runAsync(`DELETE FROM overtime_offsets WHERE target_date IN (${placeholders})`, dateBatch);
      }
    }

    const settingsToStore = payload.settings ?? currentSettings;
    for (const [key, value] of Object.entries(settingsToStore)) {
      await db.runAsync(
        "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        [key, JSON.stringify(value)],
      );
    }

    const nowIso = toIso(new Date());
    for (const leave of payload.paidLeaveDates) {
      await db.runAsync("INSERT OR REPLACE INTO paid_leave_days (date, leave_type, created_at) VALUES (?, ?, ?)", [leave.date, leave.leaveType, nowIso]);
    }
    for (const date of payload.workFromHomeDates) {
      await db.runAsync("INSERT OR IGNORE INTO work_from_home_days (date, created_at) VALUES (?, ?)", [date, nowIso]);
    }
    for (const note of payload.dayNotes) {
      await db.runAsync(
        `INSERT INTO day_notes (date, note, created_at, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(date) DO UPDATE SET note = excluded.note, updated_at = excluded.updated_at`,
        [note.date, note.note.trim(), nowIso, nowIso],
      );
    }
    for (const offset of payload.overtimeOffsets) {
      await db.runAsync(
        `INSERT INTO overtime_offsets (target_date, source_year, applied_seconds, note, created_at)
         VALUES (?, ?, ?, ?, ?)`,
        [offset.targetDate, offset.sourceYear, offset.appliedSeconds, offset.note ?? null, nowIso],
      );
    }

    for (const session of payload.sessions) {
      const sessionSettings = session.settings ?? payload.settings ?? currentSettings;
      const isHalfDay = isHalfDayLeaveType(leaveTypeByDate.get(session.date));
      const calculations = session.punchIn && session.punchOut
        ? calculateSessionMetrics({
            date: session.date,
            punchIn: session.punchIn,
            punchOut: session.punchOut,
            breaks: session.breaks.map((item) => ({
              break_in: item.breakIn,
              break_out: item.breakOut,
            })),
            settings: sessionSettings,
            isHalfDay,
          })
        : {
            workingHoursSec: 0,
            overtimeSec: 0,
            shortfallSec: 0,
            breakDurationSec: 0,
          };

      const inserted = await db.runAsync(
        `INSERT INTO sessions
         (date, punch_in, punch_out, is_manual, is_auto_out, is_primary, settings_snapshot, working_hours_sec, overtime_sec, shortfall_sec, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          session.date,
          session.punchIn,
          session.punchOut,
          session.isManual ? 1 : 0,
          session.isAutoOut ? 1 : 0,
          session.isPrimary ? 1 : 0,
          JSON.stringify(sessionSettings),
          calculations.workingHoursSec,
          session.isPrimary ? calculations.overtimeSec : 0,
          session.isPrimary ? calculations.shortfallSec : 0,
          session.punchIn ?? nowIso,
          session.punchOut ?? nowIso,
        ],
      );

      for (const item of session.breaks) {
        await db.runAsync(
          `INSERT INTO breaks (session_id, break_in, break_out, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?)`,
          [inserted.lastInsertRowId, item.breakIn, item.breakOut, item.breakIn, item.breakOut ?? item.breakIn],
        );
      }
    }

    if (mode === "replace" && payload.auditLogs?.length) {
      for (const entry of payload.auditLogs) {
        await db.runAsync(
          `INSERT INTO audit_log (event_type, session_id, description, old_value, new_value, timestamp)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            entry.eventType,
            entry.sessionId ?? null,
            entry.description,
            entry.oldValue ?? null,
            entry.newValue ?? null,
            entry.timestamp,
          ],
        );
      }
    }
  });
  invalidateSettingsCache();

  if (mode === "replace") {
    const db = await getDb();
    await db.execAsync("VACUUM;");
  }
}
