import crypto from 'crypto';
import express, { type Router } from 'express';
import { z } from 'zod';
import {
  hashPassword,
  verifyPassword,
  signAuthToken,
  requireAuth,
  requireAdmin,
  optionalAuth,
  timingSafeEqualStrings,
  type AuthenticatedRequest,
} from './auth';
import { db, recordUserActivity, sanitizeUser, todayKey } from './db';
import { evaluateProblemTestCases, executeCustomCode } from './executor';
import type {
  CodingProblem,
  ImportantTopicEntry,
  Quiz,
  SupportedLanguage,
  UserProfile,
} from '../shared/types';

const languageSchema = z.enum(['c', 'cpp', 'java', 'python', 'javascript']);

function isSafeHttpsUrl(val: string): boolean {
  if (!val) return true;
  try {
    const u = new URL(val);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

function awardBadges(user: UserProfile, submissionsCount: number, bestQuizPct: number): string[] {
  const badges = new Set(user.badges || []);
  if (user.enrolledCourses.length >= 1) badges.add('Academy Explorer');
  if (user.completedTopics.length >= 5) badges.add('Concept Builder');
  if (user.solvedProblems.length >= 1) badges.add('First Accepted');
  if (user.solvedProblems.length >= 5) badges.add('Problem Solver');
  if (submissionsCount >= 10) badges.add('Persistent Coder');
  if (bestQuizPct >= 80) badges.add('Quiz Honor');
  if (user.streakDays >= 3) badges.add('3-Day Streak');
  return Array.from(badges);
}

export function createApiRouter(): Router {
  const router = express.Router();

  router.get('/health', (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  // ---------------- AUTH ----------------
  router.post('/auth/register', async (req, res) => {
    const schema = z.object({
      name: z.string().trim().max(80).optional(),
      email: z.string().trim().email().max(120),
      password: z.string().min(6).max(128),
      targetTrack: z.string().trim().max(80).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Valid email and password (min 6 chars) are required.' });
      return;
    }

    const email = parsed.data.email.toLowerCase();
    const existing = await db.findUserByEmail(email);
    if (existing) {
      if (await verifyPassword(parsed.data.password, existing.passwordHash)) {
        const updated = (await recordUserActivity(existing.id)) ?? existing;
        const token = signAuthToken(updated);
        res.json({ token, user: sanitizeUser(updated) });
        return;
      }
      res.status(409).json({ error: 'An account with this email already exists with a different password.' });
      return;
    }

    const rawPrefix = email.split('@')[0]?.replace(/[._-]+/g, ' ').trim() || 'Student';
    const derivedName = rawPrefix
      .split(/\s+/)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ')
      .slice(0, 60);
    const finalName =
      parsed.data.name && parsed.data.name.length >= 2
        ? parsed.data.name
        : derivedName.length >= 2
          ? derivedName
          : 'LEARNORA Student';

    const passwordHash = await hashPassword(parsed.data.password);
    const today = todayKey();
    const newUser = await db.createUser({
      id: `usr_${crypto.randomUUID()}`,
      name: finalName,
      email,
      passwordHash,
      role: 'student',
      avatarUrl: '/src/assets/images/academy_avatar_default_1796142625346.jpg',
      bio: 'Computer Science & Software Engineering Learner',
      targetTrack: parsed.data.targetTrack || 'C Programming & DSA',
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
    });

    const token = signAuthToken(newUser);
    res.status(201).json({ token, user: sanitizeUser(newUser) });
  });

  router.post('/auth/login', async (req, res) => {
    const schema = z.object({
      email: z.string().trim().email().max(120),
      password: z.string().min(6).max(128),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Valid email and password (min 6 chars) are required.' });
      return;
    }
    const normalizedEmail = parsed.data.email.toLowerCase();
    let user = await db.findUserByEmail(normalizedEmail);
    if (!user) {
      const passwordHash = await hashPassword(parsed.data.password);
      const today = todayKey();
      const rawPrefix = normalizedEmail.split('@')[0]?.replace(/[._-]+/g, ' ').trim() || 'Student';
      const derivedName = rawPrefix
        .split(/\s+/)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ')
        .slice(0, 60);

      user = await db.createUser({
        id: `usr_${crypto.randomUUID()}`,
        name: derivedName.length >= 2 ? derivedName : 'LEARNORA Student',
        email: normalizedEmail,
        passwordHash,
        role: 'student',
        avatarUrl: '/src/assets/images/academy_avatar_default_1796142625346.jpg',
        bio: 'Computer Science & Software Engineering Learner',
        targetTrack: 'C Programming & DSA',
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
      });
    } else if (!(await verifyPassword(parsed.data.password, user.passwordHash))) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    const updated = (await recordUserActivity(user.id)) ?? user;
    const token = signAuthToken(updated);
    res.json({ token, user: sanitizeUser(updated) });
  });

  router.get('/auth/me', requireAuth, async (req: AuthenticatedRequest, res) => {
    const auth = req.auth!;
    if (auth.userId === 'env-admin') {
      res.json({
        user: {
          id: 'env-admin',
          name: 'Platform Administrator',
          email: auth.email,
          role: 'admin',
          avatarUrl: '/src/assets/images/academy_avatar_default_1796142625346.jpg',
          enrolledCourses: [],
          completedTopics: [],
          completedMarathons: [],
          marathonResume: {},
          solvedProblems: [],
          attemptedProblems: [],
          streakDays: 1,
          lastActiveDate: todayKey(),
          weeklyActivity: {},
          badges: [],
          createdAt: new Date().toISOString(),
        } satisfies UserProfile,
        submissions: [],
        quizAttempts: [],
      });
      return;
    }

    const user = await db.findUserById(auth.userId);
    if (!user) {
      res.status(404).json({ error: 'User profile not found.' });
      return;
    }
    const [submissions, quizAttempts] = await Promise.all([
      db.listSubmissionsByUser(user.id),
      db.listQuizAttemptsByUser(user.id),
    ]);
    res.json({ user: sanitizeUser(user), submissions, quizAttempts });
  });

  router.put('/auth/profile', requireAuth, async (req: AuthenticatedRequest, res) => {
    if (req.auth!.userId === 'env-admin') {
      res.status(400).json({ error: 'Environment admin profile is managed on the server.' });
      return;
    }
    const schema = z.object({
      name: z.string().trim().min(2).max(80),
      bio: z.string().trim().max(300).optional(),
      targetTrack: z.string().trim().max(80).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid profile fields.' });
      return;
    }
    const updated = await db.updateUser(req.auth!.userId, {
      name: parsed.data.name,
      bio: parsed.data.bio ?? '',
      targetTrack: parsed.data.targetTrack ?? '',
    });
    if (!updated) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    res.json({ user: sanitizeUser(updated) });
  });

  router.put('/auth/password', requireAuth, async (req: AuthenticatedRequest, res) => {
    if (req.auth!.userId === 'env-admin') {
      res.status(400).json({ error: 'Update ADMIN_PASSCODE in server environment secrets.' });
      return;
    }
    const schema = z.object({
      currentPassword: z.string().min(1),
      newPassword: z.string().min(6).max(128),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'New password must be at least 6 characters.' });
      return;
    }
    const user = await db.findUserById(req.auth!.userId);
    if (!user || !(await verifyPassword(parsed.data.currentPassword, user.passwordHash))) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }
    const newHash = await hashPassword(parsed.data.newPassword);
    await db.updateUser(user.id, { passwordHash: newHash });
    res.json({ ok: true, message: 'Password updated successfully.' });
  });

  // ---------------- ADMIN CLAIM & AUTH ----------------
  router.get('/admin/status', async (_req, res) => {
    const hasEnvPasscode = Boolean(process.env.ADMIN_PASSCODE?.trim());
    const cred = await db.getAdminCredential();
    res.json({
      hasEnvPasscode,
      claimed: Boolean(cred),
    });
  });

  router.post('/admin/claim', async (req, res) => {
    if (process.env.ADMIN_PASSCODE?.trim()) {
      res.status(403).json({ error: 'Admin passcode is already configured in server environment secrets.' });
      return;
    }
    const existing = await db.getAdminCredential();
    if (existing) {
      res.status(403).json({ error: 'Admin access has already been claimed on this server.' });
      return;
    }
    const schema = z.object({
      name: z.string().trim().min(2).max(80).default('Platform Administrator'),
      email: z.string().trim().email(),
      passcode: z.string().min(6).max(128),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Provide a valid email and passcode (min 6 characters).' });
      return;
    }

    const passcodeHash = await hashPassword(parsed.data.passcode);
    const email = parsed.data.email.toLowerCase();
    await db.setAdminCredential({
      passcodeHash,
      claimedByEmail: email,
      claimedAt: new Date().toISOString(),
    });

    let user = await db.findUserByEmail(email);
    if (user) {
      user = (await db.updateUser(user.id, { role: 'admin' }))!;
    } else {
      const today = todayKey();
      user = await db.createUser({
        id: `usr_${crypto.randomUUID()}`,
        name: parsed.data.name,
        email,
        passwordHash: passcodeHash,
        role: 'admin',
        avatarUrl: '/src/assets/images/academy_avatar_default_1796142625346.jpg',
        bio: 'LEARNORA Platform Administrator',
        targetTrack: 'Curriculum & Sandbox Ops',
        enrolledCourses: [],
        completedTopics: [],
        completedMarathons: [],
        marathonResume: {},
        solvedProblems: [],
        attemptedProblems: [],
        streakDays: 1,
        lastActiveDate: today,
        weeklyActivity: { [today]: 1 },
        badges: ['Administrator'],
        createdAt: new Date().toISOString(),
      });
    }
    const token = signAuthToken(user);
    res.status(201).json({ token, user: sanitizeUser(user) });
  });

  router.post('/admin/login', async (req, res) => {
    const schema = z.object({
      passcode: z.string().min(1),
      email: z.string().trim().email().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Passcode is required.' });
      return;
    }

    const envPass = process.env.ADMIN_PASSCODE?.trim();
    if (envPass) {
      if (!timingSafeEqualStrings(parsed.data.passcode, envPass)) {
        res.status(401).json({ error: 'Invalid administrator passcode.' });
        return;
      }
      const token = signAuthToken({
        id: 'env-admin',
        email: parsed.data.email || 'admin@learnora.local',
        role: 'admin',
      });
      res.json({
        token,
        user: {
          id: 'env-admin',
          name: 'Platform Administrator',
          email: parsed.data.email || 'admin@learnora.local',
          role: 'admin',
          avatarUrl: '/src/assets/images/academy_avatar_default_1796142625346.jpg',
          enrolledCourses: [],
          completedTopics: [],
          completedMarathons: [],
          marathonResume: {},
          solvedProblems: [],
          attemptedProblems: [],
          streakDays: 1,
          lastActiveDate: todayKey(),
          weeklyActivity: {},
          badges: [],
          createdAt: new Date().toISOString(),
        } satisfies UserProfile,
      });
      return;
    }

    const cred = await db.getAdminCredential();
    if (!cred || !(await verifyPassword(parsed.data.passcode, cred.passcodeHash))) {
      res.status(401).json({ error: 'Invalid administrator passcode.' });
      return;
    }
    const adminUser = cred.claimedByEmail ? await db.findUserByEmail(cred.claimedByEmail) : null;
    if (!adminUser || adminUser.role !== 'admin') {
      const token = signAuthToken({
        id: 'env-admin',
        email: cred.claimedByEmail || 'admin@learnora.local',
        role: 'admin',
      });
      res.json({
        token,
        user: {
          id: 'env-admin',
          name: 'Platform Administrator',
          email: cred.claimedByEmail || 'admin@learnora.local',
          role: 'admin',
          enrolledCourses: [],
          completedTopics: [],
          completedMarathons: [],
          marathonResume: {},
          solvedProblems: [],
          attemptedProblems: [],
          streakDays: 1,
          lastActiveDate: todayKey(),
          weeklyActivity: {},
          badges: [],
          createdAt: new Date().toISOString(),
        } satisfies UserProfile,
      });
      return;
    }
    const token = signAuthToken(adminUser);
    res.json({ token, user: sanitizeUser(adminUser) });
  });

  // ---------------- COURSES & TOPICS ----------------
  router.get('/courses', async (_req, res) => {
    const courses = await db.listCourses();
    res.json({ courses });
  });

  router.post('/courses/:id/enroll', requireAuth, async (req: AuthenticatedRequest, res) => {
    if (req.auth!.userId === 'env-admin') {
      res.status(400).json({ error: 'Sign in with a student account to enroll.' });
      return;
    }
    const courses = await db.listCourses();
    const course = courses.find((c) => c.id === req.params.id);
    if (!course) {
      res.status(404).json({ error: 'Course not found.' });
      return;
    }
    const user = await db.findUserById(req.auth!.userId);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const enrolled = Array.from(new Set([...(user.enrolledCourses || []), course.id]));
    const updated = await db.updateUser(user.id, { enrolledCourses: enrolled });
    const withAct = await recordUserActivity(user.id);
    const finalUser = withAct ?? updated!;
    const badges = awardBadges(sanitizeUser(finalUser), 0, 0);
    const finalWithBadges = (await db.updateUser(user.id, { badges })) ?? finalUser;
    res.json({ user: sanitizeUser(finalWithBadges) });
  });

  router.post('/courses/:id/topics/:topicId/complete', requireAuth, async (req: AuthenticatedRequest, res) => {
    if (req.auth!.userId === 'env-admin') {
      res.status(400).json({ error: 'Sign in with a student account to track topic completion.' });
      return;
    }
    const user = await db.findUserById(req.auth!.userId);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const completed = Array.from(new Set([...(user.completedTopics || []), req.params.topicId]));
    const enrolled = Array.from(new Set([...(user.enrolledCourses || []), req.params.id]));
    await db.updateUser(user.id, { completedTopics: completed, enrolledCourses: enrolled });
    const withAct = (await recordUserActivity(user.id))!;
    const badges = awardBadges(sanitizeUser(withAct), 0, 0);
    const finalUser = (await db.updateUser(user.id, { badges }))!;
    res.json({ user: sanitizeUser(finalUser) });
  });

  // ---------------- MARATHONS & IMPORTANT TOPICS ----------------
  router.get('/marathons', async (_req, res) => {
    const marathons = await db.listMarathons();
    res.json({ marathons });
  });

  router.post('/marathons/:id/progress', requireAuth, async (req: AuthenticatedRequest, res) => {
    if (req.auth!.userId === 'env-admin') {
      res.status(400).json({ error: 'Sign in as a student to save marathon progress.' });
      return;
    }
    const schema = z.object({
      chapterIndex: z.number().int().min(0),
      seconds: z.number().min(0),
      notes: z.string().max(4000).optional(),
      completed: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid marathon progress payload.' });
      return;
    }
    const user = await db.findUserById(req.auth!.userId);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const resume = { ...(user.marathonResume || {}) };
    resume[req.params.id] = {
      chapterIndex: parsed.data.chapterIndex,
      seconds: parsed.data.seconds,
      notes: parsed.data.notes ?? resume[req.params.id]?.notes ?? '',
    };
    const completedMarathons = parsed.data.completed
      ? Array.from(new Set([...(user.completedMarathons || []), req.params.id]))
      : user.completedMarathons || [];

    await db.updateUser(user.id, { marathonResume: resume, completedMarathons });
    const updated = (await recordUserActivity(user.id))!;
    res.json({ user: sanitizeUser(updated) });
  });

  router.get('/important-topics', async (_req, res) => {
    const importantTopics = await db.listImportantTopics();
    res.json({ importantTopics });
  });

  // ---------------- CODING PROBLEMS & EXECUTION ----------------
  router.get('/problems', async (_req, res) => {
    const problems = await db.listProblems(false);
    // Strip hidden test cases strictly from public/student response
    const safeProblems = problems.map((p) => ({
      ...p,
      testCases: p.testCases.filter((tc) => !tc.isHidden),
      hiddenTestCount: p.testCases.filter((tc) => tc.isHidden).length,
    }));
    res.json({ problems: safeProblems });
  });

  router.post('/execute', async (req, res) => {
    const schema = z.object({
      language: languageSchema,
      code: z.string().min(1).max(60000),
      stdin: z.string().max(20000).optional(),
      problemId: z.string().optional(),
      testCaseId: z.string().optional(),
      runSampleTests: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid execution request.' });
      return;
    }

    const { language, code, stdin, problemId, testCaseId, runSampleTests } = parsed.data;

    if (problemId && (runSampleTests || testCaseId)) {
      const problem = await db.findProblemById(problemId);
      if (!problem || !problem.published) {
        res.status(404).json({ error: 'Coding problem not found.' });
        return;
      }
      const visibleTests = problem.testCases.filter((tc) => !tc.isHidden);
      const selected = testCaseId ? visibleTests.filter((tc) => tc.id === testCaseId) : visibleTests;
      if (selected.length === 0) {
        res.status(400).json({ error: 'No matching visible test case found.' });
        return;
      }
      const result = await evaluateProblemTestCases(language, code, selected, false);
      res.json(result);
      return;
    }

    const result = await executeCustomCode(language, code, stdin ?? '');
    res.json(result);
  });

  router.post('/problems/:id/submit', requireAuth, async (req: AuthenticatedRequest, res) => {
    const schema = z.object({
      language: languageSchema,
      code: z.string().min(1).max(60000),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid language and source code are required.' });
      return;
    }

    const problem = await db.findProblemById(req.params.id);
    if (!problem || !problem.published) {
      res.status(404).json({ error: 'Coding problem not found.' });
      return;
    }

    const evaluation = await evaluateProblemTestCases(
      parsed.data.language,
      parsed.data.code,
      problem.testCases,
      false // Never reveal hidden test case inputs/expected outputs
    );

    const passedCount = evaluation.summary?.passed ?? 0;
    const totalCount = evaluation.summary?.total ?? problem.testCases.length;

    const submission = await db.createSubmission({
      id: `sub_${crypto.randomUUID()}`,
      userId: req.auth!.userId,
      problemId: problem.id,
      problemTitle: problem.title,
      language: parsed.data.language,
      code: parsed.data.code,
      verdict: evaluation.status,
      passedCount,
      totalCount,
      executionTimeMs: evaluation.executionTimeMs,
      memoryKb: evaluation.memoryKb,
      createdAt: new Date().toISOString(),
    });

    let updatedUserProfile: UserProfile | undefined;
    if (req.auth!.userId !== 'env-admin') {
      const user = await db.findUserById(req.auth!.userId);
      if (user) {
        const attempted = Array.from(new Set([...(user.attemptedProblems || []), problem.id]));
        const solved =
          evaluation.status === 'Accepted'
            ? Array.from(new Set([...(user.solvedProblems || []), problem.id]))
            : user.solvedProblems || [];
        await db.updateUser(user.id, { attemptedProblems: attempted, solvedProblems: solved });
        const withAct = (await recordUserActivity(user.id))!;
        const subs = await db.listSubmissionsByUser(user.id);
        const badges = awardBadges(sanitizeUser(withAct), subs.length, 0);
        const finalUser = (await db.updateUser(user.id, { badges }))!;
        updatedUserProfile = sanitizeUser(finalUser);
      }
    }

    res.json({ evaluation, submission, user: updatedUserProfile });
  });

  router.get('/submissions', requireAuth, async (req: AuthenticatedRequest, res) => {
    const submissions = await db.listSubmissionsByUser(req.auth!.userId);
    res.json({ submissions });
  });

  // ---------------- QUIZZES ----------------
  router.get('/quizzes', async (_req, res) => {
    const quizzes = await db.listQuizzes();
    res.json({ quizzes });
  });

  router.post('/quizzes/:id/attempt', requireAuth, async (req: AuthenticatedRequest, res) => {
    const schema = z.object({
      answers: z.record(z.string(), z.number().int().min(0)),
      timeTakenSec: z.number().int().min(0).max(7200),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid quiz submission.' });
      return;
    }

    const quizzes = await db.listQuizzes();
    const quiz = quizzes.find((q) => q.id === req.params.id);
    if (!quiz) {
      res.status(404).json({ error: 'Quiz not found.' });
      return;
    }

    let score = 0;
    const weakTopicsSet = new Set<string>();
    const breakdown = quiz.questions.map((q) => {
      const chosenIndex = parsed.data.answers[q.id];
      const isCorrect = chosenIndex === q.correctIndex;
      if (isCorrect) score++;
      else weakTopicsSet.add(q.topic);
      return {
        questionId: q.id,
        topic: q.topic,
        chosenIndex: chosenIndex ?? -1,
        correctIndex: q.correctIndex,
        isCorrect,
        explanation: q.explanation,
      };
    });

    const totalQuestions = quiz.questions.length;
    const percentage = totalQuestions > 0 ? Math.round((score / totalQuestions) * 100) : 0;
    const weakTopics = Array.from(weakTopicsSet);

    const attempt = await db.createQuizAttempt({
      id: `qa_${crypto.randomUUID()}`,
      userId: req.auth!.userId,
      quizId: quiz.id,
      quizTitle: quiz.title,
      subjectSlug: quiz.subjectSlug,
      score,
      totalQuestions,
      percentage,
      timeTakenSec: parsed.data.timeTakenSec,
      weakTopics,
      createdAt: new Date().toISOString(),
    });

    let updatedUserProfile: UserProfile | undefined;
    if (req.auth!.userId !== 'env-admin') {
      const withAct = await recordUserActivity(req.auth!.userId);
      if (withAct) {
        const badges = awardBadges(sanitizeUser(withAct), 0, percentage);
        const finalUser = (await db.updateUser(withAct.id, { badges }))!;
        updatedUserProfile = sanitizeUser(finalUser);
      }
    }

    res.json({ attempt, breakdown, user: updatedUserProfile });
  });

  router.get('/quiz-attempts', requireAuth, async (req: AuthenticatedRequest, res) => {
    const attempts = await db.listQuizAttemptsByUser(req.auth!.userId);
    res.json({ attempts });
  });

  // ---------------- FEEDBACK & SURVEYS ----------------
  router.post('/feedback', optionalAuth, async (req: AuthenticatedRequest, res) => {
    const schema = z.object({
      userName: z.string().trim().min(2).max(80),
      userEmail: z.string().trim().email().optional().or(z.literal('')),
      type: z.enum(['Feedback', 'Suggestion', 'Issue Report', 'Feature Request']),
      rating: z.number().int().min(1).max(5),
      subject: z.string().trim().max(80).optional(),
      message: z.string().trim().min(5).max(2000),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Please complete all feedback fields.' });
      return;
    }

    const entry = await db.createFeedback({
      id: `fb_${crypto.randomUUID()}`,
      userId: req.auth?.userId,
      userName: parsed.data.userName,
      userEmail: parsed.data.userEmail || undefined,
      type: parsed.data.type,
      rating: parsed.data.rating,
      subject: parsed.data.subject || undefined,
      message: parsed.data.message,
      status: 'Open',
      createdAt: new Date().toISOString(),
    });
    res.status(201).json({ feedback: entry });
  });

  router.get('/feedback/mine', requireAuth, async (req: AuthenticatedRequest, res) => {
    const all = await db.listFeedback();
    res.json({ feedback: all.filter((f) => f.userId === req.auth!.userId) });
  });

  // ---------------- ADMIN MANAGEMENT ----------------
  router.get('/admin/overview', requireAdmin, async (_req, res) => {
    const [users, courses, marathons, importantTopics, problems, submissions, quizzes, quizAttempts, feedback] =
      await Promise.all([
        db.listUsers(),
        db.listCourses(),
        db.listMarathons(),
        db.listImportantTopics(),
        db.listProblems(true),
        db.listAllSubmissions(),
        db.listQuizzes(),
        db.listAllQuizAttempts(),
        db.listFeedback(),
      ]);
    res.json({
      users,
      courses,
      marathons,
      importantTopics,
      problems,
      submissions,
      quizzes,
      quizAttempts,
      feedback,
    });
  });

  router.put('/admin/users/:id/role', requireAdmin, async (req, res) => {
    const schema = z.object({ role: z.enum(['student', 'admin']) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Role must be student or admin.' });
      return;
    }
    const updated = await db.updateUser(req.params.id, { role: parsed.data.role });
    if (!updated) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    res.json({ user: sanitizeUser(updated) });
  });

  router.post('/admin/problems', requireAdmin, async (req, res) => {
    const testCaseSchema = z.object({
      id: z.string().min(1),
      input: z.string(),
      expectedOutput: z.string(),
      isHidden: z.boolean(),
      explanation: z.string().optional(),
    });
    const schema = z.object({
      id: z.string().optional(),
      title: z.string().trim().min(3).max(120),
      category: z.string().trim().min(2).max(60),
      topicTag: z.string().trim().min(2).max(60),
      difficulty: z.enum(['Beginner', 'Intermediate', 'Advanced']),
      statement: z.string().trim().min(10),
      inputFormat: z.string().trim().min(2),
      outputFormat: z.string().trim().min(2),
      constraints: z.array(z.string()),
      hints: z.array(z.string()),
      solutionExplanation: z.string().trim().min(5),
      starterCode: z.record(languageSchema, z.string()),
      testCases: z.array(testCaseSchema).min(1),
      published: z.boolean(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid problem payload.' });
      return;
    }

    const id = parsed.data.id || `prob_${crypto.randomUUID().slice(0, 8)}`;
    const slug = parsed.data.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

    const starterComplete: Record<SupportedLanguage, string> = {
      c: parsed.data.starterCode.c || '#include <stdio.h>\nint main() {\n    return 0;\n}',
      cpp: parsed.data.starterCode.cpp || '#include <iostream>\nusing namespace std;\nint main() {\n    return 0;\n}',
      python: parsed.data.starterCode.python || 'print("Hello")',
      javascript: parsed.data.starterCode.javascript || 'console.log("Hello");',
      java: parsed.data.starterCode.java || 'public class Main { public static void main(String[] args) {} }',
    };

    const saved = await db.saveProblem({
      id,
      slug,
      title: parsed.data.title,
      category: parsed.data.category,
      topicTag: parsed.data.topicTag,
      difficulty: parsed.data.difficulty,
      statement: parsed.data.statement,
      inputFormat: parsed.data.inputFormat,
      outputFormat: parsed.data.outputFormat,
      constraints: parsed.data.constraints,
      hints: parsed.data.hints,
      solutionExplanation: parsed.data.solutionExplanation,
      starterCode: starterComplete,
      testCases: parsed.data.testCases,
      published: parsed.data.published,
      createdAt: new Date().toISOString(),
    } satisfies CodingProblem);

    res.json({ problem: saved });
  });

  router.put('/admin/marathons/:id/video', requireAdmin, async (req, res) => {
    const schema = z.object({
      chapterId: z.string().optional(),
      videoUrl: z.string().trim().refine(isSafeHttpsUrl, 'Must be a valid http(s) URL.'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid video URL.' });
      return;
    }
    const marathons = await db.listMarathons();
    const target = marathons.find((m) => m.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Marathon playlist not found.' });
      return;
    }
    if (parsed.data.chapterId) {
      target.chapters = target.chapters.map((ch) =>
        ch.id === parsed.data.chapterId ? { ...ch, videoUrl: parsed.data.videoUrl } : ch
      );
    } else {
      target.videoUrl = parsed.data.videoUrl;
    }
    const saved = await db.saveMarathon(target);
    res.json({ marathon: saved });
  });

  router.put('/admin/courses/:courseId/topics/:topicId/video', requireAdmin, async (req, res) => {
    const schema = z.object({
      videoUrl: z.string().trim().refine(isSafeHttpsUrl, 'Must be a valid http(s) URL.'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid video URL.' });
      return;
    }
    const courses = await db.listCourses();
    const course = courses.find((c) => c.id === req.params.courseId);
    if (!course) {
      res.status(404).json({ error: 'Course not found.' });
      return;
    }
    let found = false;
    course.units = course.units.map((u) => ({
      ...u,
      topics: u.topics.map((t) => {
        if (t.id === req.params.topicId) {
          found = true;
          return { ...t, videoUrl: parsed.data.videoUrl };
        }
        return t;
      }),
    }));
    if (!found) {
      res.status(404).json({ error: 'Topic not found.' });
      return;
    }
    const saved = await db.saveCourse(course);
    res.json({ course: saved });
  });

  router.post('/admin/important-topics', requireAdmin, async (req, res) => {
    const schema = z.object({
      id: z.string().optional(),
      subjectSlug: z.string().trim().min(1),
      subjectName: z.string().trim().min(1),
      tier: z.enum(['Must Learn', 'Important', 'Additional Practice']),
      title: z.string().trim().min(3),
      explanation: z.string().trim().min(10),
      revisionNotes: z.array(z.string()),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid important topic data.' });
      return;
    }
    const entry: ImportantTopicEntry = {
      id: parsed.data.id || `imp_${crypto.randomUUID().slice(0, 8)}`,
      subjectSlug: parsed.data.subjectSlug,
      subjectName: parsed.data.subjectName,
      tier: parsed.data.tier,
      title: parsed.data.title,
      definitions: [{ term: parsed.data.title, definition: parsed.data.explanation.slice(0, 140) }],
      explanation: parsed.data.explanation,
      algorithm: ['Review definitions', 'Trace example program', 'Solve practice MCQs'],
      diagramType: 'arrays',
      exampleProgram: {
        language: 'c',
        code: '#include <stdio.h>\nint main() { printf("Practice ready\\n"); return 0; }',
        output: 'Practice ready',
      },
      revisionNotes: parsed.data.revisionNotes,
      verifiedPracticeNote: 'Added by platform administrator.',
      mcqs: [],
    };
    const saved = await db.saveImportantTopic(entry);
    res.json({ importantTopic: saved });
  });

  router.post('/admin/quizzes', requireAdmin, async (req, res) => {
    const schema = z.object({
      id: z.string().optional(),
      subjectSlug: z.string().trim().min(1),
      subjectName: z.string().trim().min(1),
      title: z.string().trim().min(3),
      quizMode: z.enum(['Topic-Wise', 'Unit-Wise', 'Full Subject Exam']),
      durationMinutes: z.number().int().min(1).max(180),
      questions: z
        .array(
          z.object({
            id: z.string().min(1),
            topic: z.string().min(1),
            questionType: z.enum(['MCQ', 'Output Prediction', 'Debugging', 'Algorithm']),
            prompt: z.string().min(3),
            codeSnippet: z.string().optional(),
            options: z.array(z.string()).min(2),
            correctIndex: z.number().int().min(0),
            explanation: z.string().min(2),
          })
        )
        .min(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid quiz payload.' });
      return;
    }
    const quiz: Quiz = {
      id: parsed.data.id || `quiz_${crypto.randomUUID().slice(0, 8)}`,
      subjectSlug: parsed.data.subjectSlug,
      subjectName: parsed.data.subjectName,
      title: parsed.data.title,
      quizMode: parsed.data.quizMode,
      durationMinutes: parsed.data.durationMinutes,
      questions: parsed.data.questions,
    };
    const saved = await db.saveQuiz(quiz);
    res.json({ quiz: saved });
  });

  router.put('/admin/feedback/:id', requireAdmin, async (req, res) => {
    const schema = z.object({
      status: z.enum(['Open', 'Reviewed', 'Resolved']),
      adminNote: z.string().max(1000).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid feedback update.' });
      return;
    }
    const updated = await db.updateFeedback(req.params.id, parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'Feedback entry not found.' });
      return;
    }
    res.json({ feedback: updated });
  });

  return router;
}
