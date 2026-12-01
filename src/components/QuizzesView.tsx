import React, { useEffect, useState } from 'react';
import { Clock, CheckCircle2, XCircle, Shuffle, ArrowRight } from 'lucide-react';
import { api } from '../lib/api';
import type { Quiz, QuizAttemptRecord, QuizQuestion, UserProfile } from '../../shared/types';

interface QuizzesViewProps {
  quizzes: Quiz[];
  attempts: QuizAttemptRecord[];
  initialSubjectSlug?: string | null;
  user: UserProfile | null;
  onUserUpdated: (user: UserProfile) => void;
  onAttemptRecorded: (attempt: QuizAttemptRecord) => void;
  onRequireAuth: () => void;
  onRecommendCourse: (subjectSlug: string) => void;
}

export const QuizzesView: React.FC<QuizzesViewProps> = ({
  quizzes,
  attempts,
  initialSubjectSlug = null,
  user,
  onUserUpdated,
  onAttemptRecorded,
  onRequireAuth,
  onRecommendCourse,
}) => {
  const [selectedQuizId, setSelectedQuizId] = useState<string | null>(null);
  const [randomize, setRandomize] = useState(true);
  const [activeQuestions, setActiveQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [startedAt, setStartedAt] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{
    attempt: QuizAttemptRecord;
    breakdown: {
      questionId: string;
      topic: string;
      chosenIndex: number;
      correctIndex: number;
      isCorrect: boolean;
      explanation: string;
    }[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filteredQuizzes = initialSubjectSlug
    ? quizzes.filter((q) => q.subjectSlug === initialSubjectSlug)
    : quizzes;
  const visibleQuizzes = filteredQuizzes.length > 0 ? filteredQuizzes : quizzes;
  const activeQuiz = quizzes.find((q) => q.id === selectedQuizId) ?? null;

  useEffect(() => {
    if (!activeQuiz || result) return;
    if (secondsLeft <= 0) return;
    const id = setInterval(() => {
      setSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [activeQuiz?.id, result, secondsLeft]);

  function startQuiz(quiz: Quiz) {
    const qs = [...quiz.questions];
    if (randomize) {
      for (let i = qs.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [qs[i], qs[j]] = [qs[j], qs[i]];
      }
    }
    setSelectedQuizId(quiz.id);
    setActiveQuestions(qs);
    setAnswers({});
    setResult(null);
    setError(null);
    setSecondsLeft(quiz.durationMinutes * 60);
    setStartedAt(Date.now());
  }

  async function submitQuiz() {
    if (!activeQuiz) return;
    if (!user) {
      onRequireAuth();
      return;
    }
    setSubmitting(true);
    setError(null);
    const timeTakenSec = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
    try {
      const res = await api.submitQuizAttempt(activeQuiz.id, { answers, timeTakenSec });
      setResult({ attempt: res.attempt, breakdown: res.breakdown });
      onAttemptRecorded(res.attempt);
      if (res.user) onUserUpdated(res.user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  if (!activeQuiz) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">Quizzes & Timed Assessments</h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Output prediction, debugging challenges, algorithm analysis, and full-subject examinations.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={randomize}
              onChange={(e) => setRandomize(e.target.checked)}
              className="accent-sky-600"
            />
            <Shuffle className="w-3.5 h-3.5" />
            <span>Randomize question order</span>
          </label>
        </div>

        <div className="grid md:grid-cols-3 gap-5">
          {visibleQuizzes.map((q) => (
            <div
              key={q.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="text-xs text-slate-500">
                  {q.subjectName} · {q.quizMode}
                </div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-1">{q.title}</h2>
                <div className="flex items-center gap-3 text-xs text-slate-500 mt-3 tabular-nums">
                  <span>{q.questions.length} Questions</span>
                  <span aria-hidden="true">·</span>
                  <span>{q.durationMinutes} min limit</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => startQuiz(q)}
                className="w-full rounded-lg bg-sky-600 hover:bg-sky-700 text-white py-2 text-xs font-semibold"
              >
                Start Timed Assessment
              </button>
            </div>
          ))}
        </div>

        {attempts.length > 0 && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Past Quiz Results</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <tr>
                    <th className="py-2 pr-4">Quiz</th>
                    <th className="py-2 pr-4 text-right">Score</th>
                    <th className="py-2 pr-4 text-right">Percentage</th>
                    <th className="py-2 pr-4 text-right">Time Taken</th>
                    <th className="py-2">Topics to Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {attempts.map((a) => (
                    <tr key={a.id}>
                      <td className="py-2 pr-4 font-semibold">{a.quizTitle}</td>
                      <td className="py-2 pr-4 font-mono tabular-nums text-right">
                        {a.score}/{a.totalQuestions}
                      </td>
                      <td className="py-2 pr-4 font-mono tabular-nums text-right font-semibold">{a.percentage}%</td>
                      <td className="py-2 pr-4 font-mono tabular-nums text-right">{a.timeTakenSec}s</td>
                      <td className="py-2 text-slate-500">
                        {a.weakTopics.length > 0 ? a.weakTopics.join(', ') : 'All topics strong'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    );
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <div>
          <button
            type="button"
            onClick={() => setSelectedQuizId(null)}
            className="text-xs text-sky-600 dark:text-sky-400 hover:underline font-medium"
          >
            &lt;- Back to All Quizzes
          </button>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1">{activeQuiz.title}</h1>
        </div>
        {!result && (
          <div className="flex items-center gap-2 font-mono text-sm font-bold tabular-nums text-slate-800 dark:text-slate-200">
            <Clock className="w-4 h-4 text-sky-600" />
            <span>
              {mm}:{ss}
            </span>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {result && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <div className="text-xs text-slate-500">Marks Obtained</div>
              <div className="text-2xl font-mono font-bold tabular-nums">
                {result.attempt.score} / {result.attempt.totalQuestions}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Percentage</div>
              <div className="text-2xl font-mono font-bold tabular-nums text-sky-600">
                {result.attempt.percentage}%
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Correct / Incorrect</div>
              <div className="text-lg font-mono font-bold tabular-nums">
                <span className="text-emerald-600">{result.attempt.score}</span> /{' '}
                <span className="text-red-600">{result.attempt.totalQuestions - result.attempt.score}</span>
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Time Taken</div>
              <div className="text-2xl font-mono font-bold tabular-nums">{result.attempt.timeTakenSec}s</div>
            </div>
          </div>

          {result.attempt.weakTopics.length > 0 && (
            <div className="rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/30 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <span className="font-semibold text-amber-900 dark:text-amber-200">Recommended Revision Topics: </span>
                <span className="text-amber-800 dark:text-amber-300">{result.attempt.weakTopics.join(', ')}</span>
              </div>
              <button
                type="button"
                onClick={() => onRecommendCourse(activeQuiz.subjectSlug)}
                className="inline-flex items-center gap-1 font-semibold text-sky-700 dark:text-sky-300 hover:underline"
              >
                <span>Open {activeQuiz.subjectName} Lessons</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      <div className="space-y-4">
        {activeQuestions.map((q, idx) => {
          const chosen = answers[q.id];
          const itemBreakdown = result?.breakdown.find((b) => b.questionId === q.id);

          return (
            <div
              key={q.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
            >
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>
                  Question {idx + 1} · {q.topic} · {q.questionType}
                </span>
                {itemBreakdown && (
                  <span
                    className={`inline-flex items-center gap-1 font-semibold ${
                      itemBreakdown.isCorrect ? 'text-emerald-600' : 'text-red-600'
                    }`}
                  >
                    {itemBreakdown.isCorrect ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" /> Correct
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4" /> Incorrect
                      </>
                    )}
                  </span>
                )}
              </div>

              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{q.prompt}</div>

              {q.codeSnippet && (
                <pre className="rounded-lg bg-slate-950 text-slate-100 p-3.5 font-mono text-xs overflow-x-auto">
                  {q.codeSnippet}
                </pre>
              )}

              <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
                {q.options.map((opt, optIdx) => {
                  const isSelected = chosen === optIdx;
                  const isCorrect = itemBreakdown?.correctIndex === optIdx;
                  return (
                    <button
                      key={optIdx}
                      type="button"
                      disabled={Boolean(result)}
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                      className={`text-left px-3.5 py-2.5 rounded-lg border transition-colors ${
                        !result
                          ? isSelected
                            ? 'border-sky-600 bg-sky-50 dark:bg-sky-950/40 font-semibold'
                            : 'border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                          : isCorrect
                            ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 font-semibold'
                            : isSelected
                              ? 'border-red-500 bg-red-50 dark:bg-red-950/40'
                              : 'border-slate-200 dark:border-slate-800 opacity-60'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {itemBreakdown && (
                <div className="text-xs text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <strong>Explanation:</strong> {itemBreakdown.explanation}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {!result && (
        <div className="flex justify-end">
          <button
            type="button"
            disabled={submitting}
            onClick={submitQuiz}
            className="rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white px-6 py-2.5 text-sm font-semibold"
          >
            {submitting ? 'Grading Quiz...' : 'Submit Assessment'}
          </button>
        </div>
      )}
    </div>
  );
};
