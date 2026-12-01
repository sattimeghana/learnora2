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

export interface PublicCodingProblem extends CodingProblem {
  hiddenTestCount?: number;
}

let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init.headers as Record<string, string>) || {}),
  };
  if (inMemoryToken) {
    headers.Authorization = `Bearer ${inMemoryToken}`;
  }

  const res = await fetch(`/api${path}`, { ...init, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  // Auth
  register: (body: { name: string; email: string; password: string; targetTrack?: string }) =>
    apiFetch<{ token: string; user: UserProfile }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  login: (body: { email: string; password: string }) =>
    apiFetch<{ token: string; user: UserProfile }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  me: () =>
    apiFetch<{
      user: UserProfile;
      submissions: SubmissionRecord[];
      quizAttempts: QuizAttemptRecord[];
    }>('/auth/me'),

  updateProfile: (body: { name: string; bio?: string; targetTrack?: string }) =>
    apiFetch<{ user: UserProfile }>('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  updatePassword: (body: { currentPassword: string; newPassword: string }) =>
    apiFetch<{ ok: boolean; message: string }>('/auth/password', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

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
  getCourses: () => apiFetch<{ courses: Course[] }>('/courses'),

  enrollCourse: (courseId: string) =>
    apiFetch<{ user: UserProfile }>(`/courses/${courseId}/enroll`, { method: 'POST' }),

  completeTopic: (courseId: string, topicId: string) =>
    apiFetch<{ user: UserProfile }>(`/courses/${courseId}/topics/${topicId}/complete`, {
      method: 'POST',
    }),

  // Marathons & Important Topics
  getMarathons: () => apiFetch<{ marathons: MarathonPlaylist[] }>('/marathons'),

  saveMarathonProgress: (
    marathonId: string,
    body: { chapterIndex: number; seconds: number; notes?: string; completed?: boolean }
  ) =>
    apiFetch<{ user: UserProfile }>(`/marathons/${marathonId}/progress`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  getImportantTopics: () => apiFetch<{ importantTopics: ImportantTopicEntry[] }>('/important-topics'),

  // Problems & Execution
  getProblems: () => apiFetch<{ problems: PublicCodingProblem[] }>('/problems'),

  executeCode: (body: {
    language: SupportedLanguage;
    code: string;
    stdin?: string;
    problemId?: string;
    testCaseId?: string;
    runSampleTests?: boolean;
  }) =>
    apiFetch<ExecutionResponse>('/execute', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  submitProblem: (problemId: string, body: { language: SupportedLanguage; code: string }) =>
    apiFetch<{ evaluation: ExecutionResponse; submission: SubmissionRecord; user?: UserProfile }>(
      `/problems/${problemId}/submit`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      }
    ),

  getSubmissions: () => apiFetch<{ submissions: SubmissionRecord[] }>('/submissions'),

  // Quizzes
  getQuizzes: () => apiFetch<{ quizzes: Quiz[] }>('/quizzes'),

  submitQuizAttempt: (
    quizId: string,
    body: { answers: Record<string, number>; timeTakenSec: number }
  ) =>
    apiFetch<{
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
    }),

  getQuizAttempts: () => apiFetch<{ attempts: QuizAttemptRecord[] }>('/quiz-attempts'),

  // Feedback
  submitFeedback: (body: {
    userName: string;
    userEmail?: string;
    type: 'Feedback' | 'Suggestion' | 'Issue Report' | 'Feature Request';
    rating: number;
    subject?: string;
    message: string;
  }) =>
    apiFetch<{ feedback: FeedbackEntry }>('/feedback', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  getMyFeedback: () => apiFetch<{ feedback: FeedbackEntry[] }>('/feedback/mine'),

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
