import type { CalendarGranularity, CalendarRange } from "../types";

export const APPOINTMENTS_TIME_ZONE = "America/Sao_Paulo";

const SP_OFFSET_HOURS = 3;

function createSpDate(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day, SP_OFFSET_HOURS, 0, 0, 0));
}

function parseSpDate(dateString: string): Date {
  const [year, month, day] = dateString.split("-").map(Number);
  return createSpDate(year, month, day);
}

function formatSpDate(date: Date): string {
  return date.toLocaleDateString("sv", { timeZone: APPOINTMENTS_TIME_ZONE });
}

function addDays(date: Date, amount: number): Date {
  const nextDate = new Date(date);
  nextDate.setUTCDate(nextDate.getUTCDate() + amount);
  return nextDate;
}

function getWeekdayOffsetMonday(date: Date): number {
  return (date.getUTCDay() + 6) % 7;
}

function getDaysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0, SP_OFFSET_HOURS, 0, 0, 0)).getUTCDate();
}

export function getTodayDateString(): string {
  return new Date().toLocaleDateString("sv", { timeZone: APPOINTMENTS_TIME_ZONE });
}

export function getCalendarRange(
  focusDate: string,
  view: CalendarGranularity
): CalendarRange {
  const focus = parseSpDate(focusDate);

  if (view === "day") {
    const day = formatSpDate(focus);
    return { range_start: day, range_end: day };
  }

  if (view === "week") {
    const start = addDays(focus, -getWeekdayOffsetMonday(focus));
    const end = addDays(start, 6);
    return { range_start: formatSpDate(start), range_end: formatSpDate(end) };
  }

  const year = focus.getUTCFullYear();
  const month = focus.getUTCMonth() + 1;
  const start = createSpDate(year, month, 1);
  const end = createSpDate(year, month, getDaysInMonth(year, month));
  return { range_start: formatSpDate(start), range_end: formatSpDate(end) };
}

export function shiftFocusDate(
  focusDate: string,
  view: CalendarGranularity,
  direction: -1 | 1
): string {
  const focus = parseSpDate(focusDate);

  if (view === "day") {
    return formatSpDate(addDays(focus, direction));
  }

  if (view === "week") {
    return formatSpDate(addDays(focus, direction * 7));
  }

  const currentYear = focus.getUTCFullYear();
  const currentMonth = focus.getUTCMonth();
  const currentDay = focus.getUTCDate();
  const targetMonthSeed = new Date(
    Date.UTC(currentYear, currentMonth + direction, 1, SP_OFFSET_HOURS, 0, 0, 0)
  );
  const targetYear = targetMonthSeed.getUTCFullYear();
  const targetMonth = targetMonthSeed.getUTCMonth() + 1;
  const targetDay = Math.min(currentDay, getDaysInMonth(targetYear, targetMonth));
  return formatSpDate(createSpDate(targetYear, targetMonth, targetDay));
}

export function getRangeDateStrings(range: CalendarRange): string[] {
  const result: string[] = [];
  let cursor = parseSpDate(range.range_start);
  const end = parseSpDate(range.range_end);

  while (cursor.getTime() <= end.getTime()) {
    result.push(formatSpDate(cursor));
    cursor = addDays(cursor, 1);
  }

  return result;
}

export function getWeekdayIndexMonday(dateString: string): number {
  return getWeekdayOffsetMonday(parseSpDate(dateString));
}

export function formatRangeLabel(
  range: CalendarRange,
  view: CalendarGranularity
): string {
  const start = parseSpDate(range.range_start);
  const end = parseSpDate(range.range_end);

  if (view === "month") {
    return start.toLocaleDateString("pt-BR", {
      month: "long",
      year: "numeric",
      timeZone: APPOINTMENTS_TIME_ZONE,
    });
  }

  if (view === "day") {
    return start.toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      timeZone: APPOINTMENTS_TIME_ZONE,
    });
  }

  const startLabel = start.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    timeZone: APPOINTMENTS_TIME_ZONE,
  });
  const endLabel = end.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: APPOINTMENTS_TIME_ZONE,
  });

  return `${startLabel} - ${endLabel}`;
}

export function getDateKeyFromIso(isoString: string): string {
  return new Date(isoString).toLocaleDateString("sv", {
    timeZone: APPOINTMENTS_TIME_ZONE,
  });
}

export function formatTimeFromIso(isoString: string): string {
  return new Date(isoString).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: APPOINTMENTS_TIME_ZONE,
  });
}

export function formatDateShort(dateString: string): string {
  return parseSpDate(dateString).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    timeZone: APPOINTMENTS_TIME_ZONE,
  });
}

export function formatWeekdayShort(dateString: string): string {
  return parseSpDate(dateString).toLocaleDateString("pt-BR", {
    weekday: "short",
    timeZone: APPOINTMENTS_TIME_ZONE,
  });
}
