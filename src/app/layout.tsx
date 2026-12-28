import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Examify — Smarter Exams. Better Outcomes.",
    template: "%s · Examify",
  },
  description:
    "Examify is a full-stack examination management platform with role-based dashboards, a rich question bank, timed exams, automatic grading, analytics and verifiable PDF certificates.",
};

const themeScript = `
(function() {
  try {
    var stored = localStorage.getItem('examify-theme');
    var prefersLight = window.matchMedia('(prefers-color-scheme: light)').matches;
    document.documentElement.dataset.theme = stored || (prefersLight ? 'light' : 'dark');
  } catch (e) {
    document.documentElement.dataset.theme = 'dark';
  }
})();
`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
