import mongoose, { Schema } from 'mongoose';

const UserSchema = new Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['student', 'admin'], default: 'student' },
  avatarUrl: String,
  bio: String,
  targetTrack: String,
  enrolledCourses: { type: [String], default: [] },
  completedTopics: { type: [String], default: [] },
  completedMarathons: { type: [String], default: [] },
  marathonResume: { type: Schema.Types.Mixed, default: {} },
  solvedProblems: { type: [String], default: [] },
  attemptedProblems: { type: [String], default: [] },
  streakDays: { type: Number, default: 0 },
  lastActiveDate: { type: String, default: '' },
  weeklyActivity: { type: Schema.Types.Mixed, default: {} },
  badges: { type: [String], default: [] },
  createdAt: { type: String, required: true },
});

const CourseSchema = new Schema({
  id: { type: String, required: true, unique: true },
  slug: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  shortName: { type: String, required: true },
  category: { type: String, required: true },
  description: { type: String, required: true },
  objectives: { type: [String], default: [] },
  estimatedHours: { type: Number, default: 10 },
  imageUrl: String,
  units: { type: [Schema.Types.Mixed], default: [] },
});

const MarathonSchema = new Schema({
  id: { type: String, required: true, unique: true },
  subjectSlug: { type: String, required: true },
  subjectName: { type: String, required: true },
  title: { type: String, required: true },
  marathonType: { type: String, required: true },
  totalDurationSec: { type: Number, default: 0 },
  description: { type: String, required: true },
  videoUrl: String,
  chapters: { type: [Schema.Types.Mixed], default: [] },
});

const ImportantTopicSchema = new Schema({
  id: { type: String, required: true, unique: true },
  subjectSlug: { type: String, required: true },
  subjectName: { type: String, required: true },
  tier: { type: String, required: true },
  title: { type: String, required: true },
  definitions: { type: [Schema.Types.Mixed], default: [] },
  explanation: { type: String, required: true },
  algorithm: { type: [String], default: [] },
  diagramType: { type: String, required: true },
  exampleProgram: { type: Schema.Types.Mixed, required: true },
  revisionNotes: { type: [String], default: [] },
  verifiedPracticeNote: { type: String, default: '' },
  videoUrl: String,
  mcqs: { type: [Schema.Types.Mixed], default: [] },
  relatedProblemId: String,
});

const ProblemSchema = new Schema({
  id: { type: String, required: true, unique: true },
  slug: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  category: { type: String, required: true },
  topicTag: { type: String, required: true },
  difficulty: { type: String, required: true },
  statement: { type: String, required: true },
  inputFormat: { type: String, required: true },
  outputFormat: { type: String, required: true },
  constraints: { type: [String], default: [] },
  hints: { type: [String], default: [] },
  solutionExplanation: { type: String, required: true },
  starterCode: { type: Schema.Types.Mixed, required: true },
  testCases: { type: [Schema.Types.Mixed], default: [] },
  published: { type: Boolean, default: true },
  createdAt: { type: String, required: true },
});

const SubmissionSchema = new Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true, index: true },
  problemId: { type: String, required: true, index: true },
  problemTitle: { type: String, required: true },
  language: { type: String, required: true },
  code: { type: String, required: true },
  verdict: { type: String, required: true },
  passedCount: { type: Number, required: true },
  totalCount: { type: Number, required: true },
  executionTimeMs: { type: Number, required: true },
  memoryKb: Number,
  createdAt: { type: String, required: true },
});

const QuizSchema = new Schema({
  id: { type: String, required: true, unique: true },
  subjectSlug: { type: String, required: true },
  subjectName: { type: String, required: true },
  title: { type: String, required: true },
  quizMode: { type: String, required: true },
  durationMinutes: { type: Number, default: 15 },
  questions: { type: [Schema.Types.Mixed], default: [] },
});

const QuizAttemptSchema = new Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true, index: true },
  quizId: { type: String, required: true },
  quizTitle: { type: String, required: true },
  subjectSlug: { type: String, required: true },
  score: { type: Number, required: true },
  totalQuestions: { type: Number, required: true },
  percentage: { type: Number, required: true },
  timeTakenSec: { type: Number, required: true },
  weakTopics: { type: [String], default: [] },
  createdAt: { type: String, required: true },
});

const FeedbackSchema = new Schema({
  id: { type: String, required: true, unique: true },
  userId: String,
  userName: { type: String, required: true },
  userEmail: String,
  type: { type: String, required: true },
  rating: { type: Number, required: true },
  subject: String,
  message: { type: String, required: true },
  status: { type: String, default: 'Open' },
  adminNote: String,
  createdAt: { type: String, required: true },
});

const AdminCredentialSchema = new Schema({
  id: { type: String, required: true, unique: true },
  passcodeHash: { type: String, required: true },
  claimedByEmail: String,
  claimedAt: String,
});

export const UserModel = mongoose.models.User || mongoose.model('User', UserSchema);
export const CourseModel = mongoose.models.Course || mongoose.model('Course', CourseSchema);
export const MarathonModel = mongoose.models.Marathon || mongoose.model('Marathon', MarathonSchema);
export const ImportantTopicModel = mongoose.models.ImportantTopic || mongoose.model('ImportantTopic', ImportantTopicSchema);
export const ProblemModel = mongoose.models.Problem || mongoose.model('Problem', ProblemSchema);
export const SubmissionModel = mongoose.models.Submission || mongoose.model('Submission', SubmissionSchema);
export const QuizModel = mongoose.models.Quiz || mongoose.model('Quiz', QuizSchema);
export const QuizAttemptModel = mongoose.models.QuizAttempt || mongoose.model('QuizAttempt', QuizAttemptSchema);
export const FeedbackModel = mongoose.models.Feedback || mongoose.model('Feedback', FeedbackSchema);
export const AdminCredentialModel = mongoose.models.AdminCredential || mongoose.model('AdminCredential', AdminCredentialSchema);
