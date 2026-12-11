import { parseLocalDateTime } from "./formatters";

type TimeRange = {
  start: string;
  end: string | null;
};

export function validateSession(payload: {
  punchIn: string;
  punchOut: string | null;
  breaks: TimeRange[];
  maxBreaks?: number;
}) {
  const maxBreaks = payload.maxBreaks ?? 6;

  if (payload.punchOut && parseLocalDateTime(payload.punchIn) >= parseLocalDateTime(payload.punchOut)) {
    return "Punch In must be before Punch Out.";
  }

  if (payload.breaks.length > maxBreaks) {
    return `A session can have at most ${maxBreaks} breaks.`;
  }

  const sortedBreaks = [...payload.breaks]
    .filter((entry) => entry.start)
    .sort((a, b) => parseLocalDateTime(a.start).getTime() - parseLocalDateTime(b.start).getTime());

  for (const currentBreak of sortedBreaks) {
    if (parseLocalDateTime(currentBreak.start) < parseLocalDateTime(payload.punchIn)) {
      return "Breaks must start after Punch In.";
    }

    if (payload.punchOut && currentBreak.end && parseLocalDateTime(currentBreak.end) > parseLocalDateTime(payload.punchOut)) {
      return "Breaks must end before Punch Out.";
    }

    if (currentBreak.end && parseLocalDateTime(currentBreak.start) >= parseLocalDateTime(currentBreak.end)) {
      return "Break In must be before Break Out.";
    }
  }

  for (let index = 1; index < sortedBreaks.length; index += 1) {
    const previous = sortedBreaks[index - 1];
    const current = sortedBreaks[index];
    if (!previous.end) {
      return "An active break cannot be followed by another break.";
    }
    if (parseLocalDateTime(previous.end) > parseLocalDateTime(current.start)) {
      return "Breaks cannot overlap.";
    }
  }

  return null;
}
