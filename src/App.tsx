import React, { useEffect, useState } from 'react';
import {
  Home,
  GraduationCap,
  Cpu,
  GitBranch,
  Layers,
  PlayCircle,
  Flame,
  BookmarkCheck,
  BookOpen,
  Code2,
  TerminalSquare,
  HelpCircle,
  BarChart3,
  User,
  Shield,
  Menu,
  X,
  Sun,
  Moon,
  LogOut,
  ArrowRight,
  MessageSquare,
} from 'lucide-react';
import { api, assetUrl, setAuthToken, type PublicCodingProblem } from './lib/api';
import { AuthModal } from './components/AuthModal';
import { AnimatedVisualizer } from './components/AnimatedVisualizer';
import { CoursesView } from './components/CoursesView';
import { MarathonsView } from './components/MarathonsView';
import { ImportantTopicsView } from './components/ImportantTopicsView';
import { PracticeCenterView } from './components/PracticeCenterView';
import { CodeIDE } from './components/CodeIDE';
import { QuizzesView } from './components/QuizzesView';
import { DashboardAndProfileView } from './components/DashboardAndProfileView';
import { AdminDashboardView } from './components/AdminDashboardView';
import type {
  Course,
  ImportantTopicEntry,
  MarathonPlaylist,
  Quiz,
  QuizAttemptRecord,
  SubmissionRecord,
  UserProfile,
} from '../shared/types';

type NavRoute =
  | 'home'
  | 'academy'
  | 'c-programming'
  | 'dsa'
  | 'ads'
  | 'animated'
  | 'marathons'
  | 'important'
  | 'courses'
  | 'practice'
  | 'ide'
  | 'quizzes'
  | 'progress'
  | 'profile'
  | 'admin';

const SIDEBAR_GROUPS: {
  title: string;
  items: { id: NavRoute; label: string; icon: React.ComponentType<{ className?: string }> }[];
}[] = [
  {
    title: 'Academy',
    items: [
      { id: 'home', label: 'Home', icon: Home },
      { id: 'academy', label: 'Learning Academy', icon: GraduationCap },
      { id: 'c-programming', label: 'C Programming', icon: Cpu },
      { id: 'dsa', label: 'DSA', icon: GitBranch },
      { id: 'ads', label: 'ADS', icon: Layers },
      { id: 'courses', label: 'Courses', icon: BookOpen },
    ],
  },
  {
    title: 'Visual & Exam Prep',
    items: [
      { id: 'animated', label: 'Animated Learning', icon: PlayCircle },
      { id: 'marathons', label: 'Subject Marathon', icon: Flame },
      { id: 'important', label: 'Important Topics', icon: BookmarkCheck },
    ],
  },
  {
    title: 'Practice & IDE',
    items: [
      { id: 'practice', label: 'Coding Practice', icon: Code2 },
      { id: 'ide', label: 'Online Code Editor', icon: TerminalSquare },
      { id: 'quizzes', label: 'Quizzes', icon: HelpCircle },
    ],
  },
  {
    title: 'Account',
    items: [
      { id: 'progress', label: 'My Progress', icon: BarChart3 },
      { id: 'profile', label: 'My Profile', icon: User },
      { id: 'admin', label: 'Admin Dashboard', icon: Shield },
    ],
  },
];

export default function App() {
  const [route, setRoute] = useState<NavRoute>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [user, setUser] = useState<UserProfile | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [marathons, setMarathons] = useState<MarathonPlaylist[]>([]);
  const [importantTopics, setImportantTopics] = useState<ImportantTopicEntry[]>([]);
  const [problems, setProblems] = useState<PublicCodingProblem[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [submissions, setSubmissions] = useState<SubmissionRecord[]>([]);
  const [quizAttempts, setQuizAttempts] = useState<QuizAttemptRecord[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  const [selectedProblemId, setSelectedProblemId] = useState<string | null>('prob-sum-two');
  const [quizSubjectSlug, setQuizSubjectSlug] = useState<string | null>(null);
  const [courseSlugOverride, setCourseSlugOverride] = useState<string | null>(null);

  // Home quick feedback widget
  const [homeFbName, setHomeFbName] = useState('');
  const [homeFbType, setHomeFbType] = useState<'Feedback' | 'Suggestion' | 'Issue Report' | 'Feature Request'>('Feedback');
  const [homeFbRating, setHomeFbRating] = useState(5);
  const [homeFbMessage, setHomeFbMessage] = useState('');
  const [homeFbDone, setHomeFbDone] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  async function loadCatalog() {
    setLoadingCatalog(true);
    try {
      const [cRes, mRes, iRes, pRes, qRes] = await Promise.all([
        api.getCourses(),
        api.getMarathons(),
        api.getImportantTopics(),
        api.getProblems(),
        api.getQuizzes(),
      ]);
      setCourses(cRes.courses);
      setMarathons(mRes.marathons);
      setImportantTopics(iRes.importantTopics);
      setProblems(pRes.problems);
      setQuizzes(qRes.quizzes);
    } catch {
      // Keep UI responsive even if catalog fetch fails
    } finally {
      setLoadingCatalog(false);
    }
  }

  useEffect(() => {
    loadCatalog();
  }, []);

  async function syncUserRecords() {
    try {
      const me = await api.me();
      setUser(me.user);
      setSubmissions(me.submissions);
      setQuizAttempts(me.quizAttempts);
    } catch {
      // ignore if unauthenticated
    }
  }

  function handleAuthenticated(u: UserProfile, token: string) {
    setAuthToken(token);
    setUser(u);
    syncUserRecords();
  }

  function handleLogout() {
    setAuthToken(null);
    setUser(null);
    setSubmissions([]);
    setQuizAttempts([]);
    setRoute('home');
  }

  function navigateTo(next: NavRoute, slugOverride: string | null = null) {
    setRoute(next);
    setMobileMenuOpen(false);
    if (next === 'c-programming') setCourseSlugOverride('c-programming');
    else if (next === 'dsa') setCourseSlugOverride('dsa');
    else if (next === 'ads') setCourseSlugOverride('ads');
    else if (next === 'courses' || next === 'academy') setCourseSlugOverride(slugOverride);
    if (next !== 'quizzes') setQuizSubjectSlug(null);
  }

  function openProblemInIDE(problemId: string) {
    setSelectedProblemId(problemId);
    setRoute('ide');
    setMobileMenuOpen(false);
  }

  async function submitHomeFeedback(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.submitFeedback({
        userName: user?.name || homeFbName,
        userEmail: user?.email,
        type: homeFbType,
        rating: homeFbRating,
        message: homeFbMessage,
      });
      setHomeFbMessage('');
      setHomeFbDone('Feedback recorded. Thank you for helping improve LEARNORA.');
    } catch (err) {
      setHomeFbDone((err as Error).message);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-40 h-14 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm px-4 lg:px-6 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
          >
            LEARNORA
          </button>
        </div>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
          {[
            { id: 'academy' as NavRoute, label: 'Academy' },
            { id: 'animated' as NavRoute, label: 'Animated' },
            { id: 'marathons' as NavRoute, label: 'Marathons' },
            { id: 'ide' as NavRoute, label: 'Code IDE' },
            { id: 'quizzes' as NavRoute, label: 'Quizzes' },
          ].map((link) => (
            <button
              key={link.id}
              type="button"
              onClick={() => navigateTo(link.id)}
              className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors hover:text-slate-900 dark:hover:text-white ${
                route === link.id
                  ? 'text-sky-600 dark:text-sky-400 border-b-2 border-sky-600 dark:border-sky-400 font-semibold'
                  : ''
              }`}
            >
              {link.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="shrink-0">
          {user ? (
            <button
              type="button"
              onClick={() => navigateTo('progress')}
              className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 whitespace-nowrap shrink-0"
            >
              My Progress
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Sign In
            </button>
          )}
        </div>
      </header>

      {/* Main Workspace: Sidebar + Content Viewport */}
      <div className="flex-1 flex">
        {/* Left Navigation Sidebar */}
        <aside
          className={`${
            mobileMenuOpen ? 'fixed inset-y-0 left-0 z-50 w-64 pt-16 shadow-2xl' : 'hidden'
          } lg:static lg:block lg:w-60 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between`}
        >
          <div className="p-3.5 space-y-5 overflow-y-auto max-h-[calc(100vh-8rem)]">
            {SIDEBAR_GROUPS.map((group) => (
              <div key={group.title}>
                <div className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">
                  {group.title}
                </div>
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const active = route === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigateTo(item.id)}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 font-semibold'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <item.icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="p-3.5 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <span>{darkMode ? 'Light Theme' : 'Dark Theme'}</span>
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-500" />}
            </button>
            {user && (
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
              >
                <span>Sign Out ({user.name.split(' ')[0]})</span>
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </aside>

        {mobileMenuOpen && (
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden"
          />
        )}

        {/* Primary Viewport */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-[1400px]">
          {loadingCatalog ? (
            <div className="py-16 text-center text-sm text-slate-500">Loading LEARNORA curriculum...</div>
          ) : (
            <>
              {route === 'home' && (
                <div className="space-y-10">
                  {/* Hero Two-Column Split */}
                  <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                    <div className="grid lg:grid-cols-12 items-stretch">
                      <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between gap-6">
                        <div className="space-y-4">
                          <div className="text-xs font-semibold text-sky-600 dark:text-sky-400">
                            LEARNORA Smart Learning & Programming Practice Ecosystem
                          </div>
                          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-tight max-w-2xl">
                            Learn, visualize, debug, and master computer science.
                          </h1>
                          <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
                            Follow structured paths across C Programming, DSA, ADS, Python, Java, C++, JavaScript, Web
                            Development, and DBMS—backed by animated concept steppers, subject marathons, and a real
                            compiler-powered Monaco IDE.
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            onClick={() => navigateTo('ide')}
                            className="inline-flex items-center gap-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white px-5 py-2.5 text-sm font-semibold whitespace-nowrap"
                          >
                            <span>Open Online Code Editor</span>
                            <ArrowRight className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => navigateTo('academy')}
                            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 px-5 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                          >
                            <span>Explore 9 Learning Paths</span>
                          </button>
                        </div>
                      </div>

                      <div className="lg:col-span-5 relative min-h-[260px] bg-slate-900">
                        <img
                          src={assetUrl('/src/assets/images/hero_learnora_studio_1796142623722.jpg')}
                          alt="Computer science study desk with binary tree visualization and code editor"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    </div>
                  </section>

                  {/* 4-Column KPI Strip */}
                  <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                      { k: '9 Academy Tracks', v: 'C, DSA, ADS, Python, Java, C++, JS, Web, DBMS' },
                      { k: '7 Interactive Visualizers', v: 'Loops, Pointers, Arrays, Lists, Stacks, Trees, Sort' },
                      { k: 'Real Sandbox Execution', v: 'Visible + hidden test cases with compiler diagnostics' },
                      { k: 'Marathon & Quiz Engine', v: 'Timed exams, resume checkpoints, weak-topic guidance' },
                    ].map((item) => (
                      <div
                        key={item.k}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4"
                      >
                        <div className="text-sm font-bold text-slate-900 dark:text-slate-100">{item.k}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">{item.v}</div>
                      </div>
                    ))}
                  </section>

                  {/* Core Pillars Showcase */}
                  <section className="grid md:grid-cols-3 gap-6">
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col">
                      <img
                        src={assetUrl('/src/assets/images/academy_c_systems_1796142624039.jpg')}
                        alt="Memory blocks and pointer visualization"
                        referrerPolicy="no-referrer"
                        className="h-44 w-full object-cover"
                      />
                      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                        <div>
                          <div className="text-xs text-slate-500">Units 1–5 · Systems Foundation</div>
                          <h2 className="text-lg font-bold mt-1">C Programming Mastery</h2>
                          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                            Fundamentals, loops, 2D matrices, strings, pointer arithmetic, dynamic memory, and file I/O.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigateTo('c-programming')}
                          className="text-left text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                        >
                          Open C Programming -&gt;
                        </button>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col">
                      <img
                        src={assetUrl('/src/assets/images/academy_dsa_trees_1796142624776.jpg')}
                        alt="Balanced trees, graphs, and sorting bars"
                        referrerPolicy="no-referrer"
                        className="h-44 w-full object-cover"
                      />
                      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                        <div>
                          <div className="text-xs text-slate-500">DSA & ADS · Algorithms</div>
                          <h2 className="text-lg font-bold mt-1">Data Structures, Trees & Graphs</h2>
                          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                            Big O, Linked Lists, BSTs, AVL, B+ Trees, Heaps, Tries, Segment Trees, and Dijkstra.
                          </p>
                        </div>
                        <div className="flex gap-4">
                          <button
                            type="button"
                            onClick={() => navigateTo('dsa')}
                            className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                          >
                            Open DSA -&gt;
                          </button>
                          <button
                            type="button"
                            onClick={() => navigateTo('ads')}
                            className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                          >
                            Open ADS -&gt;
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col">
                      <img
                        src={assetUrl('/src/assets/images/academy_marathon_focus_1796142625593.jpg')}
                        alt="Focused study marathon desk"
                        referrerPolicy="no-referrer"
                        className="h-44 w-full object-cover"
                      />
                      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                        <div>
                          <div className="text-xs text-slate-500">Revision & Exam Prep</div>
                          <h2 className="text-lg font-bold mt-1">Subject Marathons & Important Topics</h2>
                          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                            Chapter-indexed revision marathons, Must-Learn exam sheets, and timed mock quizzes.
                          </p>
                        </div>
                        <div className="flex gap-4">
                          <button
                            type="button"
                            onClick={() => navigateTo('marathons')}
                            className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                          >
                            Marathons -&gt;
                          </button>
                          <button
                            type="button"
                            onClick={() => navigateTo('important')}
                            className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                          >
                            Important Topics -&gt;
                          </button>
                        </div>
                      </div>
                    </div>
                  </section>

                  {/* Student Survey & Feedback Section */}
                  <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
                    <div className="grid lg:grid-cols-12 gap-6 items-start">
                      <div className="lg:col-span-5 space-y-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-sky-600 dark:text-sky-400">
                          <MessageSquare className="w-4 h-4" /> Student Experience Survey
                        </div>
                        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                          Share Feedback, Issue Reports, or Feature Requests
                        </h2>
                        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                          Every submission is saved directly to the LEARNORA database and reviewed in the Admin
                          Feedback Dashboard.
                        </p>
                      </div>
                      <form onSubmit={submitHomeFeedback} className="lg:col-span-7 space-y-3">
                        <div className="grid sm:grid-cols-3 gap-3">
                          <input
                            type="text"
                            required
                            value={user ? user.name : homeFbName}
                            disabled={Boolean(user)}
                            onChange={(e) => setHomeFbName(e.target.value)}
                            placeholder="Your Name"
                            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
                          />
                          <select
                            value={homeFbType}
                            onChange={(e) => setHomeFbType(e.target.value as typeof homeFbType)}
                            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
                          >
                            <option value="Feedback">Feedback</option>
                            <option value="Suggestion">Suggestion</option>
                            <option value="Issue Report">Issue Report</option>
                            <option value="Feature Request">Feature Request</option>
                          </select>
                          <select
                            value={homeFbRating}
                            onChange={(e) => setHomeFbRating(Number(e.target.value))}
                            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
                          >
                            {[5, 4, 3, 2, 1].map((r) => (
                              <option key={r} value={r}>
                                Rating: {r}/5
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-3">
                          <input
                            type="text"
                            required
                            minLength={5}
                            value={homeFbMessage}
                            onChange={(e) => setHomeFbMessage(e.target.value)}
                            placeholder="Write your feedback or suggestion..."
                            className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
                          />
                          <button
                            type="submit"
                            className="rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-4 py-2 text-xs font-semibold whitespace-nowrap"
                          >
                            Send Feedback
                          </button>
                        </div>
                        {homeFbDone && <div className="text-xs text-emerald-600 dark:text-emerald-400">{homeFbDone}</div>}
                      </form>
                    </div>
                  </section>
                </div>
              )}

              {(route === 'academy' ||
                route === 'courses' ||
                route === 'c-programming' ||
                route === 'dsa' ||
                route === 'ads') && (
                <CoursesView
                  courses={courses}
                  initialSlug={courseSlugOverride}
                  user={user}
                  onUserUpdated={setUser}
                  onRequireAuth={() => setAuthModalOpen(true)}
                  onOpenProblemInIDE={openProblemInIDE}
                  onOpenQuizForSubject={(slug) => {
                    setQuizSubjectSlug(slug);
                    setRoute('quizzes');
                  }}
                />
              )}

              {route === 'animated' && (
                <div className="space-y-6">
                  <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
                    <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">
                      Animated Topic-Wise Learning Studio
                    </h1>
                    <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                      Step through loops, pointers, arrays, linked lists, stacks/queues, trees/graphs, and sorting
                      algorithms at your own pace.
                    </p>
                  </div>
                  <AnimatedVisualizer initialType="loops" allowModeSwitch={true} />
                </div>
              )}

              {route === 'marathons' && (
                <MarathonsView
                  marathons={marathons}
                  user={user}
                  onUserUpdated={setUser}
                  onRequireAuth={() => setAuthModalOpen(true)}
                  onOpenProblemInIDE={openProblemInIDE}
                />
              )}

              {route === 'important' && (
                <ImportantTopicsView topics={importantTopics} onOpenProblemInIDE={openProblemInIDE} />
              )}

              {route === 'practice' && (
                <PracticeCenterView
                  problems={problems}
                  submissions={submissions}
                  user={user}
                  onOpenProblemInIDE={openProblemInIDE}
                />
              )}

              {route === 'ide' && (
                <CodeIDE
                  problems={problems}
                  selectedProblemId={selectedProblemId}
                  onSelectProblem={setSelectedProblemId}
                  user={user}
                  onUserUpdated={(u) => {
                    setUser(u);
                    syncUserRecords();
                  }}
                  onRequireAuth={() => setAuthModalOpen(true)}
                  darkMode={darkMode}
                />
              )}

              {route === 'quizzes' && (
                <QuizzesView
                  quizzes={quizzes}
                  attempts={quizAttempts}
                  initialSubjectSlug={quizSubjectSlug}
                  user={user}
                  onUserUpdated={setUser}
                  onAttemptRecorded={(attempt) => setQuizAttempts((prev) => [attempt, ...prev])}
                  onRequireAuth={() => setAuthModalOpen(true)}
                  onRecommendCourse={(slug) => navigateTo('courses', slug)}
                />
              )}

              {(route === 'progress' || route === 'profile') && (
                <DashboardAndProfileView
                  mode={route}
                  user={user}
                  courses={courses}
                  marathons={marathons}
                  submissions={submissions}
                  quizAttempts={quizAttempts}
                  onUserUpdated={setUser}
                  onRequireAuth={() => setAuthModalOpen(true)}
                  onOpenCourse={(slug) => navigateTo('courses', slug)}
                  onOpenProblem={openProblemInIDE}
                />
              )}

              {route === 'admin' && (
                <AdminDashboardView
                  user={user}
                  onAdminAuthenticated={handleAuthenticated}
                  onCatalogRefresh={loadCatalog}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-4 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-4">
        <span>LEARNORA — Learn. Practice. Master. Code Your Future.</span>
        <div className="flex items-center gap-4">
          <button type="button" onClick={() => navigateTo('academy')} className="hover:underline">
            Academy
          </button>
          <button type="button" onClick={() => navigateTo('ide')} className="hover:underline">
            Code IDE
          </button>
          <button type="button" onClick={() => navigateTo('admin')} className="hover:underline">
            Admin
          </button>
        </div>
      </footer>

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />
    </div>
  );
}
