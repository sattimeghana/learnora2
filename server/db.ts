import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import type {
  Course,
  MarathonPlaylist,
  ImportantTopicEntry,
  CodingProblem,
  SubmissionRecord,
  Quiz,
  QuizAttemptRecord,
  FeedbackEntry,
  UserProfile,
} from '../shared/types.ts';
import {
  UserModel,
  CourseModel,
  MarathonModel,
  ImportantTopicModel,
  ProblemModel,
  SubmissionModel,
  QuizModel,
  QuizAttemptModel,
  FeedbackModel,
  AdminCredentialModel,
} from './models.ts';
import {
  SEED_COURSES,
  SEED_MARATHONS,
  SEED_IMPORTANT_TOPICS,
  SEED_PROBLEMS,
  SEED_QUIZZES,
} from './seedData.ts';

export interface StoredUser extends UserProfile {
  passwordHash: string;
}

interface DiskStore {
  users: StoredUser[];
  courses: Course[];
  marathons: MarathonPlaylist[];
  importantTopics: ImportantTopicEntry[];
  problems: CodingProblem[];
  submissions: SubmissionRecord[];
  quizzes: Quiz[];
  quizAttempts: QuizAttemptRecord[];
  feedback: FeedbackEntry[];
  adminCredential: { passcodeHash: string; claimedByEmail?: string; claimedAt?: string } | null;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'learnora-db.json');

let useMongo = false;
let memoryStore: DiskStore | null = null;

function buildInitialStore(): DiskStore {
  return {
    users: [],
    courses: structuredClone(SEED_COURSES),
    marathons: structuredClone(SEED_MARATHONS),
    importantTopics: structuredClone(SEED_IMPORTANT_TOPICS),
    problems: structuredClone(SEED_PROBLEMS),
    submissions: [],
    quizzes: structuredClone(SEED_QUIZZES),
    quizAttempts: [],
    feedback: [],
    adminCredential: null,
  };
}

function readDiskStore(): DiskStore {
  if (memoryStore) return memoryStore;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    memoryStore = buildInitialStore();
    writeDiskStore(memoryStore);
    return memoryStore;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DiskStore>;
    const initial = buildInitialStore();
    const seedTopicVisMap = new Map<string, Course['units'][number]['topics'][number]['visualizerType']>();
    for (const sc of SEED_COURSES) {
      for (const su of sc.units) {
        for (const st of su.topics) {
          if (st.visualizerType) seedTopicVisMap.set(st.id, st.visualizerType);
        }
      }
    }
    const hydratedCourses = (parsed.courses && parsed.courses.length > 0 ? parsed.courses : initial.courses).map((c) => ({
      ...c,
      units: c.units.map((u) => ({
        ...u,
        topics: u.topics.map((t) => ({
          ...t,
          visualizerType: t.visualizerType || seedTopicVisMap.get(t.id),
        })),
      })),
    }));

    memoryStore = {
      users: parsed.users ?? [],
      courses: hydratedCourses,
      marathons: parsed.marathons && parsed.marathons.length > 0 ? parsed.marathons : initial.marathons,
      importantTopics:
        parsed.importantTopics && parsed.importantTopics.length > 0
          ? parsed.importantTopics
          : initial.importantTopics,
      problems: parsed.problems && parsed.problems.length > 0 ? parsed.problems : initial.problems,
      submissions: parsed.submissions ?? [],
      quizzes: parsed.quizzes && parsed.quizzes.length > 0 ? parsed.quizzes : initial.quizzes,
      quizAttempts: parsed.quizAttempts ?? [],
      feedback: parsed.feedback ?? [],
      adminCredential: parsed.adminCredential ?? null,
    };
    return memoryStore;
  } catch {
    memoryStore = buildInitialStore();
    writeDiskStore(memoryStore);
    return memoryStore;
  }
}

function writeDiskStore(store: DiskStore): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

export async function initDatabase(): Promise<{ mode: 'mongodb' | 'disk' }> {
  const uri = process.env.MONGODB_URI?.trim();
  if (uri) {
    try {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
      useMongo = true;
      // Seed collections if empty
      if ((await CourseModel.countDocuments()) === 0) {
        await CourseModel.insertMany(SEED_COURSES);
      }
      if ((await MarathonModel.countDocuments()) === 0) {
        await MarathonModel.insertMany(SEED_MARATHONS);
      }
      if ((await ImportantTopicModel.countDocuments()) === 0) {
        await ImportantTopicModel.insertMany(SEED_IMPORTANT_TOPICS);
      }
      if ((await ProblemModel.countDocuments()) === 0) {
        await ProblemModel.insertMany(SEED_PROBLEMS);
      }
      if ((await QuizModel.countDocuments()) === 0) {
        await QuizModel.insertMany(SEED_QUIZZES);
      }
      return { mode: 'mongodb' };
    } catch (err) {
      console.warn('MongoDB connection failed, falling back to persistent disk store:', (err as Error).message);
      useMongo = false;
    }
  }
  readDiskStore();
  return { mode: 'disk' };
}

export function sanitizeUser(u: StoredUser): UserProfile {
  const { passwordHash: _ph, ...profile } = u;
  return profile;
}

export const db = {
  // Users
  async findUserByEmail(email: string): Promise<StoredUser | null> {
    const normalized = email.trim().toLowerCase();
    if (useMongo) {
      const doc = await UserModel.findOne({ email: normalized }).lean<StoredUser>();
      return doc ?? null;
    }
    const s = readDiskStore();
    return s.users.find((u) => u.email.toLowerCase() === normalized) ?? null;
  },

  async findUserById(id: string): Promise<StoredUser | null> {
    if (useMongo) {
      const doc = await UserModel.findOne({ id }).lean<StoredUser>();
      return doc ?? null;
    }
    const s = readDiskStore();
    return s.users.find((u) => u.id === id) ?? null;
  },

  async listUsers(): Promise<UserProfile[]> {
    if (useMongo) {
      const docs = await UserModel.find().lean<StoredUser[]>();
      return docs.map(sanitizeUser);
    }
    return readDiskStore().users.map(sanitizeUser);
  },

  async createUser(user: StoredUser): Promise<StoredUser> {
    if (useMongo) {
      await UserModel.create(user);
      return user;
    }
    const s = readDiskStore();
    s.users.push(user);
    writeDiskStore(s);
    return user;
  },

  async updateUser(id: string, patch: Partial<StoredUser>): Promise<StoredUser | null> {
    if (useMongo) {
      const updated = await UserModel.findOneAndUpdate({ id }, { $set: patch }, { new: true }).lean<StoredUser>();
      return updated ?? null;
    }
    const s = readDiskStore();
    const idx = s.users.findIndex((u) => u.id === id);
    if (idx === -1) return null;
    s.users[idx] = { ...s.users[idx], ...patch };
    writeDiskStore(s);
    return s.users[idx];
  },

  // Admin credential
  async getAdminCredential(): Promise<{ passcodeHash: string; claimedByEmail?: string; claimedAt?: string } | null> {
    if (useMongo) {
      const doc = await AdminCredentialModel.findOne({ id: 'primary' }).lean<{
        passcodeHash: string;
        claimedByEmail?: string;
        claimedAt?: string;
      }>();
      return doc ?? null;
    }
    return readDiskStore().adminCredential;
  },

  async setAdminCredential(cred: { passcodeHash: string; claimedByEmail?: string; claimedAt?: string }): Promise<void> {
    if (useMongo) {
      await AdminCredentialModel.findOneAndUpdate(
        { id: 'primary' },
        { id: 'primary', ...cred },
        { upsert: true, new: true }
      );
      return;
    }
    const s = readDiskStore();
    s.adminCredential = cred;
    writeDiskStore(s);
  },

  // Courses
  async listCourses(): Promise<Course[]> {
    if (useMongo) {
      return await CourseModel.find().lean<Course[]>();
    }
    return readDiskStore().courses;
  },

  async saveCourse(course: Course): Promise<Course> {
    if (useMongo) {
      await CourseModel.findOneAndUpdate({ id: course.id }, course, { upsert: true, new: true });
      return course;
    }
    const s = readDiskStore();
    const idx = s.courses.findIndex((c) => c.id === course.id);
    if (idx >= 0) s.courses[idx] = course;
    else s.courses.push(course);
    writeDiskStore(s);
    return course;
  },

  // Marathons
  async listMarathons(): Promise<MarathonPlaylist[]> {
    if (useMongo) {
      return await MarathonModel.find().lean<MarathonPlaylist[]>();
    }
    return readDiskStore().marathons;
  },

  async saveMarathon(marathon: MarathonPlaylist): Promise<MarathonPlaylist> {
    if (useMongo) {
      await MarathonModel.findOneAndUpdate({ id: marathon.id }, marathon, { upsert: true, new: true });
      return marathon;
    }
    const s = readDiskStore();
    const idx = s.marathons.findIndex((m) => m.id === marathon.id);
    if (idx >= 0) s.marathons[idx] = marathon;
    else s.marathons.push(marathon);
    writeDiskStore(s);
    return marathon;
  },

  // Important Topics
  async listImportantTopics(): Promise<ImportantTopicEntry[]> {
    if (useMongo) {
      return await ImportantTopicModel.find().lean<ImportantTopicEntry[]>();
    }
    return readDiskStore().importantTopics;
  },

  async saveImportantTopic(entry: ImportantTopicEntry): Promise<ImportantTopicEntry> {
    if (useMongo) {
      await ImportantTopicModel.findOneAndUpdate({ id: entry.id }, entry, { upsert: true, new: true });
      return entry;
    }
    const s = readDiskStore();
    const idx = s.importantTopics.findIndex((t) => t.id === entry.id);
    if (idx >= 0) s.importantTopics[idx] = entry;
    else s.importantTopics.push(entry);
    writeDiskStore(s);
    return entry;
  },

  // Problems
  async listProblems(includeUnpublished = false): Promise<CodingProblem[]> {
    if (useMongo) {
      const q = includeUnpublished ? {} : { published: true };
      return await ProblemModel.find(q).lean<CodingProblem[]>();
    }
    const all = readDiskStore().problems;
    return includeUnpublished ? all : all.filter((p) => p.published);
  },

  async findProblemById(id: string): Promise<CodingProblem | null> {
    if (useMongo) {
      const doc = await ProblemModel.findOne({ id }).lean<CodingProblem>();
      return doc ?? null;
    }
    return readDiskStore().problems.find((p) => p.id === id) ?? null;
  },

  async saveProblem(problem: CodingProblem): Promise<CodingProblem> {
    if (useMongo) {
      await ProblemModel.findOneAndUpdate({ id: problem.id }, problem, { upsert: true, new: true });
      return problem;
    }
    const s = readDiskStore();
    const idx = s.problems.findIndex((p) => p.id === problem.id);
    if (idx >= 0) s.problems[idx] = problem;
    else s.problems.push(problem);
    writeDiskStore(s);
    return problem;
  },

  // Submissions
  async listSubmissionsByUser(userId: string): Promise<SubmissionRecord[]> {
    if (useMongo) {
      return await SubmissionModel.find({ userId }).sort({ createdAt: -1 }).limit(100).lean<SubmissionRecord[]>();
    }
    return readDiskStore()
      .submissions.filter((sub) => sub.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 100);
  },

  async listAllSubmissions(): Promise<SubmissionRecord[]> {
    if (useMongo) {
      return await SubmissionModel.find().sort({ createdAt: -1 }).limit(200).lean<SubmissionRecord[]>();
    }
    return readDiskStore().submissions.slice(-200).reverse();
  },

  async createSubmission(sub: SubmissionRecord): Promise<SubmissionRecord> {
    if (useMongo) {
      await SubmissionModel.create(sub);
      return sub;
    }
    const s = readDiskStore();
    s.submissions.push(sub);
    writeDiskStore(s);
    return sub;
  },

  // Quizzes
  async listQuizzes(): Promise<Quiz[]> {
    if (useMongo) {
      return await QuizModel.find().lean<Quiz[]>();
    }
    return readDiskStore().quizzes;
  },

  async saveQuiz(quiz: Quiz): Promise<Quiz> {
    if (useMongo) {
      await QuizModel.findOneAndUpdate({ id: quiz.id }, quiz, { upsert: true, new: true });
      return quiz;
    }
    const s = readDiskStore();
    const idx = s.quizzes.findIndex((q) => q.id === quiz.id);
    if (idx >= 0) s.quizzes[idx] = quiz;
    else s.quizzes.push(quiz);
    writeDiskStore(s);
    return quiz;
  },

  // Quiz Attempts
  async listQuizAttemptsByUser(userId: string): Promise<QuizAttemptRecord[]> {
    if (useMongo) {
      return await QuizAttemptModel.find({ userId }).sort({ createdAt: -1 }).lean<QuizAttemptRecord[]>();
    }
    return readDiskStore()
      .quizAttempts.filter((a) => a.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async listAllQuizAttempts(): Promise<QuizAttemptRecord[]> {
    if (useMongo) {
      return await QuizAttemptModel.find().sort({ createdAt: -1 }).limit(200).lean<QuizAttemptRecord[]>();
    }
    return readDiskStore().quizAttempts.slice(-200).reverse();
  },

  async createQuizAttempt(attempt: QuizAttemptRecord): Promise<QuizAttemptRecord> {
    if (useMongo) {
      await QuizAttemptModel.create(attempt);
      return attempt;
    }
    const s = readDiskStore();
    s.quizAttempts.push(attempt);
    writeDiskStore(s);
    return attempt;
  },

  // Feedback
  async listFeedback(): Promise<FeedbackEntry[]> {
    if (useMongo) {
      return await FeedbackModel.find().sort({ createdAt: -1 }).lean<FeedbackEntry[]>();
    }
    return readDiskStore().feedback.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async createFeedback(entry: FeedbackEntry): Promise<FeedbackEntry> {
    if (useMongo) {
      await FeedbackModel.create(entry);
      return entry;
    }
    const s = readDiskStore();
    s.feedback.push(entry);
    writeDiskStore(s);
    return entry;
  },

  async updateFeedback(id: string, patch: Partial<FeedbackEntry>): Promise<FeedbackEntry | null> {
    if (useMongo) {
      const updated = await FeedbackModel.findOneAndUpdate({ id }, { $set: patch }, { new: true }).lean<FeedbackEntry>();
      return updated ?? null;
    }
    const s = readDiskStore();
    const idx = s.feedback.findIndex((f) => f.id === id);
    if (idx === -1) return null;
    s.feedback[idx] = { ...s.feedback[idx], ...patch };
    writeDiskStore(s);
    return s.feedback[idx];
  },
};

export function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function recordUserActivity(userId: string): Promise<StoredUser | null> {
  const user = await db.findUserById(userId);
  if (!user) return null;
  const today = todayKey();
  const weekly = { ...(user.weeklyActivity || {}) };
  weekly[today] = (weekly[today] || 0) + 1;

  let streakDays = user.streakDays || 0;
  if (user.lastActiveDate !== today) {
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    streakDays = user.lastActiveDate === yesterday ? streakDays + 1 : 1;
  }

  return await db.updateUser(userId, {
    weeklyActivity: weekly,
    lastActiveDate: today,
    streakDays,
  });
}
