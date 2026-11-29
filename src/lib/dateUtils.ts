import type { DateRangeFilter, WorkoutEntry } from '../types/workout';

export function getTodayDateString(): string {
  const now = new Date();
  return formatDateLocal(now);
}

export function formatDateLocal(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateLocal(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function formatDisplayDate(dateStr: string): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const date = parseDateLocal(dateStr);
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortDate(dateStr: string): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const date = parseDateLocal(dateStr);
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export function addDays(dateStr: string, days: number): string {
  const d = parseDateLocal(dateStr);
  d.setDate(d.getDate() + days);
  return formatDateLocal(d);
}

export function getStartOfWeek(dateStr: string): string {
  const d = parseDateLocal(dateStr);
  const day = d.getDay(); // 0 (Sun) - 6 (Sat)
  const diffToMonday = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diffToMonday);
  return formatDateLocal(d);
}

export function getWeekDates(anchorDateStr: string): string[] {
  const start = getStartOfWeek(anchorDateStr);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function getMonthGridDates(year: number, monthIndex: number): Array<{ dateStr: string; inMonth: boolean }> {
  const firstOfMonth = new Date(year, monthIndex, 1);
  const startDayOfWeek = firstOfMonth.getDay(); // 0=Sun
  const offset = startDayOfWeek === 0 ? 6 : startDayOfWeek - 1; // Monday-first grid
  const gridStart = new Date(year, monthIndex, 1 - offset);

  const cells: Array<{ dateStr: string; inMonth: boolean }> = [];
  for (let i = 0; i < 42; i++) {
    const cellDate = new Date(gridStart);
    cellDate.setDate(gridStart.getDate() + i);
    cells.push({
      dateStr: formatDateLocal(cellDate),
      inMonth: cellDate.getMonth() === monthIndex,
    });
  }
  return cells;
}

export function isDateInRange(dateStr: string, range: DateRangeFilter): boolean {
  if (range === 'all') return true;
  const todayStr = getTodayDateString();
  const today = parseDateLocal(todayStr);
  const target = parseDateLocal(dateStr);

  if (range === 'week') {
    const startOfWeek = parseDateLocal(getStartOfWeek(todayStr));
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);
    return target >= startOfWeek && target <= endOfWeek;
  }

  if (range === 'month') {
    return (
      target.getFullYear() === today.getFullYear() &&
      target.getMonth() === today.getMonth()
    );
  }

  if (range === 'year') {
    return target.getFullYear() === today.getFullYear();
  }

  return true;
}

export function calculateWorkoutStreaks(workouts: WorkoutEntry[]): {
  currentStreak: number;
  longestStreak: number;
} {
  if (workouts.length === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  const uniqueDates = Array.from(new Set(workouts.map((w) => w.date))).sort();
  if (uniqueDates.length === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  // Calculate longest consecutive-day streak
  let longestStreak = 1;
  let running = 1;
  for (let i = 1; i < uniqueDates.length; i++) {
    const prevPlusOne = addDays(uniqueDates[i - 1], 1);
    if (prevPlusOne === uniqueDates[i]) {
      running += 1;
      if (running > longestStreak) longestStreak = running;
    } else {
      running = 1;
    }
  }

  // Calculate current active streak (ending today or yesterday)
  const dateSet = new Set(uniqueDates);
  const todayStr = getTodayDateString();
  const yesterdayStr = addDays(todayStr, -1);

  let cursor = dateSet.has(todayStr)
    ? todayStr
    : dateSet.has(yesterdayStr)
      ? yesterdayStr
      : '';

  let currentStreak = 0;
  while (cursor && dateSet.has(cursor)) {
    currentStreak += 1;
    cursor = addDays(cursor, -1);
  }

  return { currentStreak, longestStreak };
}

export function convertWeight(value: number, from: 'LBS' | 'KG', to: 'LBS' | 'KG'): number {
  if (from === to) return value;
  if (from === 'KG' && to === 'LBS') return Math.round(value * 2.20462 * 10) / 10;
  return Math.round((value / 2.20462) * 10) / 10;
}
