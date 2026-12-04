export function pad(value: number) {
  return value.toString().padStart(2, "0");
}

export function getLocalDateParts(date: Date) {
  return {
    year: date.getFullYear(),
    month: pad(date.getMonth() + 1),
    day: pad(date.getDate()),
    hours: pad(date.getHours()),
    minutes: pad(date.getMinutes()),
    seconds: pad(date.getSeconds()),
  };
}

export function formatClock(date: Date) {
  return date.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

export function formatClockParts(date: Date) {
  const rawHours = date.getHours();
  const hours12 = rawHours % 12 === 0 ? 12 : rawHours % 12;
  const minutes = pad(date.getMinutes());
  const seconds = pad(date.getSeconds());
  const meridiem = rawHours >= 12 ? "pm" : "am";
  return {
    time: `${hours12}:${minutes}`,
    seconds,
    meridiem,
  };
}

export function formatDurationParts(totalSeconds: number) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return {
    hoursMinutes: `${pad(hours)}:${pad(minutes)}`,
    seconds: pad(seconds),
  };
}

export function formatFullDate(date: Date) {
  return date.toLocaleDateString([], {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function formatDateLabel(dateKey: string) {
  const date = parseLocalDateTime(`${dateKey}T00:00:00`);
  return date.toLocaleDateString([], {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatDayMonthLabel(dateKey: string) {
  const date = parseLocalDateTime(`${dateKey}T00:00:00`);
  return date.toLocaleDateString([], {
    day: "numeric",
    month: "long",
  });
}

export function parseLocalDateTime(value: string) {
  const [datePart, timePart = "00:00:00"] = value.split("T");
  const [year, month, day] = datePart.split("-").map(Number);
  const [hours = 0, minutes = 0, seconds = 0] = timePart.split(":").map(Number);
  return new Date(year, (month || 1) - 1, day || 1, hours, minutes, seconds);
}

export function formatDateTime(dateLike: string | null) {
  if (!dateLike) {
    return "Active";
  }

  return parseLocalDateTime(dateLike).toLocaleString([], {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

export function formatTime(dateLike: string | null) {
  if (!dateLike) {
    return "Active";
  }

  return parseLocalDateTime(dateLike).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

export function formatTime24(dateLike: string | null) {
  if (!dateLike) {
    return "Live";
  }
  const date = parseLocalDateTime(dateLike);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function formatDuration(totalSeconds: number) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

export function formatCompactDuration(totalSeconds: number) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}

export function formatHoursMinutes(totalSeconds: number) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  return `${hours}h ${pad(minutes)}m`;
}

export function formatSignedDuration(totalSeconds: number) {
  if (totalSeconds === 0) {
    return "0m";
  }

  const prefix = totalSeconds > 0 ? "+" : "-";
  return `${prefix}${formatCompactDuration(Math.abs(totalSeconds))}`;
}

export function getTodayDateKey(date = new Date()) {
  const parts = getLocalDateParts(date);
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function getMonthKey(date = new Date()) {
  const parts = getLocalDateParts(date);
  return `${parts.year}-${parts.month}`;
}

export function formatMonthYearLabel(monthKey: string) {
  const [year, month] = monthKey.split("-").map(Number);
  return new Date(year, (month || 1) - 1, 1).toLocaleDateString([], {
    month: "long",
    year: "numeric",
  });
}

export function shiftMonthKey(monthKey: string, direction: -1 | 1) {
  const [yearString, monthString] = monthKey.split("-");
  let year = Number(yearString);
  let month = Number(monthString) + direction;

  if (month === 0) {
    year -= 1;
    month = 12;
  } else if (month === 13) {
    year += 1;
    month = 1;
  }

  return `${year}-${pad(month)}`;
}

export function buildMonthKey(year: number, month: number) {
  const safeMonth = Math.min(12, Math.max(1, month));
  return `${year}-${pad(safeMonth)}`;
}

export function toDateTimeOnDate(dateKey: string, time: string) {
  return parseLocalDateTime(`${dateKey}T${time}:00`);
}

export function toIso(date: Date) {
  const parts = getLocalDateParts(date);
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hours}:${parts.minutes}:${parts.seconds}`;
}
