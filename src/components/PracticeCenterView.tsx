import React, { useMemo, useState } from 'react';
import { Code2, CheckCircle2, Clock, Award, Flame, Search } from 'lucide-react';
import type { PublicCodingProblem } from '../lib/api';
import type { DifficultyLevel, SubmissionRecord, UserProfile } from '../../shared/types';

interface PracticeCenterViewProps {
  problems: PublicCodingProblem[];
  submissions: SubmissionRecord[];
  user: UserProfile | null;
  onOpenProblemInIDE: (problemId: string) => void;
}

export const PracticeCenterView: React.FC<PracticeCenterViewProps> = ({
  problems,
  submissions,
  user,
  onOpenProblemInIDE,
}) => {
  const [category, setCategory] = useState<string>('All');
  const [difficulty, setDifficulty] = useState<'All' | DifficultyLevel>('All');
  const [topicFilter, setTopicFilter] = useState<string>('All');
  const [search, setSearch] = useState('');

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(problems.map((p) => p.category)))],
    [problems]
  );

  const topics = useMemo(() => {
    const base = category === 'All' ? problems : problems.filter((p) => p.category === category);
    return ['All', ...Array.from(new Set(base.map((p) => p.topicTag)))];
  }, [problems, category]);

  const filtered = problems.filter((p) => {
    if (category !== 'All' && p.category !== category) return false;
    if (difficulty !== 'All' && p.difficulty !== difficulty) return false;
    if (topicFilter !== 'All' && p.topicTag !== topicFilter) return false;
    if (
      search.trim() &&
      !p.title.toLowerCase().includes(search.toLowerCase()) &&
      !p.topicTag.toLowerCase().includes(search.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const diffStats = (['Beginner', 'Intermediate', 'Advanced'] as DifficultyLevel[]).map((lvl) => {
    const total = problems.filter((p) => p.difficulty === lvl).length;
    const solved = problems.filter((p) => p.difficulty === lvl && user?.solvedProblems.includes(p.id)).length;
    return { lvl, total, solved };
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">Coding Practice Center</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Filter problems by track, topic, and difficulty. Solve with visible and hidden test verification.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-amber-600 dark:text-amber-400">
            <Flame className="w-4 h-4" />
            <span className="tabular-nums">{user?.streakDays ?? 0}-Day Streak</span>
          </div>
          <div className="flex items-center gap-1.5 font-semibold text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="w-4 h-4" />
            <span className="tabular-nums">
              {user?.solvedProblems.length ?? 0} / {problems.length} Solved
            </span>
          </div>
          <div className="flex items-center gap-1.5 font-semibold text-sky-600 dark:text-sky-400">
            <Award className="w-4 h-4" />
            <span className="tabular-nums">{user?.badges.length ?? 0} Badges</span>
          </div>
        </div>
      </div>

      {/* Difficulty Progress + Badges Strip */}
      <div className="grid sm:grid-cols-3 gap-4">
        {diffStats.map((d) => (
          <div
            key={d.lvl}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4"
          >
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-slate-700 dark:text-slate-300">{d.lvl}</span>
              <span className="font-mono tabular-nums text-slate-500">
                {d.solved} / {d.total}
              </span>
            </div>
            <div className="mt-2 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-sky-600 transition-all"
                style={{ width: `${d.total ? Math.round((d.solved / d.total) * 100) : 0}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search problem title or topic..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-slate-100"
          />
        </div>

        <select
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setTopicFilter('All');
          }}
          aria-label="Filter by category"
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
        >
          {categories.map((c) => (
            <option key={c} value={c}>
              Category: {c}
            </option>
          ))}
        </select>

        <select
          value={topicFilter}
          onChange={(e) => setTopicFilter(e.target.value)}
          aria-label="Filter by topic"
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
        >
          {topics.map((t) => (
            <option key={t} value={t}>
              Topic: {t}
            </option>
          ))}
        </select>

        <div className="flex gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          {(['All', 'Beginner', 'Intermediate', 'Advanced'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setDifficulty(lvl)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap ${
                difficulty === lvl
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>
      </div>

      {/* Problem Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs text-slate-500">
            <tr>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Problem</th>
              <th className="px-4 py-3 font-semibold">Track & Topic</th>
              <th className="px-4 py-3 font-semibold">Difficulty</th>
              <th className="px-4 py-3 font-semibold text-right">Tests</th>
              <th className="px-4 py-3 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((p) => {
              const solved = user?.solvedProblems.includes(p.id);
              const attempted = user?.attemptedProblems.includes(p.id);
              return (
                <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3 text-xs font-semibold">
                    {solved ? (
                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="w-4 h-4" /> Solved
                      </span>
                    ) : attempted ? (
                      <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                        <Clock className="w-4 h-4" /> Attempted
                      </span>
                    ) : (
                      <span className="text-slate-400">Unsolved</span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">{p.title}</td>
                  <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                    {p.category} · {p.topicTag}
                  </td>
                  <td className="px-4 py-3 text-xs font-medium text-slate-700 dark:text-slate-300">{p.difficulty}</td>
                  <td className="px-4 py-3 text-xs font-mono tabular-nums text-right text-slate-500">
                    {p.testCases.length} + {p.hiddenTestCount ?? 0} hidden
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => onOpenProblemInIDE(p.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white px-3 py-1.5 text-xs font-semibold whitespace-nowrap"
                    >
                      <Code2 className="w-3.5 h-3.5" />
                      <span>Solve</span>
                    </button>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-500">
                  No problems match your active filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Recent Submissions */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">My Submission History</h2>
        {!user ? (
          <p className="text-xs text-slate-500">Sign in to record and view your submission history.</p>
        ) : submissions.length === 0 ? (
          <p className="text-xs text-slate-500">No submissions recorded yet. Open any problem and click Submit.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <tr>
                  <th className="py-2 pr-4">Problem</th>
                  <th className="py-2 pr-4">Language</th>
                  <th className="py-2 pr-4">Verdict</th>
                  <th className="py-2 pr-4 text-right">Test Cases</th>
                  <th className="py-2 pr-4 text-right">Time</th>
                  <th className="py-2 text-right">Submitted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {submissions.slice(0, 12).map((s) => (
                  <tr key={s.id}>
                    <td className="py-2 pr-4 font-semibold text-slate-800 dark:text-slate-200">{s.problemTitle}</td>
                    <td className="py-2 pr-4 font-mono uppercase">{s.language}</td>
                    <td
                      className={`py-2 pr-4 font-semibold ${
                        s.verdict === 'Accepted'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {s.verdict}
                    </td>
                    <td className="py-2 pr-4 font-mono tabular-nums text-right">
                      {s.passedCount}/{s.totalCount}
                    </td>
                    <td className="py-2 pr-4 font-mono tabular-nums text-right">{s.executionTimeMs}ms</td>
                    <td className="py-2 text-right text-slate-500 tabular-nums">
                      {new Date(s.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
