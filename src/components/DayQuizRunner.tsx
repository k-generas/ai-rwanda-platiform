import React, { useMemo, useState } from 'react';
import { Code2, HelpCircle, RotateCcw, CheckCircle2, XCircle, Play } from 'lucide-react';
import type { DynamicQuiz, Language, QuizQuestionItem } from '../types';
import {
  evaluateCodingTest,
  gradeDynamicQuiz,
  parseQuizQuestions,
  type CodingCheckResult,
  type QuizGradeResult
} from '../lib/domain';
import { AnimatedCheckmark, CompletionRing } from './ProgressVisuals';

interface DayQuizRunnerProps {
  quiz: DynamicQuiz;
  lang: Language;
  dayNumber: number;
  onPassed?: (score: number) => void;
}

const LANG_BADGE_LABELS: Record<string, string> = {
  javascript: 'JavaScript',
  python: 'Python',
  sql: 'SQL',
  html: 'HTML / CSS',
  prompt: 'Prompt Engineering'
};

export function DayQuizRunner({ quiz, lang, dayNumber, onPassed }: DayQuizRunnerProps) {
  const questions = useMemo(() => parseQuizQuestions(quiz.questionsJson), [quiz.questionsJson]);

  const initialAnswers = useMemo(() => {
    const map: Record<string, string | number> = {};
    for (const q of questions) {
      if (q.type === 'coding' && q.starterCode) {
        map[q.id] = q.starterCode;
      }
    }
    return map;
  }, [questions]);

  const [answers, setAnswers] = useState<Record<string, string | number>>(initialAnswers);
  const [codeChecks, setCodeChecks] = useState<Record<string, CodingCheckResult>>({});
  const [openHints, setOpenHints] = useState<Record<string, boolean>>({});
  const [result, setResult] = useState<QuizGradeResult | null>(null);

  if (questions.length === 0) return null;

  const hasCoding = questions.some((q) => q.type === 'coding');
  const answeredCount = questions.filter((q) => {
    const val = answers[q.id];
    if (typeof val === 'number') return true;
    return typeof val === 'string' && val.trim().length > 0;
  }).length;
  const progressPct = Math.round((answeredCount / questions.length) * 100);

  const handleRunCodeCheck = (q: QuizQuestionItem) => {
    const raw = typeof answers[q.id] === 'string' ? (answers[q.id] as string) : '';
    const check = evaluateCodingTest(q, raw);
    setCodeChecks((prev) => ({ ...prev, [q.id]: check }));
  };

  const handleSubmit = () => {
    const nextChecks: Record<string, CodingCheckResult> = { ...codeChecks };
    for (const q of questions) {
      if (q.type === 'coding') {
        const raw = typeof answers[q.id] === 'string' ? (answers[q.id] as string) : '';
        nextChecks[q.id] = evaluateCodingTest(q, raw);
      }
    }
    setCodeChecks(nextChecks);
    const graded = gradeDynamicQuiz(questions, answers, quiz.passThreshold || 70);
    setResult(graded);
    if (graded.passed && onPassed) {
      onPassed(graded.score);
    }
  };

  const handleReset = () => {
    setAnswers(initialAnswers);
    setCodeChecks({});
    setResult(null);
  };

  return (
    <section
      aria-label={lang === 'en' ? `Day ${dayNumber} Interactive Quiz` : `Isuzuma ry'Umunsi wa ${dayNumber}`}
      className="bg-white border border-black/[0.08] rounded-2xl overflow-hidden"
    >
      <div className="bg-[#0D1218] text-white px-5 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-mono uppercase tracking-wider text-[#FAD201]">
            {lang === 'en' ? `Day ${dayNumber} Practice Check` : `Isuzuma ry'Umunsi wa ${dayNumber}`}
            {hasCoding ? ' · MCQ + Code' : ''}
          </p>
          <h3 className="text-[18px] sm:text-[20px] font-bold font-display text-white mt-0.5 truncate">
            {lang === 'en' ? quiz.titleEn : quiz.titleRw || quiz.titleEn}
          </h3>
          {(quiz.descriptionEn || quiz.descriptionRw) && (
            <p className="text-sm text-white/75 mt-0.5">
              {lang === 'en' ? quiz.descriptionEn : quiz.descriptionRw || quiz.descriptionEn}
            </p>
          )}
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <CompletionRing
            value={result ? result.score : progressPct}
            size={52}
            strokeWidth={4.5}
            tone={result ? (result.passed ? 'green' : 'blue') : 'blue'}
            onDark
            ariaLabel={
              result
                ? `${result.score}% quiz score`
                : `${answeredCount} of ${questions.length} answered`
            }
          />
          <div className="text-xs font-mono text-white/80 leading-relaxed">
            <div>
              {questions.length} {lang === 'en' ? 'items' : 'ibibazo'}
            </div>
            <div>
              {lang === 'en' ? `Pass ≥${quiz.passThreshold}%` : `Gutsinda ≥${quiz.passThreshold}%`}
            </div>
          </div>
        </div>
      </div>

      <div className="p-5 sm:p-6 space-y-6">
        {questions.map((q, idx) => {
          const prompt = lang === 'en' ? q.questionEn : q.questionRw || q.questionEn;
          const explanation = lang === 'en' ? q.explanationEn : q.explanationRw || q.explanationEn;
          const val = answers[q.id];
          const isCodeCorrect = codeChecks[q.id]?.passed;
          const isAnswerCorrect = (() => {
            if (!result) return null;
            if (q.type === 'coding') return Boolean(codeChecks[q.id]?.passed);
            if (q.type === 'short_answer') {
              const expected = (q.correctText || '').trim().toLowerCase();
              const actual = typeof val === 'string' ? val.trim().toLowerCase() : '';
              return Boolean(expected && actual && (actual === expected || actual.includes(expected)));
            }
            return typeof val === 'number' && val === q.correctIndex;
          })();

          return (
            <div
              key={q.id}
              className="bg-[#F4F7FA] border border-black/[0.07] rounded-xl p-4 sm:p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className="inline-flex items-center justify-center px-2 py-0.5 rounded bg-[#14191F] text-white text-xs font-mono shrink-0 mt-0.5">
                    Q{idx + 1}
                  </span>
                  <p className="text-[15px] font-semibold text-[#14191F] leading-snug">{prompt}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-mono text-[#5D5D66] tabular-nums">
                    {q.marks || 1} pt{(q.marks || 1) > 1 ? 's' : ''}
                  </span>
                  {result && (
                    <AnimatedCheckmark
                      checked={Boolean(isAnswerCorrect)}
                      size={20}
                      tone={isAnswerCorrect ? 'green' : 'blue'}
                    />
                  )}
                </div>
              </div>

              {q.type === 'coding' ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#5D5D66]">
                    <span className="inline-flex items-center gap-1.5 text-[#007A38] font-semibold">
                      <Code2 className="w-3.5 h-3.5" />
                      <span>{LANG_BADGE_LABELS[q.testLanguage || 'javascript'] || 'Code Test'}</span>
                    </span>
                    <div className="flex items-center gap-3">
                      {(q.codingHintEn || q.codingHintRw) && (
                        <button
                          type="button"
                          onClick={() =>
                            setOpenHints((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                          }
                          className="inline-flex items-center gap-1 text-[#009ADE] hover:underline"
                        >
                          <HelpCircle className="w-3.5 h-3.5" />
                          <span>{lang === 'en' ? 'Hint' : 'Inama'}</span>
                        </button>
                      )}
                      {q.starterCode && (
                        <button
                          type="button"
                          onClick={() => {
                            setAnswers((prev) => ({ ...prev, [q.id]: q.starterCode || '' }));
                            setCodeChecks((prev) => {
                              const copy = { ...prev };
                              delete copy[q.id];
                              return copy;
                            });
                          }}
                          className="inline-flex items-center gap-1 text-[#5D5D66] hover:text-[#14191F]"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>{lang === 'en' ? 'Reset' : 'Subiramo'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {openHints[q.id] && (q.codingHintEn || q.codingHintRw) && (
                    <div className="text-sm text-[#14191F] bg-[#FFFBEB] border border-[#FAD201]/60 rounded-lg px-3 py-2">
                      {lang === 'en' ? q.codingHintEn : q.codingHintRw || q.codingHintEn}
                    </div>
                  )}

                  <textarea
                    rows={6}
                    spellCheck={false}
                    value={typeof val === 'string' ? val : ''}
                    onChange={(e) => {
                      setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }));
                      if (result) setResult(null);
                    }}
                    placeholder={
                      lang === 'en'
                        ? 'Write your code or structured prompt solution here...'
                        : 'Andika kode cyangwa igisubizo cyawe hano...'
                    }
                    className="w-full font-mono text-[13px] leading-relaxed bg-[#0D1218] text-[#F4F7FA] border border-black/20 rounded-xl p-3.5 focus:outline-none focus:ring-2 focus:ring-[#009ADE]"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleRunCodeCheck(q)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold text-white bg-[#009ADE] hover:bg-[#007BB5] rounded-lg transition-colors"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>{lang === 'en' ? 'Run Check' : 'Suzuma Kode'}</span>
                    </button>

                    {codeChecks[q.id] && (
                      <div
                        className={`inline-flex items-center gap-2 text-sm font-medium ${
                          isCodeCorrect ? 'text-[#007A38]' : 'text-[#B45309]'
                        }`}
                      >
                        {isCodeCorrect ? (
                          <>
                            <AnimatedCheckmark checked size={18} tone="green" />
                            <span>
                              {lang === 'en' ? 'All checks passed' : 'Byose byagenze neza'}
                            </span>
                          </>
                        ) : (
                          <>
                            <XCircle className="w-4 h-4 shrink-0" />
                            <span>
                              {codeChecks[q.id].missingPatterns.length > 0
                                ? lang === 'en'
                                  ? `Missing: ${codeChecks[q.id].missingPatterns.join(', ')}`
                                  : `Habura: ${codeChecks[q.id].missingPatterns.join(', ')}`
                                : lang === 'en'
                                  ? 'Output does not match expected solution yet.'
                                  : 'Igisubizo ntigihura n’igitegerejwe.'}
                            </span>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ) : q.type === 'short_answer' ? (
                <input
                  type="text"
                  value={typeof val === 'string' ? val : ''}
                  onChange={(e) => {
                    setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }));
                    if (result) setResult(null);
                  }}
                  placeholder={lang === 'en' ? 'Type your short answer...' : 'Andika igisubizo cyawe...'}
                  className="w-full px-3.5 py-2.5 text-[15px] bg-white border border-black/15 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#007A38]"
                />
              ) : (
                <div className="space-y-2">
                  {(lang === 'en' ? q.optionsEn : q.optionsRw).map((opt, oIdx) => {
                    const displayOpt = opt || q.optionsEn[oIdx] || '';
                    const selected = val === oIdx;
                    const revealCorrect = Boolean(result && oIdx === q.correctIndex);
                    const revealWrong = Boolean(result && selected && oIdx !== q.correctIndex);
                    return (
                      <button
                        key={oIdx}
                        type="button"
                        onClick={() => {
                          setAnswers((prev) => ({ ...prev, [q.id]: oIdx }));
                          if (result) setResult(null);
                        }}
                        className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-[15px] flex items-center justify-between gap-3 transition-colors ${
                          revealCorrect
                            ? 'bg-[#ECFDF5] border-[#007A38] text-[#14191F] font-medium'
                            : revealWrong
                              ? 'bg-[#FEF2F2] border-[#DC2626] text-[#14191F]'
                              : selected
                                ? 'bg-[#14191F] border-[#14191F] text-white font-medium'
                                : 'bg-white border-black/10 text-[#14191F] hover:border-black/30'
                        }`}
                      >
                        <span>{displayOpt}</span>
                        {revealCorrect && <CheckCircle2 className="w-4 h-4 text-[#007A38] shrink-0" />}
                        {revealWrong && <XCircle className="w-4 h-4 text-[#DC2626] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}

              {result && explanation && (
                <p className="text-sm text-[#14191F]/80 bg-white border border-black/[0.06] rounded-lg px-3 py-2">
                  <strong className="font-semibold text-[#14191F]">
                    {lang === 'en' ? 'Explanation: ' : 'Ibisobanuro: '}
                  </strong>
                  {explanation}
                </p>
              )}
            </div>
          );
        })}

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-black/[0.08]">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleSubmit}
              className="px-5 py-2.5 text-[15px] font-semibold text-white bg-[#007A38] hover:bg-[#00662F] rounded-lg transition-colors"
            >
              {lang === 'en' ? 'Check Answers' : 'Suzuma Ibisubizo'}
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="px-4 py-2.5 text-[15px] font-medium text-[#14191F] border border-black/15 rounded-lg hover:border-black/30"
            >
              {lang === 'en' ? 'Reset' : 'Subiramo'}
            </button>
          </div>

          {result && (
            <div className="flex items-center gap-3">
              <AnimatedCheckmark
                checked={result.passed}
                size={26}
                tone={result.passed ? 'green' : 'blue'}
              />
              <div className="text-sm">
                <p className={`font-bold ${result.passed ? 'text-[#007A38]' : 'text-[#B45309]'}`}>
                  {result.passed
                    ? lang === 'en'
                      ? `Passed · ${result.score}%`
                      : `Watsinze · ${result.score}%`
                    : lang === 'en'
                      ? `Score: ${result.score}% (Need ≥${quiz.passThreshold}%)`
                      : `Amanota: ${result.score}% (Bisaba ≥${quiz.passThreshold}%)`}
                </p>
                <p className="text-[#5D5D66] font-mono tabular-nums">
                  {result.correctCount}/{result.totalQuestions}{' '}
                  {lang === 'en' ? 'correct' : 'byiza'} · {result.earnedMarks}/{result.totalMarks}{' '}
                  pts
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
