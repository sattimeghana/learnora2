import React, { useState } from 'react';
import { Award, CheckCircle2, Flame, MessageSquare, Lock, User as UserIcon } from 'lucide-react';
import { api, assetUrl } from '../lib/api';
import type {
  Course,
  MarathonPlaylist,
  QuizAttemptRecord,
  SubmissionRecord,
  UserProfile,
} from '../../shared/types';

interface DashboardAndProfileViewProps {
  mode: 'progress' | 'profile';
  user: UserProfile | null;
  courses: Course[];
  marathons: MarathonPlaylist[];
  submissions: SubmissionRecord[];
  quizAttempts: QuizAttemptRecord[];
  onUserUpdated: (user: UserProfile) => void;
  onRequireAuth: () => void;
  onOpenCourse: (slug: string) => void;
  onOpenProblem: (id: string) => void;
}

export const DashboardAndProfileView: React.FC<DashboardAndProfileViewProps> = ({
  mode,
  user,
  courses,
  marathons,
  submissions,
  quizAttempts,
  onUserUpdated,
  onRequireAuth,
  onOpenCourse,
  onOpenProblem,
}) => {
  const [name, setName] = useState(user?.name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [targetTrack, setTargetTrack] = useState(user?.targetTrack || 'C Programming & DSA');
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwMsg, setPwMsg] = useState<string | null>(null);

  // Student Feedback / Survey state
  const [fbType, setFbType] = useState<'Feedback' | 'Suggestion' | 'Issue Report' | 'Feature Request'>('Feedback');
  const [fbRating, setFbRating] = useState(5);
  const [fbSubject, setFbSubject] = useState('C Programming');
  const [fbMessage, setFbMessage] = useState('');
  const [fbStatus, setFbStatus] = useState<string | null>(null);

  if (!user) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 max-w-xl mx-auto text-center space-y-4">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
          Sign In to Track Your Learning Progress
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Your dashboard displays real course enrollments, marathon progress, solved coding problems, test cases
          passed, quiz analytics, and weekly streaks stored in your LEARNORA profile.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="rounded-lg bg-sky-600 hover:bg-sky-700 text-white px-5 py-2.5 text-sm font-semibold"
        >
          Sign In or Register
        </button>
      </div>
    );
  }

  const completedCourses = courses.filter((c) => {
    const topicIds = c.units.flatMap((u) => u.topics.map((t) => t.id));
    return topicIds.length > 0 && topicIds.every((id) => user.completedTopics.includes(id));
  }).length;

  const totalTestCasesPassed = submissions.reduce((sum, s) => sum + s.passedCount, 0);
  const avgQuizPct =
    quizAttempts.length > 0
      ? Math.round(quizAttempts.reduce((sum, a) => sum + a.percentage, 0) / quizAttempts.length)
      : 0;

  // Build 7-day weekly activity bar data
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.now() - (6 - i) * 86400000);
    const key = d.toISOString().slice(0, 10);
    return {
      key,
      label: d.toLocaleDateString(undefined, { weekday: 'short' }),
      count: user.weeklyActivity?.[key] ?? 0,
    };
  });
  const maxDayCount = Math.max(1, ...last7Days.map((d) => d.count));

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileMsg(null);
    try {
      const res = await api.updateProfile({ name, bio, targetTrack });
      onUserUpdated(res.user);
      setProfileMsg('Profile saved.');
    } catch (err) {
      setProfileMsg((err as Error).message);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwMsg(null);
    try {
      const res = await api.updatePassword({ currentPassword, newPassword });
      setPwMsg(res.message);
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setPwMsg((err as Error).message);
    }
  }

  async function handleFeedbackSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setFbStatus(null);
    try {
      await api.submitFeedback({
        userName: user.name,
        userEmail: user.email,
        type: fbType,
        rating: fbRating,
        subject: fbSubject,
        message: fbMessage,
      });
      setFbMessage('');
      setFbStatus('Thank you! Your feedback has been saved for the LEARNORA team.');
    } catch (err) {
      setFbStatus((err as Error).message);
    }
  }

  if (mode === 'profile') {
    return (
      <div className="space-y-6 max-w-4xl">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-wrap items-center gap-5">
          <img
            src={assetUrl(user.avatarUrl || '/src/assets/images/academy_avatar_default_1796142625346.jpg')}
            alt={user.name}
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-xl object-cover border border-slate-200 dark:border-slate-700"
          />
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">{user.name}</h1>
            <div className="text-xs text-slate-500 mt-0.5">
              {user.email} · Role: <span className="font-semibold capitalize">{user.role}</span> · Streak:{' '}
              <span className="tabular-nums font-semibold">{user.streakDays} days</span>
            </div>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <form
            onSubmit={handleSaveProfile}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
          >
            <h2 className="text-base font-bold flex items-center gap-2">
              <UserIcon className="w-4 h-4 text-sky-600" /> Edit Profile
            </h2>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Target Track</label>
              <input
                type="text"
                value={targetTrack}
                onChange={(e) => setTargetTrack(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Bio</label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            {profileMsg && <div className="text-xs text-sky-600">{profileMsg}</div>}
            <button type="submit" className="rounded-lg bg-sky-600 hover:bg-sky-700 text-white px-4 py-2 text-xs font-semibold">
              Save Profile
            </button>
          </form>

          <form
            onSubmit={handleChangePassword}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
          >
            <h2 className="text-base font-bold flex items-center gap-2">
              <Lock className="w-4 h-4 text-sky-600" /> Update Password
            </h2>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Current Password
              </label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                New Password (min 6 characters)
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            {pwMsg && <div className="text-xs text-sky-600">{pwMsg}</div>}
            <button
              type="submit"
              className="rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-4 py-2 text-xs font-semibold"
            >
              Update Password
            </button>
          </form>
        </div>

        {/* Survey & Feedback Form */}
        <form
          onSubmit={handleFeedbackSubmit}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
        >
          <h2 className="text-base font-bold flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-sky-600" /> Student Survey, Feedback & Issue Reporting
          </h2>
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Submission Type</label>
              <select
                value={fbType}
                onChange={(e) => setFbType(e.target.value as typeof fbType)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
              >
                <option value="Feedback">Learning Experience Feedback</option>
                <option value="Suggestion">Suggestion</option>
                <option value="Issue Report">Issue Report</option>
                <option value="Feature Request">Feature Request</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Subject</label>
              <select
                value={fbSubject}
                onChange={(e) => setFbSubject(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.shortName}>
                    {c.shortName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Experience Rating (1–5)</label>
              <select
                value={fbRating}
                onChange={(e) => setFbRating(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-mono"
              >
                {[5, 4, 3, 2, 1].map((r) => (
                  <option key={r} value={r}>
                    {r} / 5
                  </option>
                ))}
              </select>
            </div>
          </div>
          <textarea
            rows={3}
            required
            minLength={5}
            value={fbMessage}
            onChange={(e) => setFbMessage(e.target.value)}
            placeholder="Share your learning experience, bug report, or feature request..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-sm"
          />
          {fbStatus && <div className="text-xs text-emerald-600 dark:text-emerald-400">{fbStatus}</div>}
          <button type="submit" className="rounded-lg bg-sky-600 hover:bg-sky-700 text-white px-4 py-2 text-xs font-semibold">
            Submit Feedback
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">My Learning Progress</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Live database statistics across your enrolled courses, marathons, code submissions, and quizzes.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-semibold text-amber-600 dark:text-amber-400">
          <Flame className="w-4 h-4" />
          <span className="tabular-nums">{user.streakDays}-Day Learning Streak</span>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Enrolled / Completed Courses', value: `${user.enrolledCourses.length} / ${completedCourses}` },
          { label: 'Topics & Marathons Done', value: `${user.completedTopics.length} / ${user.completedMarathons.length}` },
          { label: 'Problems Solved / Attempted', value: `${user.solvedProblems.length} / ${user.attemptedProblems.length}` },
          { label: 'Test Cases Passed · Avg Quiz', value: `${totalTestCasesPassed} · ${avgQuizPct}%` },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4"
          >
            <div className="text-xs text-slate-500">{kpi.label}</div>
            <div className="text-2xl font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-1">
              {kpi.value}
            </div>
          </div>
        ))}
      </div>

      {/* Weekly Activity + Personalized Recommendations */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Weekly Learning Activity</h2>
            <span className="text-xs text-slate-500">Actions logged per day</span>
          </div>
          <div className="flex items-end gap-3 h-40 pt-4">
            {last7Days.map((d) => (
              <div key={d.key} className="flex-1 flex flex-col items-center gap-1.5">
                <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">{d.count}</span>
                <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-t-md h-24 flex items-end overflow-hidden">
                  <div
                    className="w-full bg-sky-600 rounded-t-md transition-all"
                    style={{ height: `${d.count === 0 ? 4 : Math.round((d.count / maxDayCount) * 100)}%` }}
                  />
                </div>
                <span className="text-[11px] text-slate-500">{d.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Award className="w-4 h-4 text-sky-600" /> Badges & Recommendations
          </h2>
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-500">Earned Achievements</div>
            <div className="text-xs text-slate-800 dark:text-slate-200">
              {user.badges.length > 0 ? user.badges.join(' · ') : 'Complete a topic or problem to earn your first badge.'}
            </div>
          </div>
          <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="text-xs font-semibold text-slate-500">Next Recommended Steps</div>
            <div className="space-y-2">
              {courses.slice(0, 2).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onOpenCourse(c.slug)}
                  className="w-full text-left rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 text-xs hover:border-sky-500 flex items-center justify-between"
                >
                  <span className="font-semibold">{c.title}</span>
                  <span className="text-sky-600">Continue</span>
                </button>
              ))}
              {!user.solvedProblems.includes('prob-binary-search') && (
                <button
                  type="button"
                  onClick={() => onOpenProblem('prob-binary-search')}
                  className="w-full text-left rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 text-xs hover:border-sky-500 flex items-center justify-between"
                >
                  <span className="font-semibold">Practice: Binary Search in Sorted Array</span>
                  <span className="text-sky-600">Open IDE</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="grid md:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h2 className="text-base font-bold">Recent Code Submissions</h2>
          {submissions.length === 0 ? (
            <p className="text-xs text-slate-500">No code submissions yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {submissions.slice(0, 5).map((s) => (
                <div key={s.id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <div className="font-semibold">{s.problemTitle}</div>
                    <div className="text-slate-500 font-mono">
                      {s.language.toUpperCase()} · {s.passedCount}/{s.totalCount} tests
                    </div>
                  </div>
                  <span
                    className={`font-semibold ${
                      s.verdict === 'Accepted' ? 'text-emerald-600' : 'text-red-600'
                    }`}
                  >
                    {s.verdict}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h2 className="text-base font-bold">Marathon Resume Checkpoints</h2>
          {marathons.filter((m) => user.marathonResume?.[m.id]).length === 0 ? (
            <p className="text-xs text-slate-500">No marathon checkpoints saved yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {marathons
                .filter((m) => user.marathonResume?.[m.id])
                .map((m) => {
                  const cp = user.marathonResume[m.id];
                  const done = user.completedMarathons.includes(m.id);
                  return (
                    <div key={m.id} className="py-2.5 flex items-center justify-between">
                      <div>
                        <div className="font-semibold">{m.title}</div>
                        <div className="text-slate-500">Chapter {(cp.chapterIndex ?? 0) + 1}</div>
                      </div>
                      {done && (
                        <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Done
                        </span>
                      )}
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
