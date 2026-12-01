import React, { useEffect, useState } from 'react';
import { Shield, Plus, Trash2, Save, Video, Users, MessageSquare, Code2, BookOpen } from 'lucide-react';
import { api, setAuthToken } from '../lib/api';
import type {
  CodingProblem,
  Course,
  FeedbackEntry,
  ImportantTopicEntry,
  MarathonPlaylist,
  Quiz,
  QuizAttemptRecord,
  SubmissionRecord,
  TestCase,
  UserProfile,
} from '../../shared/types';

interface AdminDashboardViewProps {
  user: UserProfile | null;
  onAdminAuthenticated: (user: UserProfile, token: string) => void;
  onCatalogRefresh: () => void;
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  user,
  onAdminAuthenticated,
  onCatalogRefresh,
}) => {
  const [adminStatus, setAdminStatus] = useState<{ hasEnvPasscode: boolean; claimed: boolean } | null>(null);
  const [claimName, setClaimName] = useState('Platform Administrator');
  const [claimEmail, setClaimEmail] = useState('');
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  const [tab, setTab] = useState<'analytics' | 'problems' | 'videos' | 'topics' | 'feedback'>('analytics');
  const [overview, setOverview] = useState<{
    users: UserProfile[];
    courses: Course[];
    marathons: MarathonPlaylist[];
    importantTopics: ImportantTopicEntry[];
    problems: CodingProblem[];
    submissions: SubmissionRecord[];
    quizzes: Quiz[];
    quizAttempts: QuizAttemptRecord[];
    feedback: FeedbackEntry[];
  } | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Problem editor state
  const [pTitle, setPTitle] = useState('');
  const [pCategory, setPCategory] = useState('C Programming');
  const [pTopicTag, setPTopicTag] = useState('Arrays');
  const [pDifficulty, setPDifficulty] = useState<'Beginner' | 'Intermediate' | 'Advanced'>('Beginner');
  const [pStatement, setPStatement] = useState('');
  const [pInputFormat, setPInputFormat] = useState('Space-separated integers');
  const [pOutputFormat, setPOutputFormat] = useState('Single integer');
  const [pSolutionExp, setPSolutionExp] = useState('Iterate through the input and compute the result.');
  const [pPublished, setPPublished] = useState(true);
  const [pTestCases, setPTestCases] = useState<TestCase[]>([
    { id: 'tc-new-1', input: '2 3', expectedOutput: '5', isHidden: false },
    { id: 'tc-new-2', input: '100 200', expectedOutput: '300', isHidden: true },
  ]);

  // Video URL configurator state
  const [selectedMarathonId, setSelectedMarathonId] = useState('');
  const [marathonVideoUrl, setMarathonVideoUrl] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [selectedTopicId, setSelectedTopicId] = useState('');
  const [topicVideoUrl, setTopicVideoUrl] = useState('');

  // Important topic creator state
  const [impTitle, setImpTitle] = useState('');
  const [impSubject, setImpSubject] = useState('c-programming');
  const [impTier, setImpTier] = useState<'Must Learn' | 'Important' | 'Additional Practice'>('Must Learn');
  const [impExplanation, setImpExplanation] = useState('');

  useEffect(() => {
    api.adminStatus().then(setAdminStatus).catch(() => {});
  }, []);

  useEffect(() => {
    if (user?.role === 'admin') {
      loadOverview();
    }
  }, [user?.role]);

  async function loadOverview() {
    try {
      const data = await api.adminOverview();
      setOverview(data);
      if (!selectedMarathonId && data.marathons[0]) setSelectedMarathonId(data.marathons[0].id);
      if (!selectedCourseId && data.courses[0]) {
        setSelectedCourseId(data.courses[0].id);
        setSelectedTopicId(data.courses[0].units[0]?.topics[0]?.id ?? '');
      }
    } catch (err) {
      setStatusMsg((err as Error).message);
    }
  }

  async function handleClaim(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    try {
      const res = await api.adminClaim({ name: claimName, email: claimEmail, passcode });
      setAuthToken(res.token);
      onAdminAuthenticated(res.user, res.token);
    } catch (err) {
      setAuthError((err as Error).message);
    }
  }

  async function handleAdminLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    try {
      const res = await api.adminLogin({ passcode });
      setAuthToken(res.token);
      onAdminAuthenticated(res.user, res.token);
    } catch (err) {
      setAuthError((err as Error).message);
    }
  }

  if (user?.role !== 'admin') {
    const needsClaim = adminStatus && !adminStatus.hasEnvPasscode && !adminStatus.claimed;
    return (
      <div className="max-w-md mx-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <Shield className="w-5 h-5 text-sky-600" />
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              {needsClaim ? 'Claim First-Run Admin Access' : 'Administrator Sign In'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {needsClaim
                ? 'Set your initial administrator passcode to manage hidden test cases, problems, and videos.'
                : 'Enter the server administrator passcode to unlock the Admin Dashboard.'}
            </p>
          </div>
        </div>

        {authError && (
          <div className="rounded-lg border border-red-200 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-700 dark:text-red-300">
            {authError}
          </div>
        )}

        {needsClaim ? (
          <form onSubmit={handleClaim} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium mb-1">Administrator Name</label>
              <input
                type="text"
                required
                value={claimName}
                onChange={(e) => setClaimName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Administrator Email</label>
              <input
                type="email"
                required
                value={claimEmail}
                onChange={(e) => setClaimEmail(e.target.value)}
                placeholder="admin@learnora.edu"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Choose Admin Passcode (min 6 chars)</label>
              <input
                type="password"
                required
                minLength={6}
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-sky-600 hover:bg-sky-700 text-white py-2.5 text-sm font-semibold"
            >
              Claim Administrator Account
            </button>
          </form>
        ) : (
          <form onSubmit={handleAdminLogin} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium mb-1">Administrator Passcode</label>
              <input
                type="password"
                required
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Enter administrator passcode"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 py-2.5 text-sm font-semibold"
            >
              Unlock Admin Dashboard
            </button>
          </form>
        )}
      </div>
    );
  }

  async function handleSaveProblem(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg(null);
    try {
      await api.adminSaveProblem({
        title: pTitle,
        category: pCategory,
        topicTag: pTopicTag,
        difficulty: pDifficulty,
        statement: pStatement,
        inputFormat: pInputFormat,
        outputFormat: pOutputFormat,
        constraints: ['Standard input constraints'],
        hints: ['Verify boundary inputs'],
        solutionExplanation: pSolutionExp,
        starterCode: {
          c: '#include <stdio.h>\nint main() {\n    return 0;\n}',
          cpp: '#include <iostream>\nusing namespace std;\nint main() {\n    return 0;\n}',
          python: '# Write solution\n',
          javascript: '// Write solution\n',
          java: 'public class Main { public static void main(String[] args) {} }',
        },
        testCases: pTestCases,
        published: pPublished,
      });
      setPTitle('');
      setPStatement('');
      setStatusMsg('Problem and hidden test cases saved.');
      await loadOverview();
      onCatalogRefresh();
    } catch (err) {
      setStatusMsg((err as Error).message);
    }
  }

  async function handleSaveMarathonVideo(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedMarathonId) return;
    try {
      await api.adminSetMarathonVideo(selectedMarathonId, { videoUrl: marathonVideoUrl });
      setStatusMsg('Marathon video URL updated.');
      await loadOverview();
      onCatalogRefresh();
    } catch (err) {
      setStatusMsg((err as Error).message);
    }
  }

  async function handleSaveTopicVideo(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCourseId || !selectedTopicId) return;
    try {
      await api.adminSetTopicVideo(selectedCourseId, selectedTopicId, topicVideoUrl);
      setStatusMsg('Topic video URL updated.');
      await loadOverview();
      onCatalogRefresh();
    } catch (err) {
      setStatusMsg((err as Error).message);
    }
  }

  async function handleCreateImportantTopic(e: React.FormEvent) {
    e.preventDefault();
    const subjectName = overview?.courses.find((c) => c.slug === impSubject)?.shortName || impSubject;
    try {
      await api.adminSaveImportantTopic({
        subjectSlug: impSubject,
        subjectName,
        tier: impTier,
        title: impTitle,
        explanation: impExplanation,
        revisionNotes: ['Verify key definitions and complexity bounds'],
      });
      setImpTitle('');
      setImpExplanation('');
      setStatusMsg('Important topic published.');
      await loadOverview();
      onCatalogRefresh();
    } catch (err) {
      setStatusMsg((err as Error).message);
    }
  }

  const selectedCourseObj = overview?.courses.find((c) => c.id === selectedCourseId);
  const courseTopics = selectedCourseObj?.units.flatMap((u) => u.topics) ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">Admin Control Center</h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage users, hidden test cases, coding problems, educational video URLs, and student feedback.
          </p>
        </div>

        <div className="flex flex-wrap gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          {[
            { id: 'analytics', label: 'Users & Analytics', icon: Users },
            { id: 'problems', label: 'Problems & Hidden Tests', icon: Code2 },
            { id: 'videos', label: 'Video & Marathons', icon: Video },
            { id: 'topics', label: 'Important Topics', icon: BookOpen },
            { id: 'feedback', label: 'Feedback & Surveys', icon: MessageSquare },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
                tab === item.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <item.icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-lg border border-sky-200 dark:border-sky-900 bg-sky-50 dark:bg-sky-950/30 px-4 py-2.5 text-xs text-sky-800 dark:text-sky-200">
          {statusMsg}
        </div>
      )}

      {!overview ? (
        <div className="text-sm text-slate-500">Loading platform records...</div>
      ) : (
        <>
          {tab === 'analytics' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                {[
                  { label: 'Registered Users', val: overview.users.length },
                  { label: 'Courses', val: overview.courses.length },
                  { label: 'Coding Problems', val: overview.problems.length },
                  { label: 'Code Submissions', val: overview.submissions.length },
                  { label: 'Feedback Entries', val: overview.feedback.length },
                ].map((m) => (
                  <div
                    key={m.label}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4"
                  >
                    <div className="text-xs text-slate-500">{m.label}</div>
                    <div className="text-2xl font-mono font-bold tabular-nums mt-1">{m.val}</div>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 overflow-x-auto">
                <h2 className="text-base font-bold mb-3">Registered Users</h2>
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <tr>
                      <th className="py-2 pr-4">Name</th>
                      <th className="py-2 pr-4">Email</th>
                      <th className="py-2 pr-4">Role</th>
                      <th className="py-2 pr-4 text-right">Solved</th>
                      <th className="py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {overview.users.map((u) => (
                      <tr key={u.id}>
                        <td className="py-2.5 pr-4 font-semibold">{u.name}</td>
                        <td className="py-2.5 pr-4 font-mono">{u.email}</td>
                        <td className="py-2.5 pr-4 capitalize">{u.role}</td>
                        <td className="py-2.5 pr-4 font-mono tabular-nums text-right">{u.solvedProblems.length}</td>
                        <td className="py-2.5 text-right">
                          <button
                            type="button"
                            onClick={async () => {
                              await api.adminSetUserRole(u.id, u.role === 'admin' ? 'student' : 'admin');
                              await loadOverview();
                            }}
                            className="text-sky-600 hover:underline font-medium"
                          >
                            Make {u.role === 'admin' ? 'Student' : 'Admin'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'problems' && (
            <div className="grid lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleSaveProblem}
                className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
              >
                <h2 className="text-base font-bold">Publish Problem & Configure Hidden Test Cases</h2>
                <div className="grid sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={pTitle}
                    onChange={(e) => setPTitle(e.target.value)}
                    placeholder="Problem Title"
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
                  />
                  <select
                    value={pCategory}
                    onChange={(e) => setPCategory(e.target.value)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
                  >
                    <option>C Programming</option>
                    <option>DSA</option>
                    <option>ADS</option>
                    <option>Python</option>
                    <option>Java</option>
                    <option>C++</option>
                    <option>Interview Coding</option>
                  </select>
                  <input
                    type="text"
                    required
                    value={pTopicTag}
                    onChange={(e) => setPTopicTag(e.target.value)}
                    placeholder="Topic Tag (e.g., Sorting)"
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
                  />
                  <select
                    value={pDifficulty}
                    onChange={(e) => setPDifficulty(e.target.value as typeof pDifficulty)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
                  >
                    <option>Beginner</option>
                    <option>Intermediate</option>
                    <option>Advanced</option>
                  </select>
                </div>

                <textarea
                  rows={3}
                  required
                  value={pStatement}
                  onChange={(e) => setPStatement(e.target.value)}
                  placeholder="Problem Statement..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2.5 text-xs"
                />

                <div className="grid sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={pInputFormat}
                    onChange={(e) => setPInputFormat(e.target.value)}
                    placeholder="Input Format"
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    required
                    value={pOutputFormat}
                    onChange={(e) => setPOutputFormat(e.target.value)}
                    placeholder="Output Format"
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold">Test Cases (Visible & Hidden)</span>
                    <button
                      type="button"
                      onClick={() =>
                        setPTestCases((t) => [
                          ...t,
                          { id: `tc-${Date.now()}`, input: '', expectedOutput: '', isHidden: true },
                        ])
                      }
                      className="inline-flex items-center gap-1 text-xs text-sky-600 font-semibold"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Test Case
                    </button>
                  </div>
                  {pTestCases.map((tc, idx) => (
                    <div
                      key={tc.id}
                      className="grid grid-cols-12 gap-2 items-center border border-slate-200 dark:border-slate-800 rounded-lg p-2"
                    >
                      <input
                        type="text"
                        placeholder="stdin"
                        value={tc.input}
                        onChange={(e) =>
                          setPTestCases((list) =>
                            list.map((item, i) => (i === idx ? { ...item, input: e.target.value } : item))
                          )
                        }
                        className="col-span-4 rounded border border-slate-300 dark:border-slate-700 px-2 py-1 text-xs font-mono"
                      />
                      <input
                        type="text"
                        placeholder="expected stdout"
                        value={tc.expectedOutput}
                        onChange={(e) =>
                          setPTestCases((list) =>
                            list.map((item, i) => (i === idx ? { ...item, expectedOutput: e.target.value } : item))
                          )
                        }
                        className="col-span-4 rounded border border-slate-300 dark:border-slate-700 px-2 py-1 text-xs font-mono"
                      />
                      <label className="col-span-3 flex items-center gap-1 text-[11px]">
                        <input
                          type="checkbox"
                          checked={tc.isHidden}
                          onChange={(e) =>
                            setPTestCases((list) =>
                              list.map((item, i) => (i === idx ? { ...item, isHidden: e.target.checked } : item))
                            )
                          }
                        />
                        Hidden
                      </label>
                      <button
                        type="button"
                        onClick={() => setPTestCases((list) => list.filter((_, i) => i !== idx))}
                        className="col-span-1 text-red-500"
                        aria-label="Remove test case"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <label className="flex items-center gap-2 text-xs">
                  <input type="checkbox" checked={pPublished} onChange={(e) => setPPublished(e.target.checked)} />
                  Publish immediately to Coding Practice Center
                </label>

                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white px-4 py-2 text-xs font-semibold"
                >
                  <Save className="w-3.5 h-3.5" /> Save Coding Problem
                </button>
              </form>

              <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
                <h2 className="text-base font-bold">Existing Problems & Hidden Test Counts</h2>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {overview.problems.map((p) => (
                    <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-slate-100">{p.title}</div>
                        <div className="text-slate-500">
                          {p.category} · {p.difficulty} · {p.published ? 'Published' : 'Draft'}
                        </div>
                      </div>
                      <div className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {p.testCases.filter((t) => !t.isHidden).length} visible /{' '}
                        {p.testCases.filter((t) => t.isHidden).length} hidden
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'videos' && (
            <div className="grid md:grid-cols-2 gap-6">
              <form
                onSubmit={handleSaveMarathonVideo}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
              >
                <h2 className="text-base font-bold">Configure Marathon Playlist Video URL</h2>
                <select
                  value={selectedMarathonId}
                  onChange={(e) => setSelectedMarathonId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
                >
                  {overview.marathons.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title}
                    </option>
                  ))}
                </select>
                <input
                  type="url"
                  value={marathonVideoUrl}
                  onChange={(e) => setMarathonVideoUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-sky-600 hover:bg-sky-700 text-white px-4 py-2 text-xs font-semibold"
                >
                  Save Marathon Video URL
                </button>
              </form>

              <form
                onSubmit={handleSaveTopicVideo}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
              >
                <h2 className="text-base font-bold">Configure Animated Topic Video URL</h2>
                <select
                  value={selectedCourseId}
                  onChange={(e) => {
                    setSelectedCourseId(e.target.value);
                    const c = overview.courses.find((x) => x.id === e.target.value);
                    setSelectedTopicId(c?.units[0]?.topics[0]?.id ?? '');
                  }}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
                >
                  {overview.courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
                <select
                  value={selectedTopicId}
                  onChange={(e) => setSelectedTopicId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
                >
                  {courseTopics.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
                <input
                  type="url"
                  value={topicVideoUrl}
                  onChange={(e) => setTopicVideoUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=... (leave empty to use interactive stage)"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-4 py-2 text-xs font-semibold"
                >
                  Save Topic Video URL
                </button>
              </form>
            </div>
          )}

          {tab === 'topics' && (
            <form
              onSubmit={handleCreateImportantTopic}
              className="max-w-xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
            >
              <h2 className="text-base font-bold">Add Important Topic Entry</h2>
              <div className="grid sm:grid-cols-2 gap-3">
                <select
                  value={impSubject}
                  onChange={(e) => setImpSubject(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
                >
                  {overview.courses.map((c) => (
                    <option key={c.id} value={c.slug}>
                      {c.shortName}
                    </option>
                  ))}
                </select>
                <select
                  value={impTier}
                  onChange={(e) => setImpTier(e.target.value as typeof impTier)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
                >
                  <option>Must Learn</option>
                  <option>Important</option>
                  <option>Additional Practice</option>
                </select>
              </div>
              <input
                type="text"
                required
                value={impTitle}
                onChange={(e) => setImpTitle(e.target.value)}
                placeholder="Important Topic Title"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
              />
              <textarea
                rows={3}
                required
                value={impExplanation}
                onChange={(e) => setImpExplanation(e.target.value)}
                placeholder="Detailed concept explanation..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-xs"
              />
              <button
                type="submit"
                className="rounded-lg bg-sky-600 hover:bg-sky-700 text-white px-4 py-2 text-xs font-semibold"
              >
                Publish Important Topic
              </button>
            </form>
          )}

          {tab === 'feedback' && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <h2 className="text-base font-bold">Student Feedback & Survey Submissions</h2>
              {overview.feedback.length === 0 ? (
                <p className="text-xs text-slate-500">No feedback submissions received yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {overview.feedback.map((f) => (
                    <div key={f.id} className="py-3.5 flex flex-wrap items-start justify-between gap-4 text-xs">
                      <div className="space-y-1 max-w-2xl">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {f.userName} · {f.type} · Rating: {f.rating}/5 {f.subject ? `· ${f.subject}` : ''}
                        </div>
                        <p className="text-slate-600 dark:text-slate-300">{f.message}</p>
                      </div>
                      <select
                        value={f.status}
                        onChange={async (e) => {
                          await api.adminUpdateFeedback(f.id, {
                            status: e.target.value as FeedbackEntry['status'],
                          });
                          await loadOverview();
                        }}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs"
                      >
                        <option value="Open">Open</option>
                        <option value="Reviewed">Reviewed</option>
                        <option value="Resolved">Resolved</option>
                      </select>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
