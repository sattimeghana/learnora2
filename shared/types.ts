export type SupportedLanguage = 'c' | 'cpp' | 'java' | 'python' | 'javascript';

export type DifficultyLevel = 'Beginner' | 'Intermediate' | 'Advanced';

export type ImportantTier = 'Must Learn' | 'Important' | 'Additional Practice';

export type VisualizerType =
  | 'loops'
  | 'pointers'
  | 'arrays'
  | 'linked-list'
  | 'stack-queue'
  | 'trees-graphs'
  | 'sorting-searching';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: 'student' | 'admin';
  avatarUrl?: string;
  bio?: string;
  targetTrack?: string;
  enrolledCourses: string[];
  completedTopics: string[];
  completedMarathons: string[];
  marathonResume: Record<string, { chapterIndex: number; seconds: number; notes?: string }>;
  solvedProblems: string[];
  attemptedProblems: string[];
  streakDays: number;
  lastActiveDate: string;
  weeklyActivity: Record<string, number>; // YYYY-MM-DD -> activity count
  badges: string[];
  createdAt: string;
}

export interface CodeExample {
  language: string;
  title: string;
  code: string;
  expectedOutput: string;
}

export interface TopicMCQ {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface TopicItem {
  id: string;
  title: string;
  summary: string;
  explanation: string;
  realWorldExample: string;
  algorithmSteps: string[];
  pseudocode?: string;
  complexity?: { time: string; space: string };
  visualizerType?: VisualizerType;
  videoDurationSec: number;
  videoUrl?: string;
  codeExamples: CodeExample[];
  revisionNotes: string[];
  interviewQuestions: { question: string; answer: string }[];
  mcqs: TopicMCQ[];
  relatedProblemId?: string;
}

export interface CourseUnit {
  id: string;
  unitNumber: number;
  title: string;
  description: string;
  topics: TopicItem[];
}

export interface Course {
  id: string;
  slug: string;
  title: string;
  shortName: string;
  category: string;
  description: string;
  objectives: string[];
  estimatedHours: number;
  imageUrl?: string;
  units: CourseUnit[];
}

export interface MarathonChapter {
  id: string;
  title: string;
  timestampLabel: string;
  startSec: number;
  durationSec: number;
  summary: string;
  keyTakeaways: string[];
  codeSnippet?: string;
  visualizerType?: VisualizerType;
  videoUrl?: string;
  relatedProblemId?: string;
}

export interface MarathonPlaylist {
  id: string;
  subjectSlug: string;
  subjectName: string;
  title: string;
  marathonType:
    | 'Full Subject'
    | 'Unit-Wise'
    | 'Important Topics'
    | 'Programming Problems'
    | 'Last-Minute Revision'
    | 'Exam Preparation';
  totalDurationSec: number;
  description: string;
  videoUrl?: string;
  chapters: MarathonChapter[];
}

export interface ImportantTopicEntry {
  id: string;
  subjectSlug: string;
  subjectName: string;
  tier: ImportantTier;
  title: string;
  definitions: { term: string; definition: string }[];
  explanation: string;
  algorithm: string[];
  diagramType: VisualizerType;
  exampleProgram: { language: string; code: string; output: string };
  revisionNotes: string[];
  verifiedPracticeNote: string;
  videoUrl?: string;
  mcqs: TopicMCQ[];
  relatedProblemId?: string;
}

export interface TestCase {
  id: string;
  input: string;
  expectedOutput: string;
  isHidden: boolean;
  explanation?: string;
}

export interface CodingProblem {
  id: string;
  slug: string;
  title: string;
  category: string;
  topicTag: string;
  difficulty: DifficultyLevel;
  statement: string;
  inputFormat: string;
  outputFormat: string;
  constraints: string[];
  hints: string[];
  solutionExplanation: string;
  starterCode: Record<SupportedLanguage, string>;
  testCases: TestCase[];
  published: boolean;
  createdAt: string;
}

export interface DiagnosticError {
  category:
    | 'Compilation Error'
    | 'Runtime Error'
    | 'Logical Error'
    | 'Timeout'
    | 'Memory Limit Exceeded'
    | 'Output Limit Exceeded'
    | 'Service Unavailable'
    | 'Server Error';
  errorType: string;
  rawMessage: string;
  file?: string;
  line?: number;
  column?: number;
  relevantLine?: string;
  explanation: string;
  suggestedFix: string;
}

export interface TestCaseResult {
  testCaseId: string;
  index: number;
  isHidden: boolean;
  input?: string;
  expectedOutput?: string;
  actualOutput?: string;
  status: 'Passed' | 'Failed' | 'Running' | 'Not Executed' | 'Error';
  executionTimeMs: number;
  memoryKb?: number;
  error?: DiagnosticError;
}

export interface ExecutionResponse {
  ok: boolean;
  provider: 'judge0' | 'sandbox' | 'unavailable';
  status: 'Accepted' | 'Wrong Answer' | 'Compilation Error' | 'Runtime Error' | 'Time Limit Exceeded' | 'Service Unavailable';
  stdout: string;
  stderr: string;
  executionTimeMs: number;
  memoryKb?: number;
  diagnostics: DiagnosticError[];
  testResults?: TestCaseResult[];
  summary?: {
    total: number;
    passed: number;
    failed: number;
  };
}

export interface SubmissionRecord {
  id: string;
  userId: string;
  problemId: string;
  problemTitle: string;
  language: SupportedLanguage;
  code: string;
  verdict: string;
  passedCount: number;
  totalCount: number;
  executionTimeMs: number;
  memoryKb?: number;
  createdAt: string;
}

export interface QuizQuestion {
  id: string;
  topic: string;
  questionType: 'MCQ' | 'Output Prediction' | 'Debugging' | 'Algorithm';
  prompt: string;
  codeSnippet?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface Quiz {
  id: string;
  subjectSlug: string;
  subjectName: string;
  title: string;
  quizMode: 'Topic-Wise' | 'Unit-Wise' | 'Full Subject Exam';
  durationMinutes: number;
  questions: QuizQuestion[];
}

export interface QuizAttemptRecord {
  id: string;
  userId: string;
  quizId: string;
  quizTitle: string;
  subjectSlug: string;
  score: number;
  totalQuestions: number;
  percentage: number;
  timeTakenSec: number;
  weakTopics: string[];
  createdAt: string;
}

export interface FeedbackEntry {
  id: string;
  userId?: string;
  userName: string;
  userEmail?: string;
  type: 'Feedback' | 'Suggestion' | 'Issue Report' | 'Feature Request';
  rating: number;
  subject?: string;
  message: string;
  status: 'Open' | 'Reviewed' | 'Resolved';
  adminNote?: string;
  createdAt: string;
}
