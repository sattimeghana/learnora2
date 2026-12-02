import React, { useEffect, useState } from 'react';
import { Clock, CheckCircle2, Code2, Save } from 'lucide-react';
import { api, assetUrl } from '../lib/api';
import { LessonPlayer, formatDuration } from './LessonPlayer';
import type { MarathonPlaylist, UserProfile } from '../../shared/types';

interface MarathonsViewProps {
  marathons: MarathonPlaylist[];
  user: UserProfile | null;
  onUserUpdated: (user: UserProfile) => void;
  onRequireAuth: () => void;
  onOpenProblemInIDE: (problemId: string) => void;
}

export const MarathonsView: React.FC<MarathonsViewProps> = ({
  marathons,
  user,
  onUserUpdated,
  onRequireAuth,
  onOpenProblemInIDE,
}) => {
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [selectedId, setSelectedId] = useState<string>(marathons[0]?.id ?? '');
  const [chapterIdx, setChapterIdx] = useState<number>(0);
  const [notes, setNotes] = useState<string>('');
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const filtered =
    subjectFilter === 'all' ? marathons : marathons.filter((m) => m.subjectSlug === subjectFilter);
  const active = marathons.find((m) => m.id === selectedId) ?? filtered[0] ?? marathons[0];
  const activeChapter = active?.chapters[chapterIdx] ?? active?.chapters[0];

  useEffect(() => {
    if (!active || !user) return;
    const saved = user.marathonResume?.[active.id];
    if (saved) {
      setChapterIdx(Math.min(saved.chapterIndex || 0, Math.max(0, active.chapters.length - 1)));
      setNotes(saved.notes || '');
    } else {
      setChapterIdx(0);
      setNotes('');
    }
  }, [active?.id, user?.id]);

  async function saveProgress(completed = false, seconds = 0) {
    if (!active) return;
    if (!user) {
      onRequireAuth();
      return;
    }
    try {
      const res = await api.saveMarathonProgress(active.id, {
        chapterIndex: chapterIdx,
        seconds,
        notes,
        completed,
      });
      onUserUpdated(res.user);
      setSaveMessage(completed ? 'Marathon marked completed!' : 'Notes & resume checkpoint saved.');
      setTimeout(() => setSaveMessage(null), 2500);
    } catch (err) {
      setSaveMessage((err as Error).message);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="grid lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 flex flex-col justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-sky-600 dark:text-sky-400">
                Complete Subject Marathons · Structured Exam & Revision Tracks
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                Deep-Focus Marathon Playlists
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
                Full-subject revisions, unit-by-unit walkthroughs, pattern programs, output traps, and last-minute exam
                marathons with chapter timestamps, persistent notes, and resume tracking.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { slug: 'all', label: 'All Subjects' },
                { slug: 'c-programming', label: 'C Programming' },
                { slug: 'dsa', label: 'DSA' },
                { slug: 'ads', label: 'ADS' },
              ].map((s) => (
                <button
                  key={s.slug}
                  type="button"
                  onClick={() => {
                    setSubjectFilter(s.slug);
                    const firstMatch = s.slug === 'all' ? marathons[0] : marathons.find((m) => m.subjectSlug === s.slug);
                    if (firstMatch) {
                      setSelectedId(firstMatch.id);
                      setChapterIdx(0);
                    }
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                    subjectFilter === s.slug
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                      : 'border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
          <div className="lg:col-span-5 relative min-h-[190px] bg-slate-900">
            <img
              src={assetUrl('/src/assets/images/academy_marathon_focus_1796142625593.jpg')}
              alt="Focused engineering study desk for marathon revision"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </div>

      {/* Playlist selector */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {filtered.map((m) => {
          const isSelected = active?.id === m.id;
          const isDone = user?.completedMarathons.includes(m.id);
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setSelectedId(m.id);
                setChapterIdx(0);
              }}
              className={`text-left rounded-xl border p-4 transition-colors ${
                isSelected
                  ? 'border-sky-500 bg-sky-50/70 dark:bg-sky-950/30'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-400'
              }`}
            >
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>
                  {m.subjectName} · {m.marathonType}
                </span>
                {isDone && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
              </div>
              <div className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-1.5">{m.title}</div>
              <div className="flex items-center gap-2 text-xs text-slate-500 mt-2 tabular-nums">
                <Clock className="w-3.5 h-3.5" />
                <span>
                  {formatDuration(m.totalDurationSec)} · {m.chapters.length} chapters
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {active && activeChapter && (
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Player + Notes */}
          <div className="lg:col-span-8 space-y-5">
            <LessonPlayer
              key={`${active.id}-${activeChapter.id}`}
              title={`${active.title} — ${activeChapter.title}`}
              subjectName={active.subjectName}
              durationSec={activeChapter.durationSec}
              summary={activeChapter.summary}
              explanation={activeChapter.summary}
              algorithmSteps={activeChapter.keyTakeaways}
              codeSnippet={activeChapter.codeSnippet}
              revisionNotes={activeChapter.keyTakeaways}
              videoUrl={activeChapter.videoUrl || active.videoUrl}
              visualizerType={activeChapter.visualizerType || 'loops'}
              initialSeconds={user?.marathonResume?.[active.id]?.seconds ?? 0}
              completed={Boolean(user?.completedMarathons.includes(active.id))}
              onProgressTick={(sec) => {
                if (user) {
                  api
                    .saveMarathonProgress(active.id, {
                      chapterIndex: chapterIdx,
                      seconds: sec,
                      notes,
                    })
                    .catch(() => {});
                }
              }}
              onMarkComplete={() => saveProgress(true, activeChapter.durationSec)}
            />

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-mono text-sky-600 dark:text-sky-400">
                    Chapter Timestamp {activeChapter.timestampLabel}
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">{activeChapter.title}</h2>
                </div>
                {activeChapter.relatedProblemId && (
                  <button
                    type="button"
                    onClick={() => onOpenProblemInIDE(activeChapter.relatedProblemId!)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white px-3.5 py-2 text-xs font-semibold"
                  >
                    <Code2 className="w-4 h-4" />
                    <span>Open Related Coding Exercise</span>
                  </button>
                )}
              </div>

              <p className="text-sm text-slate-600 dark:text-slate-300">{activeChapter.summary}</p>

              {activeChapter.codeSnippet && (
                <pre className="rounded-lg bg-slate-950 text-slate-100 p-3.5 font-mono text-xs overflow-x-auto">
                  {activeChapter.codeSnippet}
                </pre>
              )}

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    My Marathon Revision Notes
                  </label>
                  <button
                    type="button"
                    onClick={() => saveProgress(false, 0)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Save className="w-3.5 h-3.5" /> Save Notes & Checkpoint
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Write formulas, edge cases, or pointer rules to remember..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-xs text-slate-900 dark:text-slate-100"
                />
                {saveMessage && <div className="text-xs text-emerald-600 dark:text-emerald-400">{saveMessage}</div>}
              </div>
            </div>
          </div>

          {/* Chapter Timestamps Playlist */}
          <div className="lg:col-span-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100">Chapter Timestamps</div>
                <div className="text-xs text-slate-500 mt-0.5">Click any chapter to jump immediately</div>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {active.chapters.map((ch, idx) => {
                  const selected = idx === chapterIdx;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => setChapterIdx(idx)}
                      className={`w-full text-left p-4 transition-colors ${
                        selected
                          ? 'bg-sky-50 dark:bg-sky-950/40'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-mono text-sky-600 dark:text-sky-400">
                        <span>{ch.timestampLabel}</span>
                        <span>{formatDuration(ch.durationSec)}</span>
                      </div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-1">{ch.title}</div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">{ch.summary}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
