import type {
  CodingProblem,
  Course,
  ExecutionResponse,
  FeedbackEntry,
  ImportantTopicEntry,
  MarathonPlaylist,
  Quiz,
  QuizAttemptRecord,
  SubmissionRecord,
  SupportedLanguage,
  UserProfile,
} from '../../shared/types';
import {
  SEED_COURSES,
  SEED_IMPORTANT_TOPICS,
  SEED_MARATHONS,
  SEED_PROBLEMS,
  SEED_QUIZZES,
} from '../../server/seedData';

export interface PublicCodingProblem extends CodingProblem {
  hiddenTestCount?: number;
}

const API_BASE = ((import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_BASE_URL || '').replace(
  /\/+$/,
  ''
);

export function assetUrl(path: string): string {
  if (!path) return path;
  if (/^https?:\/\//i.test(path)) return path;
  const base = ((import.meta as unknown as { env?: Record<string, string> }).env?.BASE_URL || '/').replace(/\/+$/, '');
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${base}${clean}`;
}

let inMemoryToken: string | null = null;
let staticModeUser: UserProfile | null = null;
const staticQuizAttempts: QuizAttemptRecord[] = [];
const staticFeedback: FeedbackEntry[] = [];

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

class StaticHostUnavailableError extends Error {
  constructor() {
    super('STATIC_HOST_NO_BACKEND');
  }
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init.headers as Record<string, string>) || {}),
  };
  if (inMemoryToken) {
    headers.Authorization = `Bearer ${inMemoryToken}`;
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api${path}`, { ...init, headers });
  } catch {
    throw new StaticHostUnavailableError();
  }

  const contentType = res.headers.get('content-type') || '';
  if ((res.status === 404 || res.status === 405) && !contentType.includes('application/json')) {
    throw new StaticHostUnavailableError();
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

function buildStaticUser(email: string, name?: string, targetTrack?: string): UserProfile {
  const cleanEmail = email.trim().toLowerCase();
  const prefix = cleanEmail.split('@')[0]?.replace(/[._-]+/g, ' ').trim() || 'Student';
  const derivedName = prefix
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
    .slice(0, 60);
  const today = new Date().toISOString().slice(0, 10);

  return {
    id: `static_${cleanEmail}`,
    name: name && name.trim().length >= 2 ? name.trim() : derivedName || 'LEARNORA Student',
    email: cleanEmail,
    role: 'student',
    avatarUrl: '/src/assets/images/academy_avatar_default_1796142625346.jpg',
    bio: 'Computer Science & Software Engineering Learner',
    targetTrack: targetTrack || 'C Programming & DSA',
    enrolledCourses: ['course-c'],
    completedTopics: [],
    completedMarathons: [],
    marathonResume: {},
    solvedProblems: [],
    attemptedProblems: [],
    streakDays: 1,
    lastActiveDate: today,
    weeklyActivity: { [today]: 1 },
    badges: ['Academy Explorer'],
    createdAt: new Date().toISOString(),
  };
}

export const api = {
  // Auth
  register: async (body: { name?: string; email: string; password: string; targetTrack?: string }) => {
    try {
      return await apiFetch<{ token: string; user: UserProfile }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(body),
      });
    } catch (err) {
      if (err instanceof StaticHostUnavailableError) {
        if (!body.email.includes('@') || body.password.length < 6) {
          throw new Error('Valid email and password (min 6 chars) are required.');
        }
        staticModeUser = buildStaticUser(body.email, body.name, body.targetTrack);
        const token = `static-session-${Date.now()}`;
        return { token, user: staticModeUser };
      }
      throw err;
    }
  },

  login: async (body: { email: string; password: string }) => {
    try {
      return await apiFetch<{ token: string; user: UserProfile }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(body),
      });
    } catch (err) {
      if (err instanceof StaticHostUnavailableError) {
        if (!body.email.includes('@') || body.password.length < 6) {
          throw new Error('Valid email and password (min 6 chars) are required.');
        }
        staticModeUser = staticModeUser?.email === body.email.trim().toLowerCase()
          ? staticModeUser
          : buildStaticUser(body.email);
        const token = `static-session-${Date.now()}`;
        return { token, user: staticModeUser };
      }
      throw err;
    }
  },

  me: async () => {
    try {
      return await apiFetch<{
        user: UserProfile;
        submissions: SubmissionRecord[];
        quizAttempts: QuizAttemptRecord[];
      }>('/auth/me');
    } catch (err) {
      if (err instanceof StaticHostUnavailableError && staticModeUser) {
        return { user: staticModeUser, submissions: [], quizAttempts: staticQuizAttempts };
      }
      throw err;
    }
  },

  updateProfile: async (body: { name: string; bio?: string; targetTrack?: string }) => {
    try {
      return await apiFetch<{ user: UserProfile }>('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify(body),
      });
    } catch (err) {
      if (err instanceof StaticHostUnavailableError && staticModeUser) {
        staticModeUser = { ...staticModeUser, ...body };
        return { user: staticModeUser };
      }
      throw err;
    }
  },

  updatePassword: async (body: { currentPassword: string; newPassword: string }) => {
    try {
      return await apiFetch<{ ok: boolean; message: string }>('/auth/password', {
        method: 'PUT',
        body: JSON.stringify(body),
      });
    } catch (err) {
      if (err instanceof StaticHostUnavailableError) {
        return { ok: true, message: 'Password updated for this static browser session.' };
      }
      throw err;
    }
  },

  // Admin auth
  adminStatus: () => apiFetch<{ hasEnvPasscode: boolean; claimed: boolean }>('/admin/status'),

  adminClaim: (body: { name: string; email: string; passcode: string }) =>
    apiFetch<{ token: string; user: UserProfile }>('/admin/claim', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  adminLogin: (body: { passcode: string; email?: string }) =>
    apiFetch<{ token: string; user: UserProfile }>('/admin/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  // Curriculum
  getCourses: async () => {
    try {
      return await apiFetch<{ courses: Course[] }>('/courses');
    } catch (err) {
      if (err instanceof StaticHostUnavailableError) {
        return { courses: SEED_COURSES };
      }
      throw err;
    }
  },

  enrollCourse: async (courseId: string) => {
    try {
      return await apiFetch<{ user: UserProfile }>(`/courses/${courseId}/enroll`, { method: 'POST' });
    } catch (err) {
      if (err instanceof StaticHostUnavailableError && staticModeUser) {
        staticModeUser = {
          ...staticModeUser,
          enrolledCourses: Array.from(new Set([...staticModeUser.enrolledCourses, courseId])),
        };
        return { user: staticModeUser };
      }
      throw err;
    }
  },

  completeTopic: async (courseId: string, topicId: string) => {
    try {
      return await apiFetch<{ user: UserProfile }>(`/courses/${courseId}/topics/${topicId}/complete`, {
        method: 'POST',
      });
    } catch (err) {
      if (err instanceof StaticHostUnavailableError && staticModeUser) {
        staticModeUser = {
          ...staticModeUser,
          enrolledCourses: Array.from(new Set([...staticModeUser.enrolledCourses, courseId])),
          completedTopics: Array.from(new Set([...staticModeUser.completedTopics, topicId])),
        };
        return { user: staticModeUser };
      }
      throw err;
    }
  },

  // Marathons & Important Topics
  getMarathons: async () => {
    try {
      return await apiFetch<{ marathons: MarathonPlaylist[] }>('/marathons');
    } catch (err) {
      if (err instanceof StaticHostUnavailableError) {
        return { marathons: SEED_MARATHONS };
      }
      throw err;
    }
  },

  saveMarathonProgress: async (
    marathonId: string,
    body: { chapterIndex: number; seconds: number; notes?: string; completed?: boolean }
  ) => {
    try {
      return await apiFetch<{ user: UserProfile }>(`/marathons/${marathonId}/progress`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
    } catch (err) {
      if (err instanceof StaticHostUnavailableError && staticModeUser) {
        staticModeUser = {
          ...staticModeUser,
          marathonResume: {
            ...staticModeUser.marathonResume,
            [marathonId]: { chapterIndex: body.chapterIndex, seconds: body.seconds, notes: body.notes },
          },
          completedMarathons: body.completed
            ? Array.from(new Set([...staticModeUser.completedMarathons, marathonId]))
            : staticModeUser.completedMarathons,
        };
        return { user: staticModeUser };
      }
      throw err;
    }
  },

  getImportantTopics: async () => {
    try {
      return await apiFetch<{ importantTopics: ImportantTopicEntry[] }>('/important-topics');
    } catch (err) {
      if (err instanceof StaticHostUnavailableError) {
        return { importantTopics: SEED_IMPORTANT_TOPICS };
      }
      throw err;
    }
  },

  // Problems & Execution
  getProblems: async () => {
    try {
      return await apiFetch<{ problems: PublicCodingProblem[] }>('/problems');
    } catch (err) {
      if (err instanceof StaticHostUnavailableError) {
        return {
          problems: SEED_PROBLEMS.map((p) => ({
            ...p,
            testCases: p.testCases.filter((tc) => !tc.isHidden),
            hiddenTestCount: p.testCases.filter((tc) => tc.isHidden).length,
          })),
        };
      }
      throw err;
    }
  },

  executeCode: async (body: {
    language: SupportedLanguage;
    code: string;
    stdin?: string;
    problemId?: string;
    testCaseId?: string;
    runSampleTests?: boolean;
  }): Promise<ExecutionResponse> => {
    try {
      return await apiFetch<ExecutionResponse>('/execute', {
        method: 'POST',
        body: JSON.stringify(body),
      });
    } catch (err) {
      if (err instanceof StaticHostUnavailableError) {
        return {
          ok: false,
          provider: 'unavailable',
          status: 'Service Unavailable',
          stdout: '',
          stderr: 'Code execution requires the LEARNORA Node.js backend or Judge0 server (VITE_API_BASE_URL).',
          executionTimeMs: 0,
          diagnostics: [
            {
              category: 'Service Unavailable',
              errorType: 'Execution Service Unavailable',
              rawMessage: 'No backend API server detected at this static origin.',
              explanation: 'Static GitHub Pages hosting cannot compile C/C++/Python on the server without VITE_API_BASE_URL.',
              suggestedFix: 'Run the full-stack LEARNORA server or configure VITE_API_BASE_URL for your hosted Node.js backend.',
            },
          ],
        };
      }
      throw err;
    }
  },

  submitProblem: async (problemId: string, body: { language: SupportedLanguage; code: string }) => {
    try {
      return await apiFetch<{ evaluation: ExecutionResponse; submission: SubmissionRecord; user?: UserProfile }>(
        `/problems/${problemId}/submit`,
        {
          method: 'POST',
          body: JSON.stringify(body),
        }
      );
    } catch (err) {
      if (err instanceof StaticHostUnavailableError) {
        const evaluation: ExecutionResponse = {
          ok: false,
          provider: 'unavailable',
          status: 'Service Unavailable',
          stdout: '',
          stderr: 'Hidden test grading requires the LEARNORA Node.js backend or Judge0 server (VITE_API_BASE_URL).',
          executionTimeMs: 0,
          diagnostics: [
            {
              category: 'Service Unavailable',
              errorType: 'Grading Service Unavailable',
              rawMessage: 'No backend API server detected at this static origin.',
              explanation: 'Static GitHub Pages hosting cannot compile and grade hidden test cases without VITE_API_BASE_URL.',
              suggestedFix: 'Run the full-stack LEARNORA server or configure VITE_API_BASE_URL for your hosted Node.js backend.',
            },
          ],
        };
        const submission: SubmissionRecord = {
          id: `sub_static_${Date.now()}`,
          userId: staticModeUser?.id || 'guest',
          problemId,
          problemTitle: problemId,
          language: body.language,
          code: body.code,
          verdict: 'Service Unavailable',
          passedCount: 0,
          totalCount: 0,
          executionTimeMs: 0,
          createdAt: new Date().toISOString(),
        };
        return { evaluation, submission, user: staticModeUser ?? undefined };
      }
      throw err;
    }
  },

  getSubmissions: async () => {
    try {
      return await apiFetch<{ submissions: SubmissionRecord[] }>('/submissions');
    } catch (err) {
      if (err instanceof StaticHostUnavailableError) {
        return { submissions: [] };
      }
      throw err;
    }
  },

  // Quizzes
  getQuizzes: async () => {
    try {
      return await apiFetch<{ quizzes: Quiz[] }>('/quizzes');
    } catch (err) {
      if (err instanceof StaticHostUnavailableError) {
        return { quizzes: SEED_QUIZZES };
      }
      throw err;
    }
  },

  submitQuizAttempt: async (
    quizId: string,
    body: { answers: Record<string, number>; timeTakenSec: number }
  ) => {
    try {
      return await apiFetch<{
        attempt: QuizAttemptRecord;
        breakdown: {
          questionId: string;
          topic: string;
          chosenIndex: number;
          correctIndex: number;
          isCorrect: boolean;
          explanation: string;
        }[];
        user?: UserProfile;
      }>(`/quizzes/${quizId}/attempt`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
    } catch (err) {
      if (err instanceof StaticHostUnavailableError) {
        const quiz = SEED_QUIZZES.find((q) => q.id === quizId);
        if (!quiz) throw new Error('Quiz not found.');
        let score = 0;
        const weakSet = new Set<string>();
        const breakdown = quiz.questions.map((q) => {
          const chosen = body.answers[q.id] ?? -1;
          const isCorrect = chosen === q.correctIndex;
          if (isCorrect) score++;
          else weakSet.add(q.topic);
          return {
            questionId: q.id,
            topic: q.topic,
            chosenIndex: chosen,
            correctIndex: q.correctIndex,
            isCorrect,
            explanation: q.explanation,
          };
        });
        const attempt: QuizAttemptRecord = {
          id: `qa_static_${Date.now()}`,
          userId: staticModeUser?.id || 'guest',
          quizId: quiz.id,
          quizTitle: quiz.title,
          subjectSlug: quiz.subjectSlug,
          score,
          totalQuestions: quiz.questions.length,
          percentage: Math.round((score / Math.max(1, quiz.questions.length)) * 100),
          timeTakenSec: body.timeTakenSec,
          weakTopics: Array.from(weakSet),
          createdAt: new Date().toISOString(),
        };
        staticQuizAttempts.unshift(attempt);
        return { attempt, breakdown, user: staticModeUser ?? undefined };
      }
      throw err;
    }
  },

  getQuizAttempts: async () => {
    try {
      return await apiFetch<{ attempts: QuizAttemptRecord[] }>('/quiz-attempts');
    } catch (err) {
      if (err instanceof StaticHostUnavailableError) {
        return { attempts: staticQuizAttempts };
      }
      throw err;
    }
  },

  // Feedback
  submitFeedback: async (body: {
    userName: string;
    userEmail?: string;
    type: 'Feedback' | 'Suggestion' | 'Issue Report' | 'Feature Request';
    rating: number;
    subject?: string;
    message: string;
  }) => {
    try {
      return await apiFetch<{ feedback: FeedbackEntry }>('/feedback', {
        method: 'POST',
        body: JSON.stringify(body),
      });
    } catch (err) {
      if (err instanceof StaticHostUnavailableError) {
        const entry: FeedbackEntry = {
          id: `fb_static_${Date.now()}`,
          userName: body.userName,
          userEmail: body.userEmail,
          type: body.type,
          rating: body.rating,
          subject: body.subject,
          message: body.message,
          status: 'Open',
          createdAt: new Date().toISOString(),
        };
        staticFeedback.unshift(entry);
        return { feedback: entry };
      }
      throw err;
    }
  },

  getMyFeedback: async () => {
    try {
      return await apiFetch<{ feedback: FeedbackEntry[] }>('/feedback/mine');
    } catch (err) {
      if (err instanceof StaticHostUnavailableError) {
        return { feedback: staticFeedback };
      }
      throw err;
    }
  },

  // Admin management
  adminOverview: () =>
    apiFetch<{
      users: UserProfile[];
      courses: Course[];
      marathons: MarathonPlaylist[];
      importantTopics: ImportantTopicEntry[];
      problems: CodingProblem[];
      submissions: SubmissionRecord[];
      quizzes: Quiz[];
      quizAttempts: QuizAttemptRecord[];
      feedback: FeedbackEntry[];
    }>('/admin/overview'),

  adminSetUserRole: (userId: string, role: 'student' | 'admin') =>
    apiFetch<{ user: UserProfile }>(`/admin/users/${userId}/role`, {
      method: 'PUT',
      body: JSON.stringify({ role }),
    }),

  adminSaveProblem: (problem: Partial<CodingProblem>) =>
    apiFetch<{ problem: CodingProblem }>('/admin/problems', {
      method: 'POST',
      body: JSON.stringify(problem),
    }),

  adminSetMarathonVideo: (marathonId: string, body: { chapterId?: string; videoUrl: string }) =>
    apiFetch<{ marathon: MarathonPlaylist }>(`/admin/marathons/${marathonId}/video`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  adminSetTopicVideo: (courseId: string, topicId: string, videoUrl: string) =>
    apiFetch<{ course: Course }>(`/admin/courses/${courseId}/topics/${topicId}/video`, {
      method: 'PUT',
      body: JSON.stringify({ videoUrl }),
    }),

  adminSaveImportantTopic: (body: {
    id?: string;
    subjectSlug: string;
    subjectName: string;
    tier: 'Must Learn' | 'Important' | 'Additional Practice';
    title: string;
    explanation: string;
    revisionNotes: string[];
  }) =>
    apiFetch<{ importantTopic: ImportantTopicEntry }>('/admin/important-topics', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  adminSaveQuiz: (quiz: Partial<Quiz>) =>
    apiFetch<{ quiz: Quiz }>('/admin/quizzes', {
      method: 'POST',
      body: JSON.stringify(quiz),
    }),

  adminUpdateFeedback: (id: string, body: { status: 'Open' | 'Reviewed' | 'Resolved'; adminNote?: string }) =>
    apiFetch<{ feedback: FeedbackEntry }>(`/admin/feedback/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
};
