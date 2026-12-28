import { count, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  answers,
  attempts,
  categories,
  certificates,
  examQuestions,
  exams,
  questions,
  users,
  type Difficulty,
  type QuestionType,
} from "@/db/schema";
import { hashPassword } from "@/lib/auth";
import { generateCertificateId, gradeObjective, percentage } from "@/lib/grading";

let seedPromise: Promise<void> | null = null;

export function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = seedIfEmpty().catch((error) => {
      seedPromise = null;
      throw error;
    });
  }
  return seedPromise;
}

async function seedIfEmpty(): Promise<void> {
  const [{ value }] = await db.select({ value: count() }).from(users);
  if (Number(value) > 0) return;
  await seedDatabase();
}

type QDef = {
  c: string;
  t: QuestionType;
  d: Difficulty;
  q: string;
  o?: string[];
  a: string;
  p: number;
  e?: string;
};

const CATEGORY_DEFS = [
  {
    name: "Python Programming",
    slug: "python",
    color: "#7c6cff",
    description: "Core Python, data types, OOP, decorators and concurrency.",
  },
  {
    name: "Flask & REST APIs",
    slug: "flask",
    color: "#35d8e6",
    description: "Flask routing, blueprints, SQLAlchemy models and security.",
  },
  {
    name: "Databases & SQL",
    slug: "databases",
    color: "#34d399",
    description: "Relational modelling, normalisation, joins, indexing and transactions.",
  },
  {
    name: "Data Structures",
    slug: "dsa",
    color: "#fbbf24",
    description: "Complexity analysis, trees, hashing, stacks and queues.",
  },
  {
    name: "Frontend Engineering",
    slug: "frontend",
    color: "#fb7185",
    description: "HTML5 semantics, modern CSS, JavaScript and accessibility.",
  },
];

const QUESTION_DEFS: QDef[] = [
  // Python Programming
  {
    c: "python",
    t: "mcq",
    d: "easy",
    q: "Which keyword is used to define a function in Python?",
    o: ["func", "def", "function", "define"],
    a: "1",
    p: 1,
    e: "`def` starts a function definition block in Python.",
  },
  {
    c: "python",
    t: "mcq",
    d: "medium",
    q: "What is the output of `print(len({1, 1, 2, 3}))`?",
    o: ["2", "3", "4", "TypeError is raised"],
    a: "1",
    p: 2,
    e: "Sets remove duplicates, so the set is {1, 2, 3} with length 3.",
  },
  {
    c: "python",
    t: "mcq",
    d: "hard",
    q: "Which statement about Python decorators is TRUE?",
    o: [
      "A decorator should return the wrapped (or a replacement) callable",
      "Decorators can never accept arguments",
      "@staticmethod is mandatory for every decorator",
      "Decorators only work on class definitions",
    ],
    a: "0",
    p: 3,
    e: "A decorator receives the function and returns a callable; parameterised decorators add another nesting level.",
  },
  {
    c: "python",
    t: "mcq",
    d: "medium",
    q: "Which of the following is an immutable collection in Python?",
    o: ["list", "set", "tuple", "bytearray"],
    a: "2",
    p: 2,
    e: "Tuples are immutable sequences; list, set and bytearray can be mutated.",
  },
  {
    c: "python",
    t: "truefalse",
    d: "easy",
    q: "In Python, dictionaries preserve insertion order from version 3.7 onwards.",
    a: "true",
    p: 1,
    e: "Insertion ordering became a language guarantee in CPython 3.7.",
  },
  {
    c: "python",
    t: "fill_blank",
    d: "easy",
    q: "The built-in function used to read a line of text typed by the user is ____().",
    a: "input",
    p: 1,
    e: "`input()` reads a line from stdin as a string.",
  },
  {
    c: "python",
    t: "fill_blank",
    d: "medium",
    q: "Python context managers are most commonly created with the ____ statement.",
    a: "with",
    p: 2,
    e: "`with` guarantees __enter__/__exit__ lifecycle execution.",
  },
  {
    c: "python",
    t: "mcq",
    d: "medium",
    q: "Which standard library module provides thread-based concurrency?",
    o: ["threading", "multiprocessing", "secrets", "stat"],
    a: "0",
    p: 2,
    e: "`threading` exposes Thread, Lock and condition primitives.",
  },
  {
    c: "python",
    t: "essay",
    d: "hard",
    q: "Explain how Python's Global Interpreter Lock (GIL) affects multi-threaded CPU-bound workloads, and describe two practical strategies for achieving real parallelism in a production service.",
    a: "",
    p: 5,
    e: "Look for: GIL serialises bytecode execution, I/O-bound threads still benefit, multiprocessing/process pools bypass the GIL, native extensions release the GIL.",
  },

  // Flask & REST APIs
  {
    c: "flask",
    t: "mcq",
    d: "easy",
    q: "Which decorator registers a view function with a URL rule in Flask?",
    o: ["@app.route", "@app.url", "@flask.path", "@endpoint"],
    a: "0",
    p: 1,
    e: "`@app.route('/path', methods=[...])` binds a view to a URL rule.",
  },
  {
    c: "flask",
    t: "mcq",
    d: "medium",
    q: "In Flask-SQLAlchemy, which class attribute declares the backing table name?",
    o: ["__fields__", "__tablename__", "__mapper__", "__schema__"],
    a: "1",
    p: 2,
    e: "`__tablename__` overrides the auto-generated table name.",
  },
  {
    c: "flask",
    t: "mcq",
    d: "medium",
    q: "What does `jsonify()` do in a Flask view?",
    o: [
      "Parses an incoming JSON request body",
      "Serialises a dict/list into a Response with the JSON mimetype",
      "Validates a payload against a JSON schema",
      "Compresses JSON payloads with gzip",
    ],
    a: "1",
    p: 2,
    e: "`jsonify` sets Content-Type: application/json and dumps the object safely.",
  },
  {
    c: "flask",
    t: "mcq",
    d: "hard",
    q: "Which Werkzeug helper is the recommended way to store user passwords?",
    o: [
      "Base64 encoded plaintext",
      "generate_password_hash() using scrypt or pbkdf2",
      "MD5 hex digest",
      "Symmetric encryption with a fixed key",
    ],
    a: "1",
    p: 3,
    e: "Password hashing must be salted and deliberately slow; Werkzeug ships pbkdf2/scrypt helpers.",
  },
  {
    c: "flask",
    t: "truefalse",
    d: "easy",
    q: "Flask's `session` object is cryptographically signed using the application's SECRET_KEY.",
    a: "true",
    p: 1,
    e: "Session cookies are signed so clients cannot tamper with them.",
  },
  {
    c: "flask",
    t: "fill_blank",
    d: "medium",
    q: "The Flask extension that provides SQLAlchemy ORM integration is Flask-____.",
    a: "sqlalchemy",
    p: 2,
    e: "Flask-SQLAlchemy binds engine, session and model metadata to the app.",
  },
  {
    c: "flask",
    t: "essay",
    d: "hard",
    q: "Design the blueprint structure for an examination platform with role-based access control. List the packages, describe the decorators you would implement, and explain how teacher-only routes are enforced.",
    a: "",
    p: 5,
    e: "Look for: blueprints per domain, a login_required wrapper, role_required decorator reading flask.g.user, centralised error handlers, config split.",
  },

  // Databases & SQL
  {
    c: "databases",
    t: "mcq",
    d: "easy",
    q: "Which SQL clause filters individual rows before grouping?",
    o: ["HAVING", "WHERE", "ORDER BY", "LIMIT"],
    a: "1",
    p: 1,
    e: "WHERE runs before aggregation; HAVING filters aggregated groups.",
  },
  {
    c: "databases",
    t: "mcq",
    d: "medium",
    q: "Which normal form removes partial dependencies on a composite primary key?",
    o: ["1NF", "2NF", "3NF", "BCNF"],
    a: "1",
    p: 2,
    e: "2NF requires every non-key attribute to depend on the whole composite key.",
  },
  {
    c: "databases",
    t: "mcq",
    d: "medium",
    q: "What does a FOREIGN KEY constraint guarantee?",
    o: ["Uniqueness of the column", "Referential integrity between tables", "Faster read throughput", "Automatic index on every column"],
    a: "1",
    p: 2,
    e: "Foreign keys prevent orphan rows and enforce reference validity.",
  },
  {
    c: "databases",
    t: "mcq",
    d: "hard",
    q: "Which statement about database indexes is TRUE?",
    o: [
      "Indexes always make writes faster",
      "Every column should be indexed",
      "Indexes trade slower writes for faster reads",
      "B-tree indexes cannot serve range scans",
    ],
    a: "2",
    p: 3,
    e: "Indexes cost storage and write amplification but accelerate selective reads.",
  },
  {
    c: "databases",
    t: "truefalse",
    d: "medium",
    q: "An INNER JOIN returns every row of the left table even when there is no match.",
    a: "false",
    p: 1,
    e: "That behaviour belongs to a LEFT (outer) JOIN.",
  },
  {
    c: "databases",
    t: "fill_blank",
    d: "easy",
    q: "The SQL aggregate function that counts non-null values in a column is ____().",
    a: "count",
    p: 1,
    e: "COUNT(column) ignores NULLs; COUNT(*) counts rows.",
  },
  {
    c: "databases",
    t: "essay",
    d: "hard",
    q: "An exam platform stores attempts and answers. Explain how you would use indexes and transactions to keep score calculations consistent while many students submit concurrently.",
    a: "",
    p: 6,
    e: "Look for: composite unique indexes, ACID transactions, row locking/serialisable isolation, idempotent grading, aggregate materialisation.",
  },

  // Data Structures
  {
    c: "dsa",
    t: "mcq",
    d: "easy",
    q: "What is the average-case time complexity of a lookup in a well-designed hash table?",
    o: ["O(1)", "O(log n)", "O(n)", "O(n log n)"],
    a: "0",
    p: 1,
    e: "Hashing gives amortised constant time with a good load factor.",
  },
  {
    c: "dsa",
    t: "mcq",
    d: "medium",
    q: "Which data structure best models a browser's back button?",
    o: ["Queue", "Stack", "Heap", "Trie"],
    a: "1",
    p: 2,
    e: "Back/forward history is LIFO, so a stack is the natural fit.",
  },
  {
    c: "dsa",
    t: "mcq",
    d: "medium",
    q: "In-order traversal of a binary search tree produces nodes in...",
    o: ["Descending order", "Ascending sorted order", "Level order", "Insertion order"],
    a: "1",
    p: 2,
    e: "Left-root-right visits keys in ascending order for a BST.",
  },
  {
    c: "dsa",
    t: "mcq",
    d: "hard",
    q: "What is the worst-case time complexity of quicksort?",
    o: ["O(n log n)", "O(n)", "O(n^2)", "O(2^n)"],
    a: "2",
    p: 3,
    e: "Adversarial pivots produce maximally unbalanced partitions, O(n^2).",
  },
  {
    c: "dsa",
    t: "truefalse",
    d: "easy",
    q: "A queue follows First-In-First-Out ordering.",
    a: "true",
    p: 1,
    e: "Queues enqueue at the rear and dequeue from the front.",
  },
  {
    c: "dsa",
    t: "fill_blank",
    d: "medium",
    q: "The sorting algorithm that repeatedly selects the minimum element of the unsorted portion is called ____ sort.",
    a: "selection",
    p: 2,
    e: "Selection sort performs n-1 selections with O(n^2) comparisons.",
  },

  // Frontend Engineering
  {
    c: "frontend",
    t: "mcq",
    d: "easy",
    q: "Which HTML5 element semantically wraps the main site navigation?",
    o: ["<section>", "<nav>", "<aside>", "<header>"],
    a: "1",
    p: 1,
    e: "<nav> identifies blocks of navigation links for assistive tech.",
  },
  {
    c: "frontend",
    t: "mcq",
    d: "easy",
    q: "Which CSS declaration turns an element into a flex container?",
    o: ["display: flex", "flex: 1", "align-items: center", "grid-template-columns"],
    a: "0",
    p: 1,
    e: "`display: flex` establishes a flex formatting context.",
  },
  {
    c: "frontend",
    t: "mcq",
    d: "medium",
    q: "What does `Promise.all` do when one input promise rejects?",
    o: [
      "Resolves with the successful results only",
      "Rejects immediately with the first rejection reason",
      "Waits for all promises and then rejects",
      "Returns undefined",
    ],
    a: "1",
    p: 2,
    e: "Promise.all fails fast; use Promise.allSettled for full results.",
  },
  {
    c: "frontend",
    t: "mcq",
    d: "medium",
    q: "Which keyword creates a block-scoped binding that cannot be reassigned?",
    o: ["var", "let", "const", "static"],
    a: "2",
    p: 1,
    e: "`const` is block scoped and forbids rebinding (object contents may still mutate).",
  },
  {
    c: "frontend",
    t: "truefalse",
    d: "easy",
    q: "A `fetch()` response body must be consumed with a method such as `.json()` before its data can be used.",
    a: "true",
    p: 1,
    e: "Response bodies are streams that must be read once.",
  },
  {
    c: "frontend",
    t: "fill_blank",
    d: "medium",
    q: "The CSS function that clamps a fluid value between a minimum and maximum is ____().",
    a: "clamp",
    p: 2,
    e: "clamp(MIN, PREFERRED, MAX) enables fluid typography.",
  },
  {
    c: "frontend",
    t: "essay",
    d: "medium",
    q: "Describe how you would build an accessible countdown timer for an online exam, including ARIA announcements and how you would handle tab visibility changes.",
    a: "",
    p: 4,
    e: "Look for: aria-live polite/assertive regions, server-authoritative deadline, drift correction via timestamps, auto-submit on expiry.",
  },
];

const DAY = 86_400_000;
const now = () => new Date();

function wrongAnswerFor(index: number, options: string[], correct: string, type: QuestionType): string {
  if (type === "mcq") {
    const wrong = options.map((_, i) => String(i)).filter((i) => i !== correct);
    return wrong[index % wrong.length] ?? "0";
  }
  if (type === "truefalse") return correct.toLowerCase() === "true" ? "false" : "true";
  if (type === "fill_blank") return "runtime";
  return "";
}

const ESSAY_RESPONSE =
  "The Global Interpreter Lock allows only one thread to execute Python bytecode at a time, so CPU-bound threads do not run in parallel and can even slow each other down through context switching. I/O-bound work still benefits because the lock is released while waiting on the network or disk. To get real parallelism I would move CPU-heavy work into a multiprocessing or ProcessPoolExecutor worker set, or push it to native extensions such as NumPy that release the GIL during their hot loops.";

export async function seedDatabase(): Promise<void> {
  const insertedUsers = await db
    .insert(users)
    .values([
      {
        name: "Nadia Rahman",
        email: "admin@examify.io",
        passwordHash: hashPassword("Admin@123"),
        role: "admin",
        rollNumber: "ADM-001",
      },
      {
        name: "Sarah Whitfield",
        email: "teacher@examify.io",
        passwordHash: hashPassword("Teacher@123"),
        role: "teacher",
        rollNumber: "TCH-001",
      },
      {
        name: "David Okafor",
        email: "teacher2@examify.io",
        passwordHash: hashPassword("Teacher@123"),
        role: "teacher",
        rollNumber: "TCH-002",
      },
      {
        name: "Aarav Mehta",
        email: "student@examify.io",
        passwordHash: hashPassword("Student@123"),
        role: "student",
        rollNumber: "STU-2026-001",
      },
      {
        name: "Meera Iyer",
        email: "meera@examify.io",
        passwordHash: hashPassword("Student@123"),
        role: "student",
        rollNumber: "STU-2026-002",
      },
      {
        name: "Liam Carter",
        email: "liam@examify.io",
        passwordHash: hashPassword("Student@123"),
        role: "student",
        rollNumber: "STU-2026-003",
      },
      {
        name: "Zoya Khan",
        email: "zoya@examify.io",
        passwordHash: hashPassword("Student@123"),
        role: "student",
        rollNumber: "STU-2026-004",
      },
      {
        name: "Noah Bennett",
        email: "noah@examify.io",
        passwordHash: hashPassword("Student@123"),
        role: "student",
        rollNumber: "STU-2026-005",
      },
    ])
    .returning();

  const admin = insertedUsers[0];
  const teachers = insertedUsers.filter((u) => u.role === "teacher");
  const students = insertedUsers.filter((u) => u.role === "student");

  const insertedCategories = await db
    .insert(categories)
    .values(CATEGORY_DEFS.map((c) => ({ ...c })))
    .returning();
  const categoryBySlug = new Map(insertedCategories.map((c) => [c.slug, c]));

  const insertedQuestions = await db
    .insert(questions)
    .values(
      QUESTION_DEFS.map((q, index) => ({
        categoryId: categoryBySlug.get(q.c)!.id,
        createdById: teachers[index % teachers.length].id,
        type: q.t,
        difficulty: q.d,
        questionText: q.q,
        options: q.o ?? [],
        correctAnswer: q.a,
        points: q.p,
        explanation: q.e ?? null,
      })),
    )
    .returning();

  const questionByText = new Map(insertedQuestions.map((q) => [q.questionText, q]));
  const byIndex = (i: number) => insertedQuestions[i];

  type ExamSeed = {
    title: string;
    description: string;
    categorySlug: string;
    teacherId: number;
    durationMinutes: number;
    passingScore: number;
    maxAttempts: number;
    status: "draft" | "published" | "closed";
    startOffsetDays: number;
    endOffsetDays: number;
    shuffle: boolean;
    questionIndexes: number[];
  };

  const examSeeds: ExamSeed[] = [
    {
      title: "Python Full Stack Fundamentals",
      description:
        "Baseline assessment covering Python language features, Flask request handling and core data structures for the full stack track.",
      categorySlug: "python",
      teacherId: teachers[0].id,
      durationMinutes: 40,
      passingScore: 60,
      maxAttempts: 2,
      status: "published",
      startOffsetDays: -3,
      endOffsetDays: 21,
      shuffle: true,
      questionIndexes: [0, 1, 3, 4, 5, 7, 9, 11, 13, 14, 23, 8],
    },
    {
      title: "SQL & Database Design Mastery",
      description:
        "Schema modelling, normalisation, joins, indexing and concurrency control for transactional systems.",
      categorySlug: "databases",
      teacherId: teachers[1].id,
      durationMinutes: 30,
      passingScore: 50,
      maxAttempts: 1,
      status: "published",
      startOffsetDays: -1,
      endOffsetDays: 12,
      shuffle: false,
      questionIndexes: [16, 17, 18, 19, 20, 23, 21],
    },
    {
      title: "Frontend Engineering Sprint",
      description:
        "Semantic markup, modern CSS layout, JavaScript async behaviour and accessibility fundamentals.",
      categorySlug: "frontend",
      teacherId: teachers[0].id,
      durationMinutes: 25,
      passingScore: 65,
      maxAttempts: 2,
      status: "draft",
      startOffsetDays: 4,
      endOffsetDays: 18,
      shuffle: true,
      questionIndexes: [29, 30, 31, 32, 33, 34, 35],
    },
    {
      title: "Data Structures Bootcamp",
      description:
        "Complexity analysis and the linear/non-linear structures that back everyday engineering decisions.",
      categorySlug: "dsa",
      teacherId: teachers[1].id,
      durationMinutes: 35,
      passingScore: 55,
      maxAttempts: 3,
      status: "published",
      startOffsetDays: -14,
      endOffsetDays: -4,
      shuffle: false,
      questionIndexes: [23, 24, 25, 26, 27, 28],
    },
    {
      title: "Flask REST API Assessment",
      description:
        "Blueprint architecture, ORM models, JSON responses and secure credential handling in Flask services.",
      categorySlug: "flask",
      teacherId: teachers[0].id,
      durationMinutes: 30,
      passingScore: 60,
      maxAttempts: 1,
      status: "published",
      startOffsetDays: 2,
      endOffsetDays: 30,
      shuffle: true,
      questionIndexes: [9, 10, 11, 12, 13, 14, 15],
    },
  ];

  const insertedExams = await db
    .insert(exams)
    .values(
      examSeeds.map((e) => ({
        title: e.title,
        description: e.description,
        categoryId: categoryBySlug.get(e.categorySlug)!.id,
        createdById: e.teacherId,
        durationMinutes: e.durationMinutes,
        passingScore: e.passingScore,
        maxAttempts: e.maxAttempts,
        status: e.status,
        scheduledStart: new Date(now().getTime() + e.startOffsetDays * DAY),
        scheduledEnd: new Date(now().getTime() + e.endOffsetDays * DAY),
        shuffleQuestions: e.shuffle,
        showResultsImmediately: true,
      })),
    )
    .returning();

  for (const [index, exam] of insertedExams.entries()) {
    const seed = examSeeds[index];
    await db.insert(examQuestions).values(
      seed.questionIndexes.map((qi, position) => ({
        examId: exam.id,
        questionId: byIndex(qi).id,
        position,
        points: byIndex(qi).points,
      })),
    );
  }

  const examByTitle = new Map(insertedExams.map((e) => [e.title, e]));
  const studentByEmail = new Map(students.map((s) => [s.email, s]));

  type AttemptSeed = {
    examTitle: string;
    studentEmail: string;
    attemptNumber: number;
    startedDaysAgo: number;
    minutesSpent: number;
    correct: number[];
    essay: Array<{ index: number; points: number; feedback: string }>;
    finalise: boolean;
  };

  const attemptSeeds: AttemptSeed[] = [
    {
      examTitle: "Data Structures Bootcamp",
      studentEmail: "student@examify.io",
      attemptNumber: 1,
      startedDaysAgo: 12,
      minutesSpent: 31,
      correct: [0, 1, 2, 4, 5],
      essay: [],
      finalise: true,
    },
    {
      examTitle: "Data Structures Bootcamp",
      studentEmail: "meera@examify.io",
      attemptNumber: 1,
      startedDaysAgo: 12,
      minutesSpent: 35,
      correct: [0, 1, 2, 3],
      essay: [],
      finalise: true,
    },
    {
      examTitle: "Data Structures Bootcamp",
      studentEmail: "liam@examify.io",
      attemptNumber: 1,
      startedDaysAgo: 11,
      minutesSpent: 34,
      correct: [0, 2, 4],
      essay: [],
      finalise: true,
    },
    {
      examTitle: "Data Structures Bootcamp",
      studentEmail: "zoya@examify.io",
      attemptNumber: 1,
      startedDaysAgo: 11,
      minutesSpent: 22,
      correct: [0, 1, 2, 3, 4, 5],
      essay: [],
      finalise: true,
    },
    {
      examTitle: "Data Structures Bootcamp",
      studentEmail: "noah@examify.io",
      attemptNumber: 1,
      startedDaysAgo: 10,
      minutesSpent: 29,
      correct: [0, 1, 4],
      essay: [],
      finalise: true,
    },
    {
      examTitle: "Python Full Stack Fundamentals",
      studentEmail: "student@examify.io",
      attemptNumber: 1,
      startedDaysAgo: 2,
      minutesSpent: 38,
      correct: [0, 1, 2, 3, 5, 6, 7, 8, 9],
      essay: [
        {
          index: 11,
          points: 4,
          feedback:
            "Strong explanation of GIL serialisation and good use of process pools. Add a note on native extensions releasing the GIL for full marks.",
        },
      ],
      finalise: true,
    },
    {
      examTitle: "Python Full Stack Fundamentals",
      studentEmail: "meera@examify.io",
      attemptNumber: 1,
      startedDaysAgo: 2,
      minutesSpent: 40,
      correct: [0, 2, 3, 5, 7, 8],
      essay: [
        {
          index: 11,
          points: 3,
          feedback:
            "Correct core concepts but the second parallelism strategy was vague. Cite multiprocessing vs. native extensions explicitly.",
        },
      ],
      finalise: true,
    },
    {
      examTitle: "Python Full Stack Fundamentals",
      studentEmail: "zoya@examify.io",
      attemptNumber: 1,
      startedDaysAgo: 1,
      minutesSpent: 26,
      correct: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
      essay: [
        {
          index: 11,
          points: 4.5,
          feedback:
            "Excellent depth — covered bytecode serialisation, I/O release of the GIL and both parallelism strategies with production nuance.",
        },
      ],
      finalise: true,
    },
    {
      examTitle: "SQL & Database Design Mastery",
      studentEmail: "liam@examify.io",
      attemptNumber: 1,
      startedDaysAgo: 0,
      minutesSpent: 27,
      correct: [0, 1, 2, 4, 5],
      essay: [],
      finalise: false,
    },
    {
      examTitle: "SQL & Database Design Mastery",
      studentEmail: "noah@examify.io",
      attemptNumber: 1,
      startedDaysAgo: 0,
      minutesSpent: 24,
      correct: [0, 1, 3, 4],
      essay: [],
      finalise: false,
    },
  ];

  for (const seed of attemptSeeds) {
    const exam = examByTitle.get(seed.examTitle)!;
    const student = studentByEmail.get(seed.studentEmail)!;
    const examQuestionRows = await db
      .select({
        questionId: examQuestions.questionId,
        points: examQuestions.points,
        position: examQuestions.position,
      })
      .from(examQuestions)
      .where(eqExam(exam.id));
    examQuestionRows.sort((a, b) => a.position - b.position);

    const questionRows = await db.select().from(questions);
    const questionById = new Map(questionRows.map((q) => [q.id, q]));

    const ordered = examQuestionRows.map((row) => ({
      row,
      question: questionById.get(row.questionId)!,
    }));

    const objective = ordered.filter((entry) => entry.question.type !== "essay");
    const essayEntries = ordered.filter((entry) => entry.question.type === "essay");

    let score = 0;
    let maxScore = ordered.reduce((sum, entry) => sum + entry.row.points, 0);
    const answerValues: Array<{
      attemptId: number;
      questionId: number;
      response: string;
      isCorrect: boolean;
      pointsAwarded: number;
      isGraded: boolean;
      feedback: string | null;
    }> = [];

    objective.forEach((entry, index) => {
      const correctIndex = seed.correct.includes(index);
      const response = correctIndex
        ? entry.question.correctAnswer
        : wrongAnswerFor(
            index,
            entry.question.options ?? [],
            entry.question.correctAnswer,
            entry.question.type,
          );
      const outcome = gradeObjective(entry.question, response);
      score += outcome.pointsAwarded;
      answerValues.push({
        attemptId: 0,
        questionId: entry.question.id,
        response,
        isCorrect: outcome.isCorrect,
        pointsAwarded: outcome.pointsAwarded,
        isGraded: true,
        feedback: null,
      });
    });

    essayEntries.forEach((entry, index) => {
      const essaySeed = seed.essay.find((e) => e.index === index + objective.length);
      const awarded = essaySeed?.points ?? 0;
      score += awarded;
      answerValues.push({
        attemptId: 0,
        questionId: entry.question.id,
        response: ESSAY_RESPONSE,
        isCorrect: awarded >= entry.row.points,
        pointsAwarded: awarded,
        isGraded: seed.finalise,
        feedback: essaySeed?.feedback ?? null,
      });
    });

    const startedAt = new Date(now().getTime() - seed.startedDaysAgo * DAY);
    const submittedAt = new Date(startedAt.getTime() + seed.minutesSpent * 60_000);
    const expiresAt = new Date(startedAt.getTime() + exam.durationMinutes * 60_000);
    const pct = percentage(score, maxScore);
    const passed = pct >= exam.passingScore;
    const certificateId = seed.finalise && passed ? generateCertificateId() : null;

    const [attempt] = await db
      .insert(attempts)
      .values({
        examId: exam.id,
        studentId: student.id,
        attemptNumber: seed.attemptNumber,
        status: seed.finalise ? "graded" : "submitted",
        startedAt,
        expiresAt,
        submittedAt,
        autoSubmitted: seed.minutesSpent >= exam.durationMinutes,
        score,
        maxScore,
        percentage: pct,
        passed,
        gradedAt: seed.finalise ? new Date(submittedAt.getTime() + 60 * 60_000) : null,
        certificateId,
      })
      .returning();

    await db.insert(answers).values(answerValues.map((value) => ({ ...value, attemptId: attempt.id })));

    if (certificateId) {
      await db.insert(certificates).values({
        certificateId,
        attemptId: attempt.id,
        studentId: student.id,
        examId: exam.id,
        percentage: pct,
        score,
        maxScore,
        issuedAt: new Date(submittedAt.getTime() + 60 * 60_000),
      });
    }
  }

  void admin;
  void questionByText;
}

function eqExam(examId: number) {
  return eq(examQuestions.examId, examId);
}
