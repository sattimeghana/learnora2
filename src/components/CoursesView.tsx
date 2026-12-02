import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  BookOpen,
  Code2,
  ChevronRight,
  Clock,
  HelpCircle,
} from 'lucide-react';
import { api } from '../lib/api';
import { LessonPlayer, formatDuration } from './LessonPlayer';
import type { Course, TopicItem, UserProfile } from '../../shared/types';

interface CoursesViewProps {
  courses: Course[];
  initialSlug?: string | null;
  user: UserProfile | null;
  onUserUpdated: (user: UserProfile) => void;
  onRequireAuth: () => void;
  onOpenProblemInIDE: (problemId: string) => void;
  onOpenQuizForSubject: (subjectSlug: string) => void;
}

export const CoursesView: React.FC<CoursesViewProps> = ({
  courses,
  initialSlug = null,
  user,
  onUserUpdated,
  onRequireAuth,
  onOpenProblemInIDE,
  onOpenQuizForSubject,
}) => {
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);
  const [selectedExampleIdx, setSelectedExampleIdx] = useState(0);
  const [mcqAnswers, setMcqAnswers] = useState<Record<string, number>>({});
  const [personalNotes, setPersonalNotes] = useState<Record<string, string>>({});
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (initialSlug) {
      const match = courses.find((c) => c.slug === initialSlug);
      if (match) {
        setSelectedCourseId(match.id);
        setSelectedTopicId(match.units[0]?.topics[0]?.id ?? null);
        return;
      }
    }
    setSelectedCourseId(null);
  }, [initialSlug, courses]);

  const activeCourse = courses.find((c) => c.id === selectedCourseId) ?? null;

  let activeTopic: TopicItem | null = null;
  if (activeCourse) {
    for (const unit of activeCourse.units) {
      const found = unit.topics.find((t) => t.id === selectedTopicId);
      if (found) {
        activeTopic = found;
        break;
      }
    }
    if (!activeTopic) {
      activeTopic = activeCourse.units[0]?.topics[0] ?? null;
    }
  }

  async function handleEnroll(courseId: string) {
    if (!user) {
      onRequireAuth();
      return;
    }
    try {
      const res = await api.enrollCourse(courseId);
      onUserUpdated(res.user);
      setStatusMsg('Enrolled in course. Progress tracking is active.');
    } catch (err) {
      setStatusMsg((err as Error).message);
    }
  }

  async function handleCompleteTopic(courseId: string, topicId: string) {
    if (!user) {
      onRequireAuth();
      return;
    }
    try {
      const res = await api.completeTopic(courseId, topicId);
      onUserUpdated(res.user);
      setStatusMsg('Topic marked completed.');
    } catch (err) {
      setStatusMsg((err as Error).message);
    }
  }

  if (!activeCourse) {
    return (
      <div className="space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">
              Programming Learning Academy
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
              Nine structured engineering tracks with unit-wise lessons, animated visualizers, multi-language examples,
              MCQs, and integrated coding labs.
            </p>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {courses.length} Paths · {courses.reduce((acc, c) => acc + c.units.reduce((u, x) => u + x.topics.length, 0), 0)} Topics
          </div>
        </div>

        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
          {courses.map((course) => {
            const totalTopics = course.units.reduce((acc, u) => acc + u.topics.length, 0);
            const completedCount = course.units.reduce(
              (acc, u) => acc + u.topics.filter((t) => user?.completedTopics.includes(t.id)).length,
              0
            );
            const isEnrolled = user?.enrolledCourses.includes(course.id);

            return (
              <div
                key={course.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4 hover:border-sky-500/60 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>{course.category}</span>
                    <span className="tabular-nums">
                      {course.units.length} Units · {totalTopics} Topics · {course.estimatedHours}h
                    </span>
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">{course.title}</h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{course.description}</p>
                </div>

                <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                  {user && (
                    <div className="flex items-center justify-between text-xs text-slate-500 tabular-nums">
                      <span>{isEnrolled ? 'Enrolled' : 'Not enrolled'}</span>
                      <span>
                        {completedCount} / {totalTopics} completed
                      </span>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCourseId(course.id);
                        setSelectedTopicId(course.units[0]?.topics[0]?.id ?? null);
                        setSelectedExampleIdx(0);
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-3 py-2 text-xs font-semibold hover:opacity-90"
                    >
                      <span>Open Curriculum</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                    {!isEnrolled && (
                      <button
                        type="button"
                        onClick={() => handleEnroll(course.id)}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        Enroll
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const totalCourseTopics = activeCourse.units.reduce((acc, u) => acc + u.topics.length, 0);
  const completedInCourse = activeCourse.units.reduce(
    (acc, u) => acc + u.topics.filter((t) => user?.completedTopics.includes(t.id)).length,
    0
  );
  const isEnrolled = user?.enrolledCourses.includes(activeCourse.id);
  const isTopicCompleted = activeTopic ? Boolean(user?.completedTopics.includes(activeTopic.id)) : false;

  return (
    <div className="space-y-6">
      {/* Course Header */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <button
                type="button"
                onClick={() => setSelectedCourseId(null)}
                className="text-sky-600 dark:text-sky-400 hover:underline font-medium"
              >
                All Courses
              </button>
              <span aria-hidden="true">/</span>
              <span>{activeCourse.category}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{activeCourse.estimatedHours} Hours</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
              {activeCourse.title}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{activeCourse.description}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onOpenQuizForSubject(activeCourse.slug)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <HelpCircle className="w-4 h-4" />
              <span>Subject Quiz</span>
            </button>
            <button
              type="button"
              onClick={() => handleEnroll(activeCourse.id)}
              className={`rounded-lg px-4 py-2 text-xs font-semibold ${
                isEnrolled
                  ? 'bg-emerald-600 text-white'
                  : 'bg-sky-600 hover:bg-sky-700 text-white'
              }`}
            >
              {isEnrolled ? `Enrolled (${completedInCourse}/${totalCourseTopics})` : 'Enroll in Course'}
            </button>
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">Learning Objectives</div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {activeCourse.objectives.map((obj, i) => (
              <div key={i} className="text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-sky-600 shrink-0 mt-0.5" />
                <span>{obj}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-lg border border-sky-200 dark:border-sky-900 bg-sky-50 dark:bg-sky-950/30 px-4 py-2.5 text-xs text-sky-800 dark:text-sky-200">
          {statusMsg}
        </div>
      )}

      {/* Unit Syllabus + Active Topic Stage */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Syllabus Sidebar */}
        <div className="lg:col-span-4 space-y-4">
          {activeCourse.units.map((unit) => (
            <div
              key={unit.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
            >
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">{unit.title}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{unit.description}</div>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {unit.topics.map((topic) => {
                  const selected = activeTopic?.id === topic.id;
                  const done = user?.completedTopics.includes(topic.id);
                  return (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => {
                        setSelectedTopicId(topic.id);
                        setSelectedExampleIdx(0);
                      }}
                      className={`w-full text-left px-4 py-3 flex items-start justify-between gap-2 transition-colors ${
                        selected
                          ? 'bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-200'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{topic.title}</div>
                        <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5 tabular-nums">
                          <Clock className="w-3 h-3" />
                          <span>{formatDuration(topic.videoDurationSec)}</span>
                          <span aria-hidden="true">·</span>
                          <span>Video &amp; Notes</span>
                        </div>
                      </div>
                      {done && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Topic Workspace */}
        <div className="lg:col-span-8 space-y-6">
          {activeTopic && (
            <>
              <LessonPlayer
                key={activeTopic.id}
                title={activeTopic.title}
                subjectName={activeCourse.shortName}
                durationSec={activeTopic.videoDurationSec}
                summary={activeTopic.summary}
                explanation={activeTopic.explanation}
                realWorldExample={activeTopic.realWorldExample}
                algorithmSteps={activeTopic.algorithmSteps}
                codeSnippet={activeTopic.codeExamples[0]?.code}
                codeLanguage={activeTopic.codeExamples[0]?.language}
                expectedOutput={activeTopic.codeExamples[0]?.expectedOutput}
                revisionNotes={activeTopic.revisionNotes}
                complexity={activeTopic.complexity}
                videoUrl={activeTopic.videoUrl}
                visualizerType={activeTopic.visualizerType || 'loops'}
                completed={isTopicCompleted}
                onMarkComplete={() => handleCompleteTopic(activeCourse.id, activeTopic!.id)}
              />

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">{activeTopic.title}</h2>
                    <p className="text-sm text-sky-700 dark:text-sky-300 mt-1">{activeTopic.summary}</p>
                  </div>
                  {activeTopic.relatedProblemId && (
                    <button
                      type="button"
                      onClick={() => onOpenProblemInIDE(activeTopic!.relatedProblemId!)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white px-3.5 py-2 text-xs font-semibold whitespace-nowrap"
                    >
                      <Code2 className="w-4 h-4" />
                      <span>Solve Coding Exercise in IDE</span>
                    </button>
                  )}
                </div>

                <div className="grid md:grid-cols-2 gap-5 text-sm">
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Concept Explanation</h3>
                    <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{activeTopic.explanation}</p>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Real-World Application</h3>
                    <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                      {activeTopic.realWorldExample}
                    </p>
                    {activeTopic.complexity && (
                      <div className="pt-2 font-mono text-xs text-slate-600 dark:text-slate-300">
                        Time: <strong>{activeTopic.complexity.time}</strong> · Space:{' '}
                        <strong>{activeTopic.complexity.space}</strong>
                      </div>
                    )}
                  </div>
                </div>

                {/* Step-by-step algorithm & pseudocode */}
                <div className="grid md:grid-cols-2 gap-5 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
                      Step-by-Step Procedure
                    </h3>
                    <ol className="list-decimal pl-4 space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                      {activeTopic.algorithmSteps.map((s, idx) => (
                        <li key={idx}>{s}</li>
                      ))}
                    </ol>
                  </div>
                  {activeTopic.pseudocode && (
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">Pseudocode</h3>
                      <pre className="rounded-lg bg-slate-950 text-slate-100 p-3.5 font-mono text-xs overflow-x-auto">
                        {activeTopic.pseudocode}
                      </pre>
                    </div>
                  )}
                </div>

                {/* Code Examples */}
                {activeTopic.codeExamples.length > 0 && (
                  <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Code Demonstrations & Expected Outputs
                      </h3>
                      <div className="flex gap-1.5">
                        {activeTopic.codeExamples.map((ex, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setSelectedExampleIdx(idx)}
                            className={`px-2.5 py-1 rounded text-xs font-mono ${
                              selectedExampleIdx === idx
                                ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold'
                                : 'border border-slate-300 dark:border-slate-700'
                            }`}
                          >
                            {ex.language.toUpperCase()}
                          </button>
                        ))}
                      </div>
                    </div>
                    {(() => {
                      const ex = activeTopic.codeExamples[selectedExampleIdx] ?? activeTopic.codeExamples[0];
                      return (
                        <div className="grid md:grid-cols-3 gap-3">
                          <pre className="md:col-span-2 rounded-lg bg-slate-950 text-slate-100 p-4 font-mono text-xs overflow-x-auto">
                            {ex.code}
                          </pre>
                          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5">
                            <div className="text-xs font-semibold text-slate-500 mb-1.5">Expected Output</div>
                            <pre className="font-mono text-xs text-emerald-700 dark:text-emerald-400 whitespace-pre-wrap">
                              {ex.expectedOutput}
                            </pre>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}

                {/* Revision Notes & Interview Q&A */}
                <div className="grid md:grid-cols-2 gap-5 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2 flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5" /> Revision Notes
                      </h3>
                      <ul className="list-disc pl-4 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                        {activeTopic.revisionNotes.map((n, i) => (
                          <li key={i}>{n}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
                        My Topic Notes
                      </label>
                      <textarea
                        rows={3}
                        value={personalNotes[activeTopic.id] || ''}
                        onChange={(e) =>
                          setPersonalNotes((prev) => ({ ...prev, [activeTopic!.id]: e.target.value }))
                        }
                        placeholder={`Jot down key points for ${activeTopic.title}...`}
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                    </div>
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
                      Interview Questions
                    </h3>
                    <div className="space-y-2">
                      {activeTopic.interviewQuestions.map((iq, i) => (
                        <div key={i} className="text-xs">
                          <div className="font-semibold text-slate-800 dark:text-slate-200">{iq.question}</div>
                          <div className="text-slate-600 dark:text-slate-400 mt-0.5">{iq.answer}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Inline Concept Check MCQ */}
                {activeTopic.mcqs.length > 0 && (
                  <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Quick Concept Check
                    </h3>
                    {activeTopic.mcqs.map((q) => {
                      const chosen = mcqAnswers[q.id];
                      return (
                        <div
                          key={q.id}
                          className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-2.5 text-xs"
                        >
                          <div className="font-semibold text-slate-900 dark:text-slate-100">{q.question}</div>
                          <div className="grid sm:grid-cols-2 gap-2">
                            {q.options.map((opt, idx) => {
                              const isChosen = chosen === idx;
                              const isRight = idx === q.correctIndex;
                              return (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => setMcqAnswers((prev) => ({ ...prev, [q.id]: idx }))}
                                  className={`text-left px-3 py-2 rounded-lg border transition-colors ${
                                    chosen === undefined
                                      ? 'border-slate-300 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-900'
                                      : isRight
                                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
                                        : isChosen
                                          ? 'border-red-500 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200'
                                          : 'border-slate-200 dark:border-slate-800 opacity-60'
                                  }`}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                          {chosen !== undefined && (
                            <div className="text-slate-600 dark:text-slate-300 pt-1">
                              <strong>Explanation:</strong> {q.explanation}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
