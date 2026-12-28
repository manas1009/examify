import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export type UserRole = "admin" | "teacher" | "student";
export type QuestionType = "mcq" | "truefalse" | "fill_blank" | "essay";
export type Difficulty = "easy" | "medium" | "hard";
export type ExamStatus = "draft" | "published" | "closed";
export type AttemptStatus = "in_progress" | "submitted" | "graded";

/* ------------------------------------------------------------------ users */
export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: text("role").$type<UserRole>().notNull().default("student"),
    rollNumber: text("roll_number"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("users_email_unique").on(t.email)],
);

/* ------------------------------------------------------------- categories */
export const categories = pgTable(
  "categories",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    description: text("description"),
    color: text("color").notNull().default("#6366f1"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("categories_slug_unique").on(t.slug)],
);

/* -------------------------------------------------------------- questions */
export const questions = pgTable(
  "questions",
  {
    id: serial("id").primaryKey(),
    categoryId: integer("category_id").references(() => categories.id, { onDelete: "set null" }),
    createdById: integer("created_by_id").references(() => users.id, { onDelete: "set null" }),
    type: text("type").$type<QuestionType>().notNull().default("mcq"),
    difficulty: text("difficulty").$type<Difficulty>().notNull().default("easy"),
    questionText: text("question_text").notNull(),
    options: jsonb("options").$type<string[]>().notNull().default([]),
    correctAnswer: text("correct_answer").notNull().default(""),
    points: integer("points").notNull().default(1),
    explanation: text("explanation"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("questions_category_idx").on(t.categoryId), index("questions_type_idx").on(t.type)],
);

/* ------------------------------------------------------------------ exams */
export const exams = pgTable(
  "exams",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    description: text("description"),
    categoryId: integer("category_id").references(() => categories.id, { onDelete: "set null" }),
    createdById: integer("created_by_id").references(() => users.id, { onDelete: "set null" }),
    durationMinutes: integer("duration_minutes").notNull().default(30),
    passingScore: integer("passing_score").notNull().default(50),
    maxAttempts: integer("max_attempts").notNull().default(1),
    status: text("status").$type<ExamStatus>().notNull().default("draft"),
    scheduledStart: timestamp("scheduled_start", { withTimezone: true }),
    scheduledEnd: timestamp("scheduled_end", { withTimezone: true }),
    shuffleQuestions: boolean("shuffle_questions").notNull().default(false),
    showResultsImmediately: boolean("show_results_immediately").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("exams_status_idx").on(t.status), index("exams_category_idx").on(t.categoryId)],
);

export const examQuestions = pgTable(
  "exam_questions",
  {
    id: serial("id").primaryKey(),
    examId: integer("exam_id")
      .notNull()
      .references(() => exams.id, { onDelete: "cascade" }),
    questionId: integer("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
    points: integer("points").notNull().default(1),
  },
  (t) => [
    uniqueIndex("exam_questions_unique").on(t.examId, t.questionId),
    index("exam_questions_exam_idx").on(t.examId),
  ],
);

/* --------------------------------------------------------------- attempts */
export const attempts = pgTable(
  "attempts",
  {
    id: serial("id").primaryKey(),
    examId: integer("exam_id")
      .notNull()
      .references(() => exams.id, { onDelete: "cascade" }),
    studentId: integer("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    attemptNumber: integer("attempt_number").notNull().default(1),
    status: text("status").$type<AttemptStatus>().notNull().default("in_progress"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    autoSubmitted: boolean("auto_submitted").notNull().default(false),
    score: real("score").notNull().default(0),
    maxScore: real("max_score").notNull().default(0),
    percentage: real("percentage").notNull().default(0),
    passed: boolean("passed").notNull().default(false),
    gradedAt: timestamp("graded_at", { withTimezone: true }),
    certificateId: text("certificate_id"),
  },
  (t) => [
    uniqueIndex("attempts_unique_per_number").on(t.examId, t.studentId, t.attemptNumber),
    index("attempts_student_idx").on(t.studentId),
    index("attempts_exam_idx").on(t.examId),
  ],
);

/* ---------------------------------------------------------------- answers */
export const answers = pgTable(
  "answers",
  {
    id: serial("id").primaryKey(),
    attemptId: integer("attempt_id")
      .notNull()
      .references(() => attempts.id, { onDelete: "cascade" }),
    questionId: integer("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    response: text("response").notNull().default(""),
    isCorrect: boolean("is_correct").notNull().default(false),
    pointsAwarded: real("points_awarded").notNull().default(0),
    isGraded: boolean("is_graded").notNull().default(false),
    feedback: text("feedback"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("answers_unique_per_attempt").on(t.attemptId, t.questionId),
    index("answers_attempt_idx").on(t.attemptId),
  ],
);

/* ----------------------------------------------------------- certificates */
export const certificates = pgTable(
  "certificates",
  {
    id: serial("id").primaryKey(),
    certificateId: text("certificate_id").notNull(),
    attemptId: integer("attempt_id")
      .notNull()
      .references(() => attempts.id, { onDelete: "cascade" }),
    studentId: integer("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    examId: integer("exam_id")
      .notNull()
      .references(() => exams.id, { onDelete: "cascade" }),
    percentage: real("percentage").notNull().default(0),
    score: real("score").notNull().default(0),
    maxScore: real("max_score").notNull().default(0),
    issuedAt: timestamp("issued_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("certificates_cert_id_unique").on(t.certificateId),
    uniqueIndex("certificates_attempt_unique").on(t.attemptId),
  ],
);

export type User = typeof users.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Question = typeof questions.$inferSelect;
export type Exam = typeof exams.$inferSelect;
export type Attempt = typeof attempts.$inferSelect;
export type Answer = typeof answers.$inferSelect;
export type Certificate = typeof certificates.$inferSelect;
