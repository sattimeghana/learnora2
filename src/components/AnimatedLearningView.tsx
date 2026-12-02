import React, { useMemo, useState } from 'react';
import { PlayCircle, Code2, CheckCircle2 } from 'lucide-react';
import { LessonPlayer, formatDuration } from './LessonPlayer';
import { AnimatedVisualizer } from './AnimatedVisualizer';
import type { Course, UserProfile } from '../../shared/types';

interface AnimatedLearningViewProps {
  courses: Course[];
  user: UserProfile | null;
  onOpenProblemInIDE: (problemId: string) => void;
}

export const AnimatedLearningView: React.FC<AnimatedLearningViewProps> = ({
  courses,
  user,
  onOpenProblemInIDE,
}) => {
  const [viewMode, setViewMode] = useState<'topics' | 'playground'>('topics');
  const [selectedCourseId, setSelectedCourseId] = useState<string>(courses[0]?.id ?? '');

  const activeCourse = useMemo(
    () => courses.find((c) => c.id === selectedCourseId) ?? courses[0] ?? null,
    [courses, selectedCourseId]
  );

  const courseTopics = useMemo(() => {
    if (!activeCourse) return [];
    return activeCourse.units.flatMap((unit) =>
      unit.topics.map((topic) => ({
        unitTitle: unit.title,
        topic,
      }))
    );
  }, [activeCourse]);

  const [selectedTopicId, setSelectedTopicId] = useState<string>('');

  const activeEntry = useMemo(() => {
    return courseTopics.find((e) => e.topic.id === selectedTopicId) ?? courseTopics[0] ?? null;
  }, [courseTopics, selectedTopicId]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">
            Animated Topic-Wise Learning Studio
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
            Click any subject and topic to watch synchronized animated video explanations, step-by-step code
            walkthroughs, and revision notes—or experiment in the algorithm playground.
          </p>
        </div>

        <div className="flex gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setViewMode('topics')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap ${
              viewMode === 'topics'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Topic Video Lessons
          </button>
          <button
            type="button"
            onClick={() => setViewMode('playground')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap ${
              viewMode === 'playground'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Algorithm Playground (7 Modes)
          </button>
        </div>
      </div>

      {viewMode === 'playground' ? (
        <AnimatedVisualizer initialType="loops" allowModeSwitch={true} />
      ) : (
        <div className="space-y-5">
          {/* Subject Filter Pills (clean horizontal bar) */}
          <div className="flex flex-wrap gap-1.5">
            {courses.map((c) => {
              const active = activeCourse?.id === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setSelectedCourseId(c.id);
                    const firstTopic = c.units[0]?.topics[0]?.id ?? '';
                    setSelectedTopicId(firstTopic);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                      : 'border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {c.shortName}
                </button>
              );
            })}
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            {/* Topic Picker Sidebar */}
            <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden h-fit">
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {activeCourse?.shortName} Topics
                </div>
                <div className="text-xs text-slate-500 mt-0.5">Select a topic to play video &amp; notes</div>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[540px] overflow-y-auto">
                {courseTopics.map(({ unitTitle, topic }) => {
                  const selected = activeEntry?.topic.id === topic.id;
                  const done = user?.completedTopics.includes(topic.id);
                  return (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => setSelectedTopicId(topic.id)}
                      className={`w-full text-left px-4 py-3 flex items-start justify-between gap-2 transition-colors ${
                        selected
                          ? 'bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-200'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[11px] text-slate-500 truncate">{unitTitle}</div>
                        <div className="text-xs font-semibold mt-0.5">{topic.title}</div>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-1 tabular-nums">
                          <PlayCircle className="w-3 h-3 text-sky-600 dark:text-sky-400" />
                          <span>{formatDuration(topic.videoDurationSec)} · Video &amp; Notes</span>
                        </div>
                      </div>
                      {done && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-1" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Topic Video Player & Notes Stage */}
            <div className="lg:col-span-8 space-y-4">
              {activeEntry && activeCourse && (
                <>
                  <LessonPlayer
                    key={activeEntry.topic.id}
                    title={activeEntry.topic.title}
                    subjectName={activeCourse.shortName}
                    durationSec={activeEntry.topic.videoDurationSec}
                    summary={activeEntry.topic.summary}
                    explanation={activeEntry.topic.explanation}
                    realWorldExample={activeEntry.topic.realWorldExample}
                    algorithmSteps={activeEntry.topic.algorithmSteps}
                    codeSnippet={activeEntry.topic.codeExamples[0]?.code}
                    codeLanguage={activeEntry.topic.codeExamples[0]?.language}
                    expectedOutput={activeEntry.topic.codeExamples[0]?.expectedOutput}
                    revisionNotes={activeEntry.topic.revisionNotes}
                    complexity={activeEntry.topic.complexity}
                    videoUrl={activeEntry.topic.videoUrl}
                    visualizerType={activeEntry.topic.visualizerType || 'loops'}
                  />

                  {activeEntry.topic.relatedProblemId && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => onOpenProblemInIDE(activeEntry.topic.relatedProblemId!)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white px-4 py-2 text-xs font-semibold"
                      >
                        <Code2 className="w-4 h-4" />
                        <span>Practice Related Problem in IDE</span>
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
