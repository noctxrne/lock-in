import { getDb, withTransaction } from "@/db/client";
import { getSettings } from "@/db/settings";
import { BreakRecord, LeaveType, OvertimeOffsetRecord, SessionRecord, Settings } from "@/types";
import { formatMonthYearLabel, getMonthKey, shiftMonthKey, toIso } from "@/utils/formatters";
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

export type AppDataPayload = {
  version: number;
  exportedAt: string;
  settings?: Settings;
  sessions: ExportSession[];
  paidLeaveDates: Array<{ date: string; leaveType: LeaveType }>;
  dayNotes: Array<{ date: string; note: string }>;
  overtimeOffsets: Array<{
    targetDate: string;
    sourceYear: number;
    appliedSeconds: number;
    note?: string | null;
  }>;
};

function safeParseSettings(value: string | null | undefined) {
  if (!value) {
    return defaultSettings();
  }
  try {
    return JSON.parse(value) as Settings;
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

const JSON_RETENTION_MONTHS = 2;

const VALID_LEAVE_TYPES: ReadonlySet<LeaveType> = new Set([
  "casual",
  "sick",
  "half_day",
  "half_day_morning",
  "half_day_afternoon",
  "paid",
  "lop",
]);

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

function getRetentionCutoffMonthKey(referenceDate = new Date(), retentionMonths = JSON_RETENTION_MONTHS) {
  let cutoff = getMonthKey(referenceDate);
  for (let i = 1; i < retentionMonths; i += 1) {
    cutoff = shiftMonthKey(cutoff, -1);
  }
  return cutoff;
}

function isWithinRetentionPeriod(date: unknown, cutoffMonthKey: string): date is string {
  return isValidDateKey(date) && date.slice(0, 7) >= cutoffMonthKey;
}

function applyJsonRetentionPeriod(payload: AppDataPayload, referenceDate = new Date()): AppDataPayload {
  const cutoffMonthKey = getRetentionCutoffMonthKey(referenceDate);
  return {
    ...payload,
    sessions: payload.sessions.filter((item) => isWithinRetentionPeriod(item.date, cutoffMonthKey)),
    paidLeaveDates: payload.paidLeaveDates.filter((item) => isWithinRetentionPeriod(item.date, cutoffMonthKey)),
    dayNotes: payload.dayNotes.filter((item) => isWithinRetentionPeriod(item.date, cutoffMonthKey)),
    overtimeOffsets: payload.overtimeOffsets.filter((item) => isWithinRetentionPeriod(item.targetDate, cutoffMonthKey)),
  };
}

export async function exportAppData(): Promise<string> {
  const db = await getDb();
  const settings = await getSettings();
  const [sessions, paidLeave, dayNotes, overtimeOffsets] = await Promise.all([
    db.getAllAsync<SessionRecord>("SELECT * FROM sessions ORDER BY date ASC, created_at ASC"),
    db.getAllAsync<{ date: string; leave_type?: LeaveType }>("SELECT date, leave_type FROM paid_leave_days ORDER BY date ASC"),
    db.getAllAsync<{ date: string; note: string }>("SELECT date, note FROM day_notes ORDER BY date ASC"),
    db.getAllAsync<OvertimeOffsetRecord>("SELECT * FROM overtime_offsets ORDER BY target_date ASC, created_at ASC"),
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
    dayNotes,
    overtimeOffsets: overtimeOffsets.map((item) => ({
      targetDate: item.target_date,
      sourceYear: item.source_year,
      appliedSeconds: item.applied_seconds,
      note: item.note,
    })),
  };

  return JSON.stringify(applyJsonRetentionPeriod(payload), null, 2);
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
    if (!isValidDateKey(date)) {
      throw new Error(`Invalid date "${date}" in import file.`);
    }

    if (/^paid leave$/i.test(detail)) {
      paidLeaveDates.push({ date, leaveType: "paid" });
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
    dayNotes: [],
    overtimeOffsets: [],
  };
}

function normalizePayload(raw: string): AppDataPayload {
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
                        leaveType: VALID_LEAVE_TYPES.has(item.leaveType as LeaveType)
                          ? (item.leaveType as LeaveType)
                          : ("paid" as LeaveType),
                      }
                    : { date: "", leaveType: "paid" as LeaveType },
              )
              .filter((item) => isValidDateKey(item.date))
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
      };
    }
  } catch {
    return parseLegacyTextImport(raw);
  }

  return parseLegacyTextImport(raw);
}

export async function importAppData(raw: string, mode: "merge" | "replace" = "merge") {
  const payload = applyJsonRetentionPeriod(normalizePayload(raw));
  const currentSettings = await getSettings();
  const importedDates = new Set<string>([
    ...payload.sessions.map((item) => item.date),
    ...payload.paidLeaveDates.map((item) => item.date),
    ...payload.dayNotes.map((item) => item.date),
    ...payload.overtimeOffsets.map((item) => item.targetDate),
  ]);

  await withTransaction(async (db) => {
    if (mode === "replace") {
      await db.runAsync("DELETE FROM breaks");
      await db.runAsync("DELETE FROM sessions");
      await db.runAsync("DELETE FROM overtime_offsets");
      await db.runAsync("DELETE FROM paid_leave_days");
      await db.runAsync("DELETE FROM day_notes");
      await db.runAsync("DELETE FROM audit_log");
      await db.runAsync("DELETE FROM settings");
    } else if (importedDates.size > 0) {
      const placeholders = [...importedDates].map(() => "?").join(", ");
      const values = [...importedDates];
      const existingSessions = await db.getAllAsync<{ id: number }>(
        `SELECT id FROM sessions WHERE date IN (${placeholders})`,
        values,
      );
      if (existingSessions.length > 0) {
        const sessionPlaceholders = existingSessions.map(() => "?").join(", ");
        await db.runAsync(
          `DELETE FROM breaks WHERE session_id IN (${sessionPlaceholders})`,
          existingSessions.map((item) => item.id),
        );
      }
      await db.runAsync(`DELETE FROM sessions WHERE date IN (${placeholders})`, values);
      await db.runAsync(`DELETE FROM paid_leave_days WHERE date IN (${placeholders})`, values);
      await db.runAsync(`DELETE FROM day_notes WHERE date IN (${placeholders})`, values);
      await db.runAsync(`DELETE FROM overtime_offsets WHERE target_date IN (${placeholders})`, values);
    }

    const settingsToStore = sanitizeSettings(payload.settings, currentSettings);
    for (const [key, value] of Object.entries(settingsToStore)) {
      await db.runAsync(
        "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        [key, JSON.stringify(value)],
      );
    }

    const nowIso = toIso(new Date());
    const leaveByDate = new Map<string, LeaveType>();
    for (const leave of payload.paidLeaveDates) {
      leaveByDate.set(leave.date, leave.leaveType);
      await db.runAsync("INSERT OR REPLACE INTO paid_leave_days (date, leave_type, created_at) VALUES (?, ?, ?)", [leave.date, leave.leaveType, nowIso]);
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

    const primaryAssignedDates = new Set<string>();
    const activeAssignedDates = new Set<string>();
    for (const session of payload.sessions) {
      const sessionSettings = sanitizeSettings(session.settings, settingsToStore);
      const leaveType = leaveByDate.get(session.date);
      const isHalfDay =
        leaveType === "half_day" || leaveType === "half_day_morning" || leaveType === "half_day_afternoon";

      let effectivePunchOut = session.punchOut;
      if (!effectivePunchOut) {
        if (activeAssignedDates.has(session.date)) {
          effectivePunchOut = session.punchIn ?? `${session.date}T${sessionSettings.workEndTime}:00`;
        } else {
          activeAssignedDates.add(session.date);
        }
      }

      const isPrimary = session.isPrimary && !primaryAssignedDates.has(session.date);
      if (isPrimary) {
        primaryAssignedDates.add(session.date);
      }

      const calculations = session.punchIn && effectivePunchOut
        ? calculateSessionMetrics({
            date: session.date,
            punchIn: session.punchIn,
            punchOut: effectivePunchOut,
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
          effectivePunchOut,
          session.isManual ? 1 : 0,
          session.isAutoOut ? 1 : 0,
          isPrimary ? 1 : 0,
          JSON.stringify(sessionSettings),
          calculations.workingHoursSec,
          isPrimary ? calculations.overtimeSec : 0,
          isPrimary ? calculations.shortfallSec : 0,
          session.punchIn ?? nowIso,
          effectivePunchOut ?? nowIso,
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

    await db.runAsync(
      `INSERT INTO audit_log (event_type, session_id, description, old_value, new_value, timestamp)
       VALUES (?, NULL, ?, NULL, ?, ?)`,
      [
        "DATA_IMPORT",
        `Imported backup (${mode} mode): ${payload.sessions.length} session(s), ${payload.paidLeaveDates.length} leave day(s).`,
        JSON.stringify({ mode, sessions: payload.sessions.length, paidLeaveDates: payload.paidLeaveDates.length }),
        nowIso,
      ],
    );
  });
}
