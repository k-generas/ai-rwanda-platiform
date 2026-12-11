import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, X } from 'lucide-react';
import type { Language, LearningStreak } from '../types';
import {
  buildTrailingWeekDays,
  computeStreakMetrics,
  type StreakStatus
} from '../lib/streak';

interface LearnerStreakTrackerProps {
  lang: Language;
  streak: LearningStreak | null;
  fallbackDates?: string[];
  primaryCourseId?: string | null;
  primaryNextDay?: number | null;
  busy?: boolean;
  onLogPracticeToday: () => Promise<void> | void;
  onOpenLesson?: (courseId: string, day: number) => void;
  onBrowseCourses?: () => void;
}

export function StreakFlameIcon({
  status,
  className = 'w-5 h-5'
}: {
  status: StreakStatus;
  className?: string;
}) {
  if (status === 'active') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className={className}
      >
        <path
          d="M12.3 2.2c.4 2.4-.7 4.2-2 5.6-1.2 1.3-2.3 2.5-2.3 4.3 0 1.4.8 2.6 2 3.2-.2-.9 0-1.9.7-2.6.6-.6 1.5-.9 2.3-1.7.6-.6 1-1.4 1.1-2.2 2 1.3 3.9 3.6 3.9 6.5 0 3.7-2.7 6.5-6.2 6.5-3.6 0-6.3-2.7-6.3-6.4 0-3.2 1.9-5.7 3.8-7.7 1.3-1.4 2.5-3.1 3-5.5Z"
          fill="#EA580C"
        />
        <path
          d="M12.4 10.6c-.4 1.3-1.6 2-2.2 3.1-.5.9-.5 2.1.2 3.1.6.9 1.6 1.4 2.7 1.4 1.8 0 3.1-1.4 3.1-3.3 0-1.9-1.4-3.3-3.8-4.3Z"
          fill="#F59E0B"
        />
        <path
          d="M12.7 14c-.6.6-1 1.2-1 2 0 .9.7 1.6 1.6 1.6.9 0 1.5-.7 1.5-1.6 0-1-.8-1.6-2.1-2Z"
          fill="#FEF3C7"
        />
      </svg>
    );
  }

  if (status === 'at_risk') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className={className}
      >
        <path
          d="M12.3 2.5c.4 2.3-.7 4-2 5.4-1.2 1.3-2.3 2.5-2.3 4.3 0 1.3.7 2.5 1.8 3.1-.2-.8 0-1.8.7-2.4.6-.6 1.4-.9 2.2-1.7.6-.6 1-1.3 1.1-2.1 1.9 1.2 3.7 3.4 3.7 6.3 0 3.5-2.6 6.2-6 6.2-3.4 0-6-2.6-6-6.2 0-3.1 1.8-5.5 3.7-7.4 1.3-1.4 2.5-3.1 3.1-5.5Z"
          fill="#FFFBEB"
          stroke="#D97706"
          strokeWidth="1.65"
          strokeLinejoin="round"
        />
        <path
          d="M12.4 12.2c-.8.8-1.2 1.6-1.2 2.6 0 1.2.9 2.1 2 2.1s2-.9 2-2.1c0-1.2-.9-2-2.8-2.6Z"
          fill="#F59E0B"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M12.3 2.5c.4 2.3-.7 4-2 5.4-1.2 1.3-2.3 2.5-2.3 4.3 0 1.3.7 2.5 1.8 3.1-.2-.8 0-1.8.7-2.4.6-.6 1.4-.9 2.2-1.7.6-.6 1-1.3 1.1-2.1 1.9 1.2 3.7 3.4 3.7 6.3 0 3.5-2.6 6.2-6 6.2-3.4 0-6-2.6-6-6.2 0-3.1 1.8-5.5 3.7-7.4 1.3-1.4 2.5-3.1 3.1-5.5Z"
        fill="#F4F5F7"
        stroke="#6E6E78"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function LearnerStreakTracker({
  lang,
  streak,
  fallbackDates = [],
  primaryCourseId = null,
  primaryNextDay = null,
  busy = false,
  onLogPracticeToday,
  onOpenLesson,
  onBrowseCourses
}: LearnerStreakTrackerProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const metrics = useMemo(
    () => computeStreakMetrics(streak, fallbackDates),
    [streak, fallbackDates]
  );

  const weekDays = useMemo(
    () => buildTrailingWeekDays(metrics.activeDates, lang),
    [metrics.activeDates, lang]
  );

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const countLabel =
    lang === 'en'
      ? `${metrics.currentStreak}d streak`
      : `Iminsi ${metrics.currentStreak}`;

  const statusText =
    metrics.status === 'active'
      ? lang === 'en'
        ? 'Practiced today'
        : 'Wize uyu munsi'
      : metrics.status === 'at_risk'
        ? lang === 'en'
          ? 'Practice today'
          : 'Iga uyu munsi'
        : lang === 'en'
          ? 'Start streak'
          : 'Tangira uyu munsi';

  const buttonTheme =
    metrics.status === 'active'
      ? 'bg-[#FFF7ED] border-[#EA580C]/30 hover:border-[#EA580C]/50 text-[#0D0D0F]'
      : metrics.status === 'at_risk'
        ? 'bg-[#FFFBEB] border-[#D97706]/35 hover:border-[#D97706]/60 text-[#0D0D0F]'
        : 'bg-[#F9F9FB] border-black/[0.08] hover:border-black/20 text-[#0D0D0F]';

  const statusTextTone =
    metrics.status === 'active'
      ? 'text-[#C2410C]'
      : metrics.status === 'at_risk'
        ? 'text-[#92400E]'
        : 'text-[#5D5D66]';

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={
          lang === 'en'
            ? `Daily learning streak: ${metrics.currentStreak} days, ${statusText}`
            : `Uruhererekane rwo kwiga buri munsi: iminsi ${metrics.currentStreak}, ${statusText}`
        }
        className={`min-h-[44px] px-3 py-1.5 rounded-xl border transition-colors flex items-center gap-2.5 text-left whitespace-nowrap ${buttonTheme}`}
      >
        <span className="w-7 h-7 rounded-lg bg-white border border-black/[0.06] flex items-center justify-center shrink-0">
          <StreakFlameIcon status={metrics.status} className="w-4.5 h-4.5" />
        </span>
        <span className="leading-tight">
          <span className="block text-[13px] font-semibold font-mono tabular-nums text-[#0D0D0F]">
            {countLabel}
          </span>
          <span className={`block text-[11px] font-medium ${statusTextTone}`}>
            {statusText}
          </span>
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={lang === 'en' ? 'Daily Learning Streak' : 'Uruhererekane rwo Kwiga'}
          className="fixed inset-x-4 top-20 sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[344px] z-40 bg-white border border-black/[0.1] rounded-2xl shadow-lg p-4 space-y-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#F9F9FB] border border-black/[0.07] flex items-center justify-center shrink-0">
                <StreakFlameIcon status={metrics.status} className="w-6 h-6" />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5D5D66]">
                  {lang === 'en' ? 'Daily Practice Streak' : 'Kwiga Buri Munsi'}
                </p>
                <p className="text-[20px] font-display font-bold tracking-[-0.02em] leading-tight text-[#0D0D0F] font-mono tabular-nums">
                  {metrics.currentStreak}{' '}
                  <span className="font-sans text-[14px] font-semibold text-[#5D5D66]">
                    {lang === 'en'
                      ? metrics.currentStreak === 1
                        ? 'day'
                        : 'days'
                      : 'iminsi'}
                  </span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={lang === 'en' ? 'Close streak panel' : 'Funga'}
              className="p-1.5 rounded-lg text-[#5D5D66] hover:text-[#0D0D0F] hover:bg-[#F4F5F7]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-[13px] leading-relaxed text-[#5D5D66]">
            {metrics.status === 'active'
              ? lang === 'en'
                ? 'Today’s AI practice is logged. Return tomorrow to keep your flame burning.'
                : 'Wize uyu munsi byamaze kubikwa. Garuka ejo ukomeze uruhererekane rwawe.'
              : metrics.status === 'at_risk'
                ? lang === 'en'
                  ? `You have a ${metrics.currentStreak}-day streak waiting. Complete a lesson, quiz, or quick check-in today.`
                  : `Ufite iminsi ${metrics.currentStreak} ikurikiranye. Kora isomo cyangwa isuzuma uyu munsi kugira ngo itagenda.`
                : lang === 'en'
                  ? 'Practice a few minutes each day—complete a lesson, quiz, note, or daily check-in to light your flame.'
                  : 'Iga iminota mike buri munsi—soza isomo, isuzuma, cyangwa wandike ibyo wize kugira ngo utangire.'}
          </p>

          <div className="grid grid-cols-3 gap-2">
            <div className="bg-[#F9F9FB] border border-black/[0.06] rounded-xl px-2.5 py-2">
              <p className="text-[11px] text-[#5D5D66]">
                {lang === 'en' ? 'Current' : 'Ubu'}
              </p>
              <p className="text-[16px] font-mono font-bold tabular-nums text-[#0D0D0F] mt-0.5">
                {metrics.currentStreak}d
              </p>
            </div>
            <div className="bg-[#F9F9FB] border border-black/[0.06] rounded-xl px-2.5 py-2">
              <p className="text-[11px] text-[#5D5D66]">
                {lang === 'en' ? 'Best' : 'Indashyikirwa'}
              </p>
              <p className="text-[16px] font-mono font-bold tabular-nums text-[#0D0D0F] mt-0.5">
                {metrics.longestStreak}d
              </p>
            </div>
            <div className="bg-[#F9F9FB] border border-black/[0.06] rounded-xl px-2.5 py-2">
              <p className="text-[11px] text-[#5D5D66]">
                {lang === 'en' ? 'Total days' : 'Iminsi yose'}
              </p>
              <p className="text-[16px] font-mono font-bold tabular-nums text-[#0D0D0F] mt-0.5">
                {metrics.totalPracticeDays}
              </p>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[12px] font-semibold text-[#0D0D0F]">
                {lang === 'en' ? 'Last 7 days (Kigali)' : 'Iminsi 7 ishize (Kigali)'}
              </span>
              <span className="text-[11px] font-mono tabular-nums text-[#5D5D66]">
                {weekDays.filter((d) => d.completed).length}/7
              </span>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {weekDays.map((day) => (
                <div
                  key={day.dateKey}
                  title={day.fullLabel}
                  className={`rounded-lg py-2 px-1 text-center border ${
                    day.completed
                      ? 'bg-[#FFF7ED] border-[#EA580C]/35 text-[#C2410C]'
                      : day.isToday
                        ? 'bg-white border-[#0D0D0F]/35 text-[#0D0D0F]'
                        : 'bg-[#F9F9FB] border-black/[0.06] text-[#6E6E78]'
                  }`}
                >
                  <span className="block text-[10px] font-medium truncate">
                    {day.shortLabel}
                  </span>
                  <span className="mt-1 mx-auto w-5 h-5 rounded-md flex items-center justify-center">
                    {day.completed ? (
                      <Check className="w-3.5 h-3.5 text-[#C2410C]" strokeWidth={2.4} />
                    ) : (
                      <span
                        aria-hidden="true"
                        className={`w-3 h-[1.5px] rounded-xs ${
                          day.isToday ? 'bg-[#0D0D0F]/45' : 'bg-black/20'
                        }`}
                      />
                    )}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-1 flex flex-col gap-2">
            {!metrics.practicedToday ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void onLogPracticeToday()}
                className="w-full min-h-[42px] px-4 py-2 text-[14px] font-semibold text-white bg-[#0D7A5F] hover:bg-[#095945] disabled:opacity-60 rounded-xl transition-colors"
              >
                {busy
                  ? lang === 'en'
                    ? 'Saving...'
                    : 'Birimo kubikwa...'
                  : lang === 'en'
                    ? 'Log Today’s Practice'
                    : 'Andika ko wize uyu munsi'}
              </button>
            ) : (
              <div className="text-[12px] font-medium text-[#0D7A5F] bg-[#ECFDF5] border border-[#0D7A5F]/20 rounded-xl px-3 py-2 text-center">
                {lang === 'en'
                  ? 'Daily goal reached — flame lit for today'
                  : 'Intego y’uyu munsi yagezweho'}
              </div>
            )}

            {primaryCourseId && primaryNextDay && onOpenLesson ? (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenLesson(primaryCourseId, primaryNextDay);
                }}
                className="w-full min-h-[40px] px-3 py-2 text-[13px] font-medium text-[#0D0D0F] bg-[#F4F5F7] hover:bg-black/[0.07] rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                {lang === 'en'
                  ? `Continue Day ${primaryNextDay}`
                  : `Komeza Umunsi ${primaryNextDay}`}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              onBrowseCourses && (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onBrowseCourses();
                  }}
                  className="w-full min-h-[40px] px-3 py-2 text-[13px] font-medium text-[#0D0D0F] bg-[#F4F5F7] hover:bg-black/[0.07] rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  {lang === 'en' ? 'Browse Courses' : 'Reba Amasomo'}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
}
