import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { Logo } from "@/components/ui";
import { getPlatformStats } from "@/lib/data";
import { ensureSeeded } from "@/lib/seed";
import { getCurrentUser, dashboardPath } from "@/lib/auth";

export const dynamic = "force-dynamic";

const FEATURES = [
  {
    icon: "🧠",
    title: "Rich Question Bank",
    body: "MCQ, True/False, Fill-in-the-Blank and Essay items with categories, difficulty tiers, points and explanations.",
  },
  {
    icon: "⏱️",
    title: "Timed Examinations",
    body: "Server-authoritative deadlines with a live countdown, progress rail and automatic submission when time expires.",
  },
  {
    icon: "⚡",
    title: "Instant Auto-Grading",
    body: "Objective answers are graded the moment an attempt is submitted; essays flow into a teacher grading queue.",
  },
  {
    icon: "📊",
    title: "Interactive Analytics",
    body: "Chart.js dashboards for score trends, category accuracy, pass rates and cohort-wide performance statistics.",
  },
  {
    icon: "🎓",
    title: "PDF Certificates",
    body: "Passing students receive a generated certificate with a unique, verifiable Examify certificate ID.",
  },
  {
    icon: "🛡️",
    title: "Role-Based Access",
    body: "Separate admin, teacher and student workspaces secured by hashed passwords and signed session cookies.",
  },
];

const DEMO_ACCOUNTS = [
  { role: "Administrator", email: "admin@examify.io", password: "Admin@123", tone: "var(--brand)" },
  { role: "Teacher", email: "teacher@examify.io", password: "Teacher@123", tone: "var(--accent)" },
  { role: "Student", email: "student@examify.io", password: "Student@123", tone: "var(--success)" },
];

export default async function LandingPage() {
  await ensureSeeded();
  const [stats, user] = await Promise.all([getPlatformStats(), getCurrentUser()]);

  return (
    <div className="relative overflow-hidden">
      <div className="aurora" aria-hidden />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[38rem] grid-veil opacity-60" aria-hidden />

      <header className="relative z-10 mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-5">
        <Logo />
        <nav className="hidden items-center gap-7 text-sm text-muted md:flex">
          <a href="#features" className="transition hover:text-fg">Features</a>
          <a href="#workflow" className="transition hover:text-fg">Workflow</a>
          <a href="#roles" className="transition hover:text-fg">Roles</a>
          <a href="#demo" className="transition hover:text-fg">Demo access</a>
        </nav>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {user ? (
            <Link href={dashboardPath(user.role)} className="btn btn-primary">
              Open dashboard
            </Link>
          ) : (
            <>
              <Link href="/login" className="btn btn-ghost">Sign in</Link>
              <Link href="/register" className="btn btn-primary">Get started</Link>
            </>
          )}
        </div>
      </header>

      <section className="relative z-10 mx-auto max-w-7xl px-5 pb-16 pt-10 lg:pt-16">
        <div className="grid items-center gap-12 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="animate-rise">
            <span className="chip border-brand/40 bg-brand-soft text-brand">
              Internship Task IDPY-ED-002 · Examination Management Platform
            </span>
            <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.05] sm:text-6xl">
              <span className="text-gradient">Smarter Exams.</span>
              <br />
              Better Outcomes.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted">
              Examify unifies authoring, scheduling, delivery, grading and certification into one polished
              platform. Build a question bank once, schedule secure timed exams, grade objective answers
              automatically, review essays with a human touch, and reward mastery with verifiable certificates.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link href="/register" className="btn btn-primary !px-6 !py-3">
                Create free account →
              </Link>
              <Link href="/login" className="btn btn-ghost !px-6 !py-3">
                Explore the live demo
              </Link>
            </div>
            <dl className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[
                { label: "Users", value: stats.users.total },
                { label: "Questions", value: stats.questions.total },
                { label: "Exams", value: stats.exams.total },
                { label: "Certificates", value: stats.certificates },
              ].map((item) => (
                <div key={item.label} className="card px-4 py-3">
                  <dt className="text-[0.65rem] font-bold uppercase tracking-[0.16em] text-muted">{item.label}</dt>
                  <dd className="mt-1 font-display text-2xl font-bold">{item.value}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="animate-pop relative">
            <div className="card relative overflow-hidden p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[0.65rem] font-bold uppercase tracking-[0.18em] text-muted">Live exam session</p>
                  <p className="mt-1 font-display text-lg font-bold">Python Full Stack Fundamentals</p>
                </div>
                <span className="chip" style={{ color: "var(--success)" }}>● Published</span>
              </div>
              <div className="mt-5 rounded-2xl border border-line bg-[var(--surface-2)] p-5 text-center">
                <p className="text-[0.65rem] font-bold uppercase tracking-[0.18em] text-muted">Time remaining</p>
                <p className="mt-2 font-display text-5xl font-extrabold tracking-tight">24:36</p>
                <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-[var(--surface)]">
                  <div className="h-full w-[62%] rounded-full bg-[linear-gradient(90deg,var(--brand),var(--accent))]" />
                </div>
              </div>
              <div className="mt-5 space-y-3">
                {[
                  { q: "Which statement about Python decorators is TRUE?", n: "Q3 · Hard · 3 pts", tone: "var(--brand)" },
                  { q: "Flask-SQLAlchemy declares table names via…", n: "Q4 · Medium · 2 pts", tone: "var(--accent)" },
                  { q: "Essay: explain the GIL and real parallelism", n: "Q9 · Essay · 5 pts", tone: "var(--warn)" },
                ].map((row) => (
                  <div key={row.q} className="flex items-center gap-3 rounded-xl border border-line bg-[var(--surface)] px-3 py-2.5">
                    <span
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-xs font-bold"
                      style={{ background: `color-mix(in oklab, ${row.tone}, transparent 82%)`, color: row.tone }}
                    >
                      ?
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{row.q}</p>
                      <p className="text-[0.7rem] text-muted">{row.n}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-5 grid grid-cols-3 gap-3 text-center">
                {[
                  { label: "Auto-graded", value: "8/9" },
                  { label: "Answered", value: "9/12" },
                  { label: "Attempt", value: "1 of 2" },
                ].map((item) => (
                  <div key={item.label} className="rounded-xl border border-line bg-[var(--surface-2)] px-2 py-2">
                    <p className="font-display text-base font-bold">{item.value}</p>
                    <p className="text-[0.6rem] uppercase tracking-wider text-muted">{item.label}</p>
                  </div>
                ))}
              </div>
            </div>
            <div
              className="absolute -bottom-6 -left-6 -z-10 h-40 w-40 rounded-full opacity-40 blur-3xl"
              style={{ background: "var(--accent)" }}
              aria-hidden
            />
          </div>
        </div>
      </section>

      <section id="features" className="relative z-10 mx-auto max-w-7xl px-5 py-16">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-[0.68rem] font-bold uppercase tracking-[0.2em] text-brand">Platform capabilities</p>
          <h2 className="mt-3 font-display text-3xl font-bold sm:text-4xl">Everything an examination team needs</h2>
          <p className="mt-3 text-sm text-muted">
            Every module is fully wired to the database — no mock data, no dead buttons.
          </p>
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => (
            <article key={feature.title} className="card hover-lift p-5">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-[var(--brand-soft)] text-xl" aria-hidden>
                {feature.icon}
              </span>
              <h3 className="mt-4 font-display text-base font-semibold">{feature.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{feature.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="workflow" className="relative z-10 mx-auto max-w-7xl px-5 py-16">
        <div className="card overflow-hidden p-8">
          <div className="grid gap-8 lg:grid-cols-2 lg:items-center">
            <div>
              <p className="text-[0.68rem] font-bold uppercase tracking-[0.2em] text-brand">End-to-end workflow</p>
              <h2 className="mt-3 font-display text-3xl font-bold">From authoring to certification</h2>
              <ol className="mt-6 space-y-4">
                {[
                  ["Admins & teachers curate the bank", "Categories, difficulty tiers, points and explanations for four question types."],
                  ["Exams are composed & scheduled", "Pick questions, set duration, passing score, attempt limit and the availability window."],
                  ["Students sit timed attempts", "Countdown timer, question navigator, autosave and automatic submission on expiry."],
                  ["Grading + analytics", "Objective scoring is instant; essays go to the teacher queue before results finalise."],
                  ["Certificates are issued", "Anyone above the passing score receives a unique PDF certificate instantly."],
                ].map(([title, body], index) => (
                  <li key={title} className="flex gap-4">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--brand-soft)] font-display text-sm font-bold text-brand">
                      {index + 1}
                    </span>
                    <div>
                      <p className="font-semibold">{title}</p>
                      <p className="text-sm text-muted">{body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
            <div className="grid gap-4">
              {[
                { label: "Average score", value: `${stats.attempts.avgScore}%`, hint: "across all graded attempts" },
                { label: "Attempts recorded", value: String(stats.attempts.submitted), hint: "objective + essay grading" },
                { label: "Pass rate", value: `${stats.attempts.submitted > 0 ? Math.round((stats.attempts.passed / stats.attempts.submitted) * 100) : 0}%`, hint: "configurable passing scores" },
                { label: "Categories", value: String(stats.categories), hint: "subject areas curated by teachers" },
              ].map((item) => (
                <div key={item.label} className="card hover-lift flex items-center justify-between gap-4 p-5">
                  <div>
                    <p className="font-display text-2xl font-bold">{item.value}</p>
                    <p className="text-xs text-muted">{item.hint}</p>
                  </div>
                  <span className="chip">{item.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="roles" className="relative z-10 mx-auto max-w-7xl px-5 py-16">
        <div className="grid gap-5 md:grid-cols-3">
          {[
            {
              icon: "🛠️",
              title: "Admin",
              body: "Manage every user, category, question and exam. Monitor platform-wide statistics and cohort health.",
              points: ["User lifecycle & roles", "Platform statistics", "Full content oversight"],
            },
            {
              icon: "📐",
              title: "Teacher",
              body: "Author questions, compose exams, schedule availability and grade essay responses with feedback.",
              points: ["Question bank authoring", "Exam scheduling & publishing", "Essay grading queue"],
            },
            {
              icon: "🎯",
              title: "Student",
              body: "See upcoming exams, sit timed attempts, track progress analytics and download earned certificates.",
              points: ["Timed exam delivery", "Detailed result breakdown", "Verifiable certificates"],
            },
          ].map((role) => (
            <article key={role.title} className="card hover-lift p-6">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-[var(--surface-2)] text-xl" aria-hidden>
                {role.icon}
              </span>
              <h3 className="mt-4 font-display text-lg font-bold">{role.title}</h3>
              <p className="mt-2 text-sm text-muted">{role.body}</p>
              <ul className="mt-4 space-y-1.5 text-sm text-muted">
                {role.points.map((point) => (
                  <li key={point} className="flex items-center gap-2">
                    <span className="text-brand">✓</span>
                    {point}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      <section id="demo" className="relative z-10 mx-auto max-w-7xl px-5 py-16">
        <div className="card p-8">
          <div className="grid gap-8 lg:grid-cols-[1fr_1.1fr] lg:items-center">
            <div>
              <p className="text-[0.68rem] font-bold uppercase tracking-[0.2em] text-brand">Ready for evaluation</p>
              <h2 className="mt-3 font-display text-3xl font-bold">Sign in with a demo account</h2>
              <p className="mt-3 text-sm text-muted">
                The database ships with realistic users, 36 questions across five subject areas, five exams and a
                graded attempt history with certificates — so every dashboard is populated from the first click.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link href="/login" className="btn btn-primary">Sign in</Link>
                <Link href="/register" className="btn btn-ghost">Register a new account</Link>
              </div>
            </div>
            <div className="space-y-3">
              {DEMO_ACCOUNTS.map((account) => (
                <div
                  key={account.email}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-[var(--surface-2)] px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-semibold" style={{ color: account.tone }}>
                      {account.role}
                    </p>
                    <p className="font-mono text-xs text-muted">{account.email}</p>
                  </div>
                  <code className="rounded-lg border border-line bg-[var(--surface)] px-2.5 py-1 font-mono text-xs">
                    {account.password}
                  </code>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <footer className="relative z-10 border-t border-line px-5 py-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <Logo />
          <p className="text-xs text-muted">
            © {new Date().getFullYear()} Examify · Examination Management Platform · Built for internship evaluation
          </p>
        </div>
      </footer>
    </div>
  );
}
