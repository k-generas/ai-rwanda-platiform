import type {
  Enrollment,
  Language,
  LearnerNote,
  LearningStreak,
  ProjectSubmission,
  QuizAttempt
} from '../types';

const MAX_STORED_ACTIVE_DAYS = 35;

export type StreakStatus = 'active' | 'at_risk' | 'idle';

export interface ComputedStreakState {
  currentStreak: number;
  longestStreak: number;
  totalPracticeDays: number;
  lastPracticeDate: string;
  practicedToday: boolean;
  isAtRisk: boolean;
  status: StreakStatus;
  activeDates: string[];
}

export interface WeekPracticeDay {
  dateKey: string;
  shortLabel: string;
  fullLabel: string;
  completed: boolean;
  isToday: boolean;
}

function getTimestampMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts) {
    const fn = (ts as { toMillis?: () => number }).toMillis;
    if (typeof fn === 'function') {
      const val = fn.call(ts);
      return Number.isFinite(val) ? val : 0;
    }
  }
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  if (typeof ts === 'number' && Number.isFinite(ts)) {
    return ts;
  }
  return 0;
}

export function isValidDateKey(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/**
 * Formats an epoch millisecond timestamp as YYYY-MM-DD in Africa/Kigali (UTC+2).
 */
export function getKigaliDateKey(nowMs = Date.now()): string {
  try {
    const formatted = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Kigali',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date(nowMs));
    if (isValidDateKey(formatted)) {
      return formatted;
    }
  } catch {
    // Fallback to fixed Kigali UTC+2 offset
  }
  const kigaliMs = nowMs + 2 * 60 * 60 * 1000;
  return new Date(kigaliMs).toISOString().slice(0, 10);
}

/**
 * Shifts a YYYY-MM-DD calendar key by deltaDays cleanly in UTC calendar space.
 */
export function shiftKigaliDateKey(dateKey: string, deltaDays: number): string {
  if (!isValidDateKey(dateKey)) return getKigaliDateKey();
  const [y, m, d] = dateKey.split('-').map(Number);
  const shiftedMs = Date.UTC(y, m - 1, d + deltaDays);
  return new Date(shiftedMs).toISOString().slice(0, 10);
}

function normalizeDateKeys(dates: string[]): string[] {
  const unique = new Set<string>();
  for (const item of dates) {
    if (typeof item === 'string' && isValidDateKey(item)) {
      unique.add(item);
    }
  }
  return Array.from(unique).sort();
}

function computeLongestRun(sortedDates: string[]): number {
  if (sortedDates.length === 0) return 0;
  let maxRun = 1;
  let run = 1;
  for (let i = 1; i < sortedDates.length; i += 1) {
    if (shiftKigaliDateKey(sortedDates[i - 1], 1) === sortedDates[i]) {
      run += 1;
      if (run > maxRun) maxRun = run;
    } else {
      run = 1;
    }
  }
  return maxRun;
}

function countConsecutiveEndingAt(dateSet: Set<string>, endDateKey: string): number {
  let count = 0;
  let cursor = endDateKey;
  while (dateSet.has(cursor)) {
    count += 1;
    cursor = shiftKigaliDateKey(cursor, -1);
    if (count > 3650) break;
  }
  return count;
}

/**
 * Derives Kigali YYYY-MM-DD activity dates from existing learner records
 * so learners with existing progress start with an accurate baseline.
 */
export function collectFallbackPracticeDates(params: {
  enrollments?: Enrollment[];
  quizAttempts?: QuizAttempt[];
  submissions?: ProjectSubmission[];
  learnerNotes?: LearnerNote[];
}): string[] {
  const dates: string[] = [];
  const pushTs = (ts: unknown) => {
    const ms = getTimestampMillis(ts);
    if (ms > 0) dates.push(getKigaliDateKey(ms));
  };

  for (const enr of params.enrollments ?? []) {
    if (enr.status === 'active' && (enr.completedDays?.length ?? 0) > 0) {
      pushTs(enr.updatedAt);
    }
  }
  for (const qa of params.quizAttempts ?? []) {
    pushTs(qa.createdAt);
  }
  for (const sub of params.submissions ?? []) {
    pushTs(sub.createdAt);
    pushTs(sub.updatedAt);
  }
  for (const note of params.learnerNotes ?? []) {
    pushTs(note.updatedAt);
  }

  return normalizeDateKeys(dates).slice(-MAX_STORED_ACTIVE_DAYS);
}

/**
 * Computes live streak state given stored LearningStreak and optional derived fallback dates.
 */
export function computeStreakMetrics(
  streak: LearningStreak | null,
  fallbackDates: string[] = [],
  todayKey = getKigaliDateKey()
): ComputedStreakState {
  const yesterdayKey = shiftKigaliDateKey(todayKey, -1);
  const mergedDates = normalizeDateKeys([
    ...(streak?.recentActiveDates ?? []),
    ...(streak?.lastPracticeDate && isValidDateKey(streak.lastPracticeDate)
      ? [streak.lastPracticeDate]
      : []),
    ...fallbackDates
  ]).slice(-MAX_STORED_ACTIVE_DAYS);

  const dateSet = new Set(mergedDates);
  const practicedToday = dateSet.has(todayKey);
  const practicedYesterday = dateSet.has(yesterdayKey);
  const lastFromDates = mergedDates.length > 0 ? mergedDates[mergedDates.length - 1] : '';
  const storedLast =
    streak?.lastPracticeDate && isValidDateKey(streak.lastPracticeDate)
      ? streak.lastPracticeDate
      : '';
  const lastPracticeDate =
    lastFromDates >= storedLast ? lastFromDates : storedLast;

  const storedCurrent = Math.max(0, Number(streak?.currentStreak ?? 0));
  const derivedRunToday = practicedToday ? countConsecutiveEndingAt(dateSet, todayKey) : 0;
  const derivedRunYesterday = practicedYesterday
    ? countConsecutiveEndingAt(dateSet, yesterdayKey)
    : 0;

  let currentStreak = 0;
  let status: StreakStatus = 'idle';
  let isAtRisk = false;

  if (practicedToday) {
    currentStreak = Math.max(
      derivedRunToday,
      storedLast === todayKey ? storedCurrent : 0,
      storedLast === yesterdayKey ? storedCurrent + 1 : 0,
      1
    );
    status = 'active';
    isAtRisk = false;
  } else if (practicedYesterday) {
    currentStreak = Math.max(
      derivedRunYesterday,
      storedLast === yesterdayKey ? storedCurrent : 0,
      1
    );
    status = 'at_risk';
    isAtRisk = true;
  } else {
    currentStreak = 0;
    status = 'idle';
    isAtRisk = false;
  }

  const longestStreak = Math.max(
    Number(streak?.longestStreak ?? 0),
    currentStreak,
    computeLongestRun(mergedDates)
  );
  const totalPracticeDays = Math.max(
    Number(streak?.totalPracticeDays ?? 0),
    mergedDates.length,
    currentStreak > 0 ? 1 : 0
  );

  return {
    currentStreak,
    longestStreak,
    totalPracticeDays,
    lastPracticeDate,
    practicedToday,
    isAtRisk,
    status,
    activeDates: mergedDates
  };
}

/**
 * Pure calculation for recording today's practice session into Firestore.
 */
export function recordDailyPracticeUpdate(
  existing: LearningStreak | null,
  userId: string,
  fallbackDates: string[] = [],
  todayKey = getKigaliDateKey()
): { changed: boolean; payload: Omit<LearningStreak, 'updatedAt'> } {
  const alreadyRecordedToday =
    existing?.lastPracticeDate === todayKey &&
    Array.isArray(existing.recentActiveDates) &&
    existing.recentActiveDates.includes(todayKey) &&
    Number(existing.currentStreak ?? 0) >= 1;

  if (alreadyRecordedToday && existing) {
    return {
      changed: false,
      payload: {
        userId: existing.userId || userId,
        currentStreak: existing.currentStreak,
        longestStreak: Math.max(existing.longestStreak, existing.currentStreak),
        lastPracticeDate: todayKey,
        totalPracticeDays: Math.max(existing.totalPracticeDays, existing.recentActiveDates.length),
        recentActiveDates: existing.recentActiveDates.slice(-MAX_STORED_ACTIVE_DAYS)
      }
    };
  }

  const metricsBefore = computeStreakMetrics(existing, fallbackDates, todayKey);
  const nextDates = normalizeDateKeys([...metricsBefore.activeDates, todayKey]).slice(
    -MAX_STORED_ACTIVE_DAYS
  );
  const nextSet = new Set(nextDates);
  const yesterdayKey = shiftKigaliDateKey(todayKey, -1);

  const runEndingToday = countConsecutiveEndingAt(nextSet, todayKey);
  const carriedStreak =
    existing?.lastPracticeDate === yesterdayKey
      ? Math.max(1, Number(existing.currentStreak ?? 0) + 1)
      : existing?.lastPracticeDate === todayKey
        ? Math.max(1, Number(existing.currentStreak ?? 0))
        : 1;

  const nextCurrent = Math.min(3650, Math.max(runEndingToday, carriedStreak));
  const nextLongest = Math.min(
    3650,
    Math.max(metricsBefore.longestStreak, nextCurrent, computeLongestRun(nextDates))
  );
  const hadTodayBefore = metricsBefore.practicedToday;
  const nextTotal = Math.min(
    3650,
    Math.max(
      hadTodayBefore ? metricsBefore.totalPracticeDays : metricsBefore.totalPracticeDays + 1,
      nextDates.length
    )
  );

  return {
    changed: true,
    payload: {
      userId,
      currentStreak: nextCurrent,
      longestStreak: nextLongest,
      lastPracticeDate: todayKey,
      totalPracticeDays: nextTotal,
      recentActiveDates: nextDates
    }
  };
}

/**
 * Builds the 7-day trailing practice strip ending on todayKey in Kigali time.
 */
export function buildTrailingWeekDays(
  activeDates: string[],
  lang: Language = 'en',
  todayKey = getKigaliDateKey()
): WeekPracticeDay[] {
  const activeSet = new Set(activeDates);
  const days: WeekPracticeDay[] = [];
  const locale = lang === 'rw' ? 'rw-RW' : 'en-US';

  for (let offset = -6; offset <= 0; offset += 1) {
    const key = shiftKigaliDateKey(todayKey, offset);
    const [y, m, d] = key.split('-').map(Number);
    const utcDate = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
    let shortLabel = key.slice(8);
    let fullLabel = key;
    try {
      shortLabel = new Intl.DateTimeFormat(locale, {
        weekday: 'short',
        timeZone: 'Africa/Kigali'
      })
        .format(utcDate)
        .slice(0, 3);
      fullLabel = new Intl.DateTimeFormat(locale, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        timeZone: 'Africa/Kigali'
      }).format(utcDate);
    } catch {
      // keep fallback labels
    }

    days.push({
      dateKey: key,
      shortLabel,
      fullLabel,
      completed: activeSet.has(key),
      isToday: offset === 0
    });
  }

  return days;
}

