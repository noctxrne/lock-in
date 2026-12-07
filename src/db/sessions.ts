import { appendAuditLog } from "@/db/audit";
import { getDb, withTransaction } from "@/db/client";
import { listDayNotesByMonth } from "@/db/dayNotes";
import { addOvertimeOffset } from "@/db/overtimeOffsets";
import { getPaidLeaveByDate, listPaidLeaveDaysByMonth, listPaidLeaveDaysByYear, markPaidLeave, unmarkPaidLeave } from "@/db/paidLeave";
import { getWorkFromHomeByDate, listWorkFromHomeDaysByMonth, listWorkFromHomeDaysByYear, markWorkFromHome, unmarkWorkFromHome } from "@/db/workFromHome";
import { getSettings } from "@/db/settings";
import {
  BreakRecord,
  DaySummary,
  LeaveType,
  OvertimeOffsetRecord,
  ReportSummary,
  SessionRecord,
  SessionWithBreaks,
  Settings,
} from "@/types";
import {
  formatDateLabel,
  getTodayDateKey,
  parseLocalDateTime,
  toIso,
} from "@/utils/formatters";
import { getOffsetAppliedForDate } from "@/utils/overtimeUtils";
import { getCasualLeaveUsage, getLeaveCreditedWorkSec, getSickLeaveUsage, isHalfDayLeaveType } from "@/utils/leaveUtils";
import {
  calculateBreakDurationSec,
  calculateSessionMetrics,
  defaultSettings,
  shouldAutoPunchOut,
} from "@/utils/timeCalculations";
import { validateSession } from "@/utils/validators";

async function getBreaksForSessionIds(sessionIds: number[]) {
  if (sessionIds.length === 0) {
    return [] as BreakRecord[];
  }
  const db = await getDb();
  const placeholders = sessionIds.map(() => "?").join(", ");
  return db.getAllAsync<BreakRecord>(
    `SELECT * FROM breaks WHERE session_id IN (${placeholders}) ORDER BY break_in ASC`,
    sessionIds,
  );
}

async function attachBreaksToSessions(sessions: SessionRecord[]): Promise<SessionWithBreaks[]> {
  if (sessions.length === 0) {
    return [];
  }
  const breaks = await getBreaksForSessionIds(sessions.map((item) => item.id));
  const breaksBySessionId = new Map<number, BreakRecord[]>();
  for (const item of breaks) {
    const bucket = breaksBySessionId.get(item.session_id);
    if (bucket) {
      bucket.push(item);
    } else {
      breaksBySessionId.set(item.session_id, [item]);
    }
  }
  return sessions.map((session) => ({
    ...session,
    breaks: breaksBySessionId.get(session.id) ?? [],
  }));
}

export async function getSessions(): Promise<SessionWithBreaks[]> {
  const db = await getDb();
  const sessions = await db.getAllAsync<SessionRecord>(
    "SELECT * FROM sessions ORDER BY date DESC, created_at DESC",
  );
  return attachBreaksToSessions(sessions);
}

export async function getSessionsByMonth(monthKey: string): Promise<SessionWithBreaks[]> {
  const db = await getDb();
  const sessions = await db.getAllAsync<SessionRecord>(
    "SELECT * FROM sessions WHERE date >= ? AND date <= ? ORDER BY date DESC, created_at DESC",
    [`${monthKey}-01`, `${monthKey}-31`],
  );
  return attachBreaksToSessions(sessions);
}

export async function getSessionsByYear(year: number): Promise<SessionWithBreaks[]> {
  const db = await getDb();
  const sessions = await db.getAllAsync<SessionRecord>(
    "SELECT * FROM sessions WHERE date >= ? AND date <= ? ORDER BY date ASC, created_at ASC",
    [`${year}-01-01`, `${year}-12-31`],
  );
  return attachBreaksToSessions(sessions);
}

export async function getSessionsForDate(date: string): Promise<SessionWithBreaks[]> {
  const db = await getDb();
  const sessions = await db.getAllAsync<SessionRecord>(
    "SELECT * FROM sessions WHERE date = ? ORDER BY created_at DESC",
    [date],
  );
  return attachBreaksToSessions(sessions);
}

export async function getSessionById(sessionId: number): Promise<SessionWithBreaks | null> {
  const db = await getDb();
  const session = await db.getFirstAsync<SessionRecord>(
    "SELECT * FROM sessions WHERE id = ?",
    [sessionId],
  );
  if (!session) {
    return null;
  }
  const breaks = await getBreaksForSessionIds([session.id]);
  return {
    ...session,
    breaks,
  };
}

export async function getActiveSession() {
  const db = await getDb();
  const session = await db.getFirstAsync<SessionRecord>(
    "SELECT * FROM sessions WHERE punch_out IS NULL ORDER BY created_at DESC LIMIT 1",
  );

  if (!session) {
    return null;
  }

  const breaks = await getBreaksForSessionIds([session.id]);
  return {
    ...session,
    breaks,
  } as SessionWithBreaks;
}

function getSessionSettingsSnapshot(session: SessionRecord): Settings {
  if (!session.settings_snapshot) {
    return defaultSettings();
  }

  try {
    return JSON.parse(session.settings_snapshot) as Settings;
  } catch {
    return defaultSettings();
  }
}

function getRequiredWorkSec(settings: Settings) {
  return Math.round(settings.requiredWorkHours * 3600);
}

function getStoredSessionMetrics(session: SessionWithBreaks) {
  return {
    workingHoursSec: session.working_hours_sec,
    overtimeSec: session.overtime_sec,
    shortfallSec: session.shortfall_sec,
    breakDurationSec: calculateBreakDurationSec(session.breaks, session.punch_out),
  };
}

async function ensurePrimarySession(dbSessionDate: string, preferredId?: number) {
  const db = await getDb();
  const sessions = await db.getAllAsync<SessionRecord>(
    "SELECT * FROM sessions WHERE date = ? ORDER BY created_at ASC",
    [dbSessionDate],
  );
  if (sessions.length === 0) {
    return;
  }

  const chosenId = preferredId ?? sessions.find((entry) => entry.is_primary === 1)?.id ?? sessions[0].id;
  await withTransaction(async (tx) => {
    await tx.runAsync("UPDATE sessions SET is_primary = 0, updated_at = ? WHERE date = ?", [toIso(new Date()), dbSessionDate]);
    await tx.runAsync("UPDATE sessions SET is_primary = 1, updated_at = ? WHERE id = ?", [toIso(new Date()), chosenId]);
  });
}

async function syncDateCalculations(date: string) {
  const db = await getDb();
  const sessions = await db.getAllAsync<SessionRecord>("SELECT * FROM sessions WHERE date = ?", [date]);
  if (sessions.length === 0) {
    return;
  }

  const [sessionsWithBreaks, paidLeave] = await Promise.all([
    attachBreaksToSessions(sessions),
    getPaidLeaveByDate(date),
  ]);
  const primary = sessionsWithBreaks.find((item) => item.is_primary === 1);
  const isHalfDay = isHalfDayLeaveType(paidLeave?.leave_type);
  const nowIso = toIso(new Date());

  await withTransaction(async (tx) => {
    for (const session of sessionsWithBreaks) {
      if (session.punch_in && session.punch_out) {
        const calculations = calculateSessionMetrics({
          date: session.date,
          punchIn: session.punch_in,
          punchOut: session.punch_out,
          breaks: session.breaks,
          settings: getSessionSettingsSnapshot(session),
          isHalfDay,
        });
        await tx.runAsync(
          `UPDATE sessions
           SET working_hours_sec = ?, overtime_sec = ?, shortfall_sec = ?, updated_at = ?
           WHERE id = ?`,
          [
            calculations.workingHoursSec,
            session.is_primary ? calculations.overtimeSec : 0,
            session.is_primary ? calculations.shortfallSec : 0,
            nowIso,
            session.id,
          ],
        );
      } else if (primary && session.id !== primary.id) {
        await tx.runAsync(
          "UPDATE sessions SET overtime_sec = 0, shortfall_sec = 0, updated_at = ? WHERE id = ?",
          [nowIso, session.id],
        );
      }
    }
  });
}

export async function punchIn() {
  const settings = await getSettings();
  const active = await getActiveSession();
  if (active) {
    throw new Error("An active session already exists.");
  }

  const now = new Date();
  const date = getTodayDateKey(now);
  const paidLeave = await getPaidLeaveByDate(date);
  if (paidLeave && !isHalfDayLeaveType(paidLeave.leave_type)) {
    throw new Error("This date is marked as paid leave. Remove it before punching in.");
  }
  const existingForDate = await getSessionsForDate(date);
  const nowIso = toIso(now);

  const result = await withTransaction(async (db) => {
    if (existingForDate.length > 0) {
      await db.runAsync("UPDATE sessions SET is_primary = 0, updated_at = ? WHERE date = ?", [nowIso, date]);
    }

    const response = await db.runAsync(
      `INSERT INTO sessions
       (date, punch_in, punch_out, is_manual, is_auto_out, is_primary, settings_snapshot, created_at, updated_at)
       VALUES (?, ?, NULL, 0, 0, ?, ?, ?, ?)`,
      [date, nowIso, existingForDate.length === 0 ? 1 : 0, JSON.stringify(settings), nowIso, nowIso],
    );

    return response.lastInsertRowId;
  });

  await appendAuditLog({
    eventType: "PUNCH_IN",
    sessionId: Number(result),
    description: `Punched in on ${formatDateLabel(date)} at ${now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", hour12: true })}.`,
  });

  return getActiveSession();
}

export async function punchOut(options?: { auto?: boolean }) {
  const active = await getActiveSession();
  if (!active || !active.punch_in) {
    throw new Error("There is no active session to punch out.");
  }

  const now = new Date();
  const sessionSettings = getSessionSettingsSnapshot(active);
  const workEnd = new Date(`${active.date}T${sessionSettings.workEndTime}:00`);
  const outAt = options?.auto
    ? new Date(Math.max(workEnd.getTime(), parseLocalDateTime(active.punch_in).getTime()))
    : now;
  const outIso = toIso(outAt);
  const openBreak = active.breaks.find((entry) => !entry.break_out);

  await withTransaction(async (db) => {
    if (openBreak) {
      await db.runAsync(
        "UPDATE breaks SET break_out = ?, updated_at = ? WHERE id = ?",
        [outIso, outIso, openBreak.id],
      );
    }
    await db.runAsync(
      "UPDATE sessions SET punch_out = ?, is_auto_out = ?, updated_at = ? WHERE id = ?",
      [outIso, options?.auto ? 1 : 0, outIso, active.id],
    );
  });

  await syncDateCalculations(active.date);
  await appendAuditLog({
    eventType: options?.auto ? "AUTO_PUNCH_OUT" : "PUNCH_OUT",
    sessionId: active.id,
    description: options?.auto
      ? `Auto punch-out at Work End Time for ${formatDateLabel(active.date)}.`
      : `Punched out on ${formatDateLabel(active.date)} at ${outAt.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", hour12: true })}.`,
  });
}

export async function breakIn() {
  const active = await getActiveSession();
  if (!active) {
    throw new Error("Punch in before starting a break.");
  }
  if (active.breaks.some((entry) => !entry.break_out)) {
    throw new Error("A break is already active.");
  }
  if (active.breaks.length >= 6) {
    throw new Error("A session can have at most 6 breaks.");
  }

  const nowIso = toIso(new Date());
  await withTransaction(async (db) => {
    await db.runAsync(
      "INSERT INTO breaks (session_id, break_in, break_out, created_at, updated_at) VALUES (?, ?, NULL, ?, ?)",
      [active.id, nowIso, nowIso, nowIso],
    );
  });
  await appendAuditLog({
    eventType: "BREAK_IN",
    sessionId: active.id,
    description: `Break started on ${formatDateLabel(active.date)}.`,
  });
}

export async function breakOut() {
  const active = await getActiveSession();
  if (!active) {
    throw new Error("No active session found.");
  }
  const currentBreak = active.breaks.find((entry) => !entry.break_out);
  if (!currentBreak) {
    throw new Error("There is no active break.");
  }

  const nowIso = toIso(new Date());
  await withTransaction(async (db) => {
    await db.runAsync(
      "UPDATE breaks SET break_out = ?, updated_at = ? WHERE id = ?",
      [nowIso, nowIso, currentBreak.id],
    );
  });
  await appendAuditLog({
    eventType: "BREAK_OUT",
    sessionId: active.id,
    description: `Break ended on ${formatDateLabel(active.date)}.`,
  });
}

export async function createManualSession(payload: {
  date: string;
  punchIn: string;
  punchOut: string | null;
  breaks: Array<{ break_in: string; break_out: string | null }>;
  primaryChoiceSessionId?: number | "new" | "none";
}) {
  if (!payload.punchOut) {
    const active = await getActiveSession();
    if (active) {
      throw new Error("Another active session already exists. Finish or switch it before creating a new active session.");
    }
  }
  const paidLeave = await getPaidLeaveByDate(payload.date);
  const isHalfDay = isHalfDayLeaveType(paidLeave?.leave_type);
  if (paidLeave && !isHalfDay) {
    throw new Error("This date is marked as paid leave. Remove it before adding a session.");
  }
  const validationError = validateSession({
    punchIn: payload.punchIn,
    punchOut: payload.punchOut,
    breaks: payload.breaks.map((item) => ({ start: item.break_in, end: item.break_out })),
  });
  if (validationError) {
    throw new Error(validationError);
  }

  const settings = await getSettings();
  const nowIso = toIso(new Date());
  const existingSessions = await getSessionsForDate(payload.date);
  const calculations = payload.punchOut
    ? calculateSessionMetrics({
        date: payload.date,
        punchIn: payload.punchIn,
        punchOut: payload.punchOut,
        breaks: payload.breaks,
        settings,
        isHalfDay,
      })
    : {
        workingHoursSec: 0,
        overtimeSec: 0,
        shortfallSec: 0,
        breakDurationSec: calculateBreakDurationSec(payload.breaks, null),
      };

  const sessionId = await withTransaction(async (db) => {
    if (
      existingSessions.length > 0
      && (payload.primaryChoiceSessionId === "new" || payload.primaryChoiceSessionId === "none")
    ) {
      await db.runAsync("UPDATE sessions SET is_primary = 0, updated_at = ? WHERE date = ?", [nowIso, payload.date]);
    }

    const response = await db.runAsync(
      `INSERT INTO sessions
       (date, punch_in, punch_out, is_manual, is_auto_out, is_primary, settings_snapshot, working_hours_sec, overtime_sec, shortfall_sec, created_at, updated_at)
       VALUES (?, ?, ?, 1, 0, ?, ?, ?, ?, ?, ?, ?)`,
      [
        payload.date,
        payload.punchIn,
        payload.punchOut,
        existingSessions.length === 0 || payload.primaryChoiceSessionId === "new" ? 1 : 0,
        JSON.stringify(settings),
        calculations.workingHoursSec,
        calculations.overtimeSec,
        calculations.shortfallSec,
        nowIso,
        nowIso,
      ],
    );
    const insertedId = Number(response.lastInsertRowId);
    for (const breakItem of payload.breaks) {
      await db.runAsync(
        `INSERT INTO breaks (session_id, break_in, break_out, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?)`,
        [insertedId, breakItem.break_in, breakItem.break_out, nowIso, nowIso],
      );
    }
    return insertedId;
  });

  if (payload.primaryChoiceSessionId && payload.primaryChoiceSessionId !== "new" && payload.primaryChoiceSessionId !== "none") {
    await ensurePrimarySession(payload.date, payload.primaryChoiceSessionId);
  } else {
    await syncDateCalculations(payload.date);
  }

  await appendAuditLog({
    eventType: "SESSION_CREATE",
    sessionId,
    description: `Manual session created for ${formatDateLabel(payload.date)}.`,
  });
}

export async function updateSession(payload: {
  sessionId: number;
  punchIn: string;
  punchOut: string | null;
  breaks: Array<{ id?: number; break_in: string; break_out: string | null }>;
}) {
  const db = await getDb();
  const [current, otherActive] = await Promise.all([
    getSessionById(payload.sessionId),
    payload.punchOut
      ? Promise.resolve(null)
      : db.getFirstAsync<{ id: number }>(
          "SELECT id FROM sessions WHERE punch_out IS NULL AND id != ? LIMIT 1",
          [payload.sessionId],
        ),
  ]);
  if (!current) {
    throw new Error("Session not found.");
  }
  if (!payload.punchOut && otherActive) {
    throw new Error("Another active session already exists. Finish it before setting this session as active.");
  }

  const validationError = validateSession({
    punchIn: payload.punchIn,
    punchOut: payload.punchOut,
    breaks: payload.breaks.map((item) => ({ start: item.break_in, end: item.break_out })),
  });
  if (validationError) {
    throw new Error(validationError);
  }

  const oldValue = current;
  const settings = getSessionSettingsSnapshot(current);
  const calculations = payload.punchOut
    ? calculateSessionMetrics({
        date: current.date,
        punchIn: payload.punchIn,
        punchOut: payload.punchOut,
        breaks: payload.breaks,
        settings,
      })
    : {
        workingHoursSec: 0,
        overtimeSec: 0,
        shortfallSec: 0,
        breakDurationSec: calculateBreakDurationSec(payload.breaks, null),
      };

  const nowIso = toIso(new Date());

  await withTransaction(async (db) => {
    await db.runAsync(
      `UPDATE sessions
       SET punch_in = ?, punch_out = ?, working_hours_sec = ?, overtime_sec = ?, shortfall_sec = ?, updated_at = ?
       WHERE id = ?`,
      [
        payload.punchIn,
        payload.punchOut,
        calculations.workingHoursSec,
        current.is_primary ? calculations.overtimeSec : 0,
        current.is_primary ? calculations.shortfallSec : 0,
        nowIso,
        payload.sessionId,
      ],
    );
    await db.runAsync("DELETE FROM breaks WHERE session_id = ?", [payload.sessionId]);
    for (const breakItem of payload.breaks) {
      await db.runAsync(
        "INSERT INTO breaks (session_id, break_in, break_out, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
        [payload.sessionId, breakItem.break_in, breakItem.break_out, nowIso, nowIso],
      );
    }
  });

  await syncDateCalculations(current.date);
  const updated = await getSessionById(payload.sessionId);
  await appendAuditLog({
    eventType: "SESSION_EDIT",
    sessionId: payload.sessionId,
    description: `Session on ${formatDateLabel(current.date)} was edited.`,
    oldValue,
    newValue: updated,
  });
}

export async function deleteSession(sessionId: number) {
  const session = await getSessionById(sessionId);
  if (!session) {
    return;
  }

  await withTransaction(async (db) => {
    await db.runAsync("DELETE FROM sessions WHERE id = ?", [sessionId]);
  });
  await ensurePrimarySession(session.date);
  await syncDateCalculations(session.date);

  await appendAuditLog({
    eventType: "SESSION_DELETE",
    sessionId,
    description: `Session on ${formatDateLabel(session.date)} deleted.`,
    oldValue: session,
  });
}

export async function setPrimarySession(date: string, sessionId: number) {
  const sessions = await getSessionsForDate(date);
  const oldPrimary = sessions.find((item) => item.is_primary === 1);
  await ensurePrimarySession(date, sessionId);
  await syncDateCalculations(date);
  await appendAuditLog({
    eventType: "PRIMARY_CHANGED",
    sessionId,
    description: `Primary session changed for ${formatDateLabel(date)}.`,
    oldValue: oldPrimary,
    newValue: { sessionId },
  });
}

export async function applyOvertime(payload: {
  targetDate: string;
  sourceYear: number;
  appliedSeconds: number;
  note?: string;
}) {
  await addOvertimeOffset(payload);
  await appendAuditLog({
    eventType: "OVERTIME_APPLIED",
    description: `Applied ${Math.round(payload.appliedSeconds / 60)} minutes of overtime to ${formatDateLabel(payload.targetDate)}.`,
    newValue: payload,
  });
}

export async function recoverActiveSessionIfNeeded() {
  const active = await getActiveSession();
  if (!active) {
    return { autoClosed: false };
  }

  const settings = getSessionSettingsSnapshot(active);
  if (shouldAutoPunchOut(active.date, settings, new Date(), active.punch_in)) {
    await punchOut({ auto: true });
    return { autoClosed: true };
  }

  return { autoClosed: false };
}

export async function getMonthData(
  monthKey: string,
  preloadedSettings?: Settings,
): Promise<{ summaries: DaySummary[]; sessions: SessionWithBreaks[] }> {
  const [sessions, offsets, paidLeaveDays, workFromHomeDays, dayNotes, settings] = await Promise.all([
    getSessionsByMonth(monthKey),
    listOffsetsByMonth(monthKey),
    listPaidLeaveDaysByMonth(monthKey),
    listWorkFromHomeDaysByMonth(monthKey),
    listDayNotesByMonth(monthKey),
    preloadedSettings ? Promise.resolve(preloadedSettings) : getSettings(),
  ]);
  const summaries = buildDaySummaries(monthKey, {
    sessions,
    offsets,
    paidLeaveDays,
    workFromHomeDays,
    dayNotes,
    settings,
  });
  return { summaries, sessions };
}

export async function getDaySummaries(monthKey: string): Promise<DaySummary[]> {
  const { summaries } = await getMonthData(monthKey);
  return summaries;
}

function buildDaySummaries(
  monthKey: string,
  data: {
    sessions: SessionWithBreaks[];
    offsets: OvertimeOffsetRecord[];
    paidLeaveDays: Array<{ date: string; leave_type?: LeaveType }>;
    workFromHomeDays: Array<{ date: string }>;
    dayNotes: Array<{ id: number; date: string; note: string; created_at: string; updated_at: string }>;
    settings: Settings;
  },
): DaySummary[] {
  const { sessions, offsets, paidLeaveDays, workFromHomeDays, dayNotes, settings } = data;
  const creditedWorkSec = getRequiredWorkSec(settings);
  const monthSessions = [...sessions].sort((a, b) => a.date.localeCompare(b.date));
  const grouped = new Map<string, SessionWithBreaks[]>();

  for (const session of monthSessions) {
    const dateSessions = grouped.get(session.date) ?? [];
    dateSessions.push(session);
    grouped.set(session.date, dateSessions);
  }

  let runningTotal = 0;
  const summaries: DaySummary[] = [];
  const leaveDates = new Set(
    paidLeaveDays.filter((item) => item.date.startsWith(monthKey)).map((item) => item.date),
  );
  const workFromHomeDates = new Set(
    workFromHomeDays.filter((item) => item.date.startsWith(monthKey)).map((item) => item.date),
  );
  const notesByDate = new Map(dayNotes.map((item) => [item.date, item]));
  const allDates = new Set<string>([...grouped.keys(), ...leaveDates, ...workFromHomeDates, ...notesByDate.keys()]);
  const presentDays = new Set<string>([...grouped.keys(), ...workFromHomeDates]).size;

  for (const date of [...allDates].sort((a, b) => a.localeCompare(b))) {
    const daySessions = grouped.get(date) ?? [];
    const primary = daySessions.find((item) => item.is_primary === 1);
    const primaryMetrics = primary ? getStoredSessionMetrics(primary) : null;
    const paidLeave = paidLeaveDays.find((item) => item.date === date);
    const hasWorkFromHomeLabel = workFromHomeDates.has(date);
    const usesWorkFromHomeCredit = hasWorkFromHomeLabel && daySessions.length === 0 && !primary;
    const isHalfDay = isHalfDayLeaveType(paidLeave?.leave_type);
    const isFullDayLeave = Boolean(paidLeave) && !isHalfDay;
    const hasLoggedPrimary = Boolean(primary);
    const leaveCreditedWorkSec = paidLeave && (!isHalfDay || hasLoggedPrimary)
      ? getLeaveCreditedWorkSec(paidLeave.leave_type as LeaveType, creditedWorkSec)
      : 0;
    const totalWorkingHoursSec = usesWorkFromHomeCredit
      ? creditedWorkSec
      : (primaryMetrics?.workingHoursSec ?? 0) + leaveCreditedWorkSec;
    runningTotal += totalWorkingHoursSec;
    summaries.push({
      date,
      primarySession: primary,
      sessions: daySessions,
      isPaidLeave: Boolean(paidLeave),
      paidLeaveType: (paidLeave?.leave_type as LeaveType | undefined) ?? null,
      isWorkFromHome: hasWorkFromHomeLabel,
      note: notesByDate.get(date) ?? null,
      totalWorkingHoursSec,
      overtimeSec: usesWorkFromHomeCredit || isFullDayLeave ? 0 : primaryMetrics?.overtimeSec ?? 0,
      shortfallSec: usesWorkFromHomeCredit || isFullDayLeave ? 0 : primaryMetrics?.shortfallSec ?? 0,
      presentDaysInMonth: presentDays,
      monthRunningTotalSec: runningTotal,
      offsetAppliedSec: getOffsetAppliedForDate(offsets, date),
    });
  }

  return summaries.reverse();
}

export async function isDateMarkedPaidLeave(date: string) {
  const leave = await getPaidLeaveByDate(date);
  return Boolean(leave);
}

export async function isDateMarkedWorkFromHome(date: string) {
  const workFromHome = await getWorkFromHomeByDate(date);
  return Boolean(workFromHome);
}

export async function markDateAsPaidLeave(date: string) {
  await markDateAsPaidLeaveWithType(date, "paid");
}

export async function markDateAsPaidLeaveWithType(date: string, leaveType: LeaveType) {
  await unmarkWorkFromHome(date);
  await markPaidLeave(date, leaveType);
  await syncDateCalculations(date);
  await appendAuditLog({
    eventType: "SESSION_EDIT",
    description: `Marked ${formatDateLabel(date)} as ${leaveType} leave.`,
    newValue: { date, paidLeave: true, leaveType },
  });
}

export async function unmarkDateAsPaidLeave(date: string) {
  await unmarkPaidLeave(date);
  await syncDateCalculations(date);
  await appendAuditLog({
    eventType: "SESSION_EDIT",
    description: `Removed paid leave from ${formatDateLabel(date)}.`,
    newValue: { date, paidLeave: false },
  });
}

export async function markDateAsWorkFromHome(date: string) {
  await unmarkPaidLeave(date);
  await markWorkFromHome(date);
  await syncDateCalculations(date);
  await appendAuditLog({
    eventType: "SESSION_EDIT",
    description: `Marked ${formatDateLabel(date)} as work from home.`,
    newValue: { date, workFromHome: true },
  });
}

export async function unmarkDateAsWorkFromHome(date: string) {
  await unmarkWorkFromHome(date);
  await appendAuditLog({
    eventType: "SESSION_EDIT",
    description: `Removed work from home from ${formatDateLabel(date)}.`,
    newValue: { date, workFromHome: false },
  });
}

async function listOffsetsByMonth(monthKey: string) {
  const db = await getDb();
  return db.getAllAsync<OvertimeOffsetRecord>(
    "SELECT * FROM overtime_offsets WHERE target_date >= ? AND target_date <= ?",
    [`${monthKey}-01`, `${monthKey}-31`],
  );
}

async function listOffsetsByYear(year: number) {
  const db = await getDb();
  return db.getAllAsync<OvertimeOffsetRecord>(
    "SELECT * FROM overtime_offsets WHERE (target_date >= ? AND target_date <= ?) OR source_year = ?",
    [`${year}-01-01`, `${year}-12-31`, year],
  );
}

export async function getReportSummary(year: number, preloadedSettings?: Settings): Promise<ReportSummary> {
  const [sessions, offsets, paidLeaveDays, workFromHomeDays, settings] = await Promise.all([
    getSessionsByYear(year),
    listOffsetsByYear(year),
    listPaidLeaveDaysByYear(year),
    listWorkFromHomeDaysByYear(year),
    preloadedSettings ? Promise.resolve(preloadedSettings) : getSettings(),
  ]);
  const creditedWorkSec = getRequiredWorkSec(settings);
  const primarySessions = sessions.filter(
    (item) => item.is_primary === 1 && Number(item.date.slice(0, 4)) === year,
  );
  const paidLeaveInYear = paidLeaveDays.filter((item) => Number(item.date.slice(0, 4)) === year);
  const leaveDates = new Set(paidLeaveInYear.map((item) => item.date));
  const workFromHomeDates = new Set(
    workFromHomeDays.filter((item) => Number(item.date.slice(0, 4)) === year).map((item) => item.date),
  );
  const allDates = new Set<string>([
    ...primarySessions.map((item) => item.date),
    ...leaveDates,
    ...workFromHomeDates,
  ]);
  const longestSession = primarySessions.reduce<SessionWithBreaks | null>((best, current) => {
    const currentMetrics = getStoredSessionMetrics(current);
    const bestMetrics = best ? getStoredSessionMetrics(best) : null;
    if (!best || currentMetrics.workingHoursSec > (bestMetrics?.workingHoursSec ?? 0)) {
      return current;
    }
    return best;
  }, null);
  const longestSessionSec = longestSession ? getStoredSessionMetrics(longestSession).workingHoursSec : 0;
  const primarySessionDates = new Set(primarySessions.map((item) => item.date));
  const longestSpecialDate = [...allDates]
    .filter((date) => {
      if (primarySessionDates.has(date)) {
        return false;
      }
      if (workFromHomeDates.has(date)) {
        return true;
      }
      const leaveType = paidLeaveInYear.find((item) => item.date === date)?.leave_type as LeaveType | undefined;
      return Boolean(leaveType && !isHalfDayLeaveType(leaveType) && getLeaveCreditedWorkSec(leaveType, creditedWorkSec) > 0);
    })
    .sort()[0] ?? null;
  const longestSpecialSec = longestSpecialDate
    ? workFromHomeDates.has(longestSpecialDate)
      ? creditedWorkSec
      : getLeaveCreditedWorkSec(
          (paidLeaveInYear.find((item) => item.date === longestSpecialDate)?.leave_type as LeaveType | undefined) ?? "paid",
          creditedWorkSec,
        )
    : 0;
  const longestDayDate = longestSpecialSec > longestSessionSec && longestSpecialDate
    ? longestSpecialDate
    : longestSession?.date ?? longestSpecialDate;
  const longestDaySec = Math.max(longestSessionSec, longestSpecialSec);
  const totalWorkingHoursSec = [...allDates].reduce((sum, date) => {
    const session = primarySessions.find((item) => item.date === date);
    if (workFromHomeDates.has(date) && !session) {
      return sum + creditedWorkSec;
    }
    const leaveType = paidLeaveInYear.find((item) => item.date === date)?.leave_type as LeaveType | undefined;
    if (leaveType && !session && !isHalfDayLeaveType(leaveType)) {
      return sum + getLeaveCreditedWorkSec(leaveType, creditedWorkSec);
    }
    const leaveCredit = leaveType && (!isHalfDayLeaveType(leaveType) || Boolean(session))
      ? getLeaveCreditedWorkSec(leaveType, creditedWorkSec)
      : 0;
    return sum + leaveCredit + (session ? getStoredSessionMetrics(session).workingHoursSec : 0);
  }, 0);
  const totalDaysWorked = new Set<string>([
    ...primarySessions.map((item) => item.date),
    ...workFromHomeDates,
  ]).size;
  const months = Array.from({ length: 12 }, (_, monthIndex) => {
    const month = `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
    const monthSessions = primarySessions.filter((item) => item.date.startsWith(month));
    const monthSessionDates = new Set(monthSessions.map((item) => item.date));
    const monthWorkFromHomeDates = [...workFromHomeDates].filter((date) => date.startsWith(month) && !monthSessionDates.has(date));
    const monthHalfDayCount = paidLeaveInYear.filter(
      (item) => item.date.startsWith(month) && isHalfDayLeaveType(item.leave_type) && monthSessionDates.has(item.date),
    ).length;
    const overtimeSec = monthSessions.reduce((sum, item) => sum + getStoredSessionMetrics(item).overtimeSec, 0);
    const shortfallSec = monthSessions.reduce((sum, item) => sum + getStoredSessionMetrics(item).shortfallSec, 0);
    return {
      monthKey: month,
      monthLabel: new Date(`${month}-01T00:00:00`).toLocaleDateString([], { month: "long" }),
      daysWorked: monthSessions.length + monthWorkFromHomeDates.length,
      totalWorkingHoursSec:
        monthSessions.reduce((sum, item) => sum + getStoredSessionMetrics(item).workingHoursSec, 0)
        + monthWorkFromHomeDates.length * creditedWorkSec
        + monthHalfDayCount * Math.floor(creditedWorkSec / 2),
      overtimeSec,
      shortfallSec,
      netBalanceSec: overtimeSec - shortfallSec,
      casualLeaveUsed: paidLeaveInYear
        .filter((item) => item.date.startsWith(month) && (!isHalfDayLeaveType(item.leave_type) || monthSessionDates.has(item.date)))
        .reduce((sum, item) => sum + getCasualLeaveUsage(item.leave_type as LeaveType), 0),
      sickLeaveUsed: paidLeaveInYear
        .filter((item) => item.date.startsWith(month))
        .reduce((sum, item) => sum + getSickLeaveUsage(item.leave_type as LeaveType), 0),
      lopDays: paidLeaveInYear.filter((item) => item.date.startsWith(month) && item.leave_type === "lop").length,
    };
  });

  const shortfallDays = primarySessions
    .map((item) => ({
      session: item,
      metrics: getStoredSessionMetrics(item),
    }))
    .filter(({ metrics }) => metrics.shortfallSec > 0)
    .map((item) => ({
      date: item.session.date,
      shortfallSec: item.metrics.shortfallSec,
      offsetAppliedSec: getOffsetAppliedForDate(offsets, item.session.date),
    }));

  return {
    year,
    totalWorkingHoursSec,
    totalDaysWorked,
    longestDayDate,
    longestDaySec,
    averageDailyHoursSec: totalDaysWorked === 0 ? 0 : Math.floor(totalWorkingHoursSec / totalDaysWorked),
    casualLeaveUsed: paidLeaveInYear
      .filter((item) => !isHalfDayLeaveType(item.leave_type) || primarySessionDates.has(item.date))
      .reduce((sum, item) => sum + getCasualLeaveUsage(item.leave_type as LeaveType), 0),
    sickLeaveUsed: paidLeaveInYear.reduce((sum, item) => sum + getSickLeaveUsage(item.leave_type as LeaveType), 0),
    months,
    shortfallDays,
  };
}

export async function getYearsWithSessions() {
  const db = await getDb();
  const [sessionYears, paidLeaveYears, wfhYears] = await Promise.all([
    db.getAllAsync<{ year: string }>("SELECT DISTINCT substr(date, 1, 4) as year FROM sessions"),
    db.getAllAsync<{ year: string }>("SELECT DISTINCT substr(date, 1, 4) as year FROM paid_leave_days"),
    db.getAllAsync<{ year: string }>("SELECT DISTINCT substr(date, 1, 4) as year FROM work_from_home_days"),
  ]);
  const years = [
    ...new Set([
      ...sessionYears.map((item) => Number(item.year)),
      ...paidLeaveYears.map((item) => Number(item.year)),
      ...wfhYears.map((item) => Number(item.year)),
    ]),
  ].filter(Boolean).sort((a, b) => b - a);
  if (years.length === 0) {
    return [Number(getTodayDateKey().slice(0, 4))];
  }
  return years;
}
