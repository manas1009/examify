import type { QuestionType } from "@/db/schema";

export type GradableQuestion = {
  type: QuestionType;
  correctAnswer: string;
  points: number;
};

export type GradeOutcome = {
  isCorrect: boolean;
  pointsAwarded: number;
  needsManualGrading: boolean;
};

export function normaliseText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[.,;:!?"'`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Automatic grading for objective question types.
 * MCQ answers are stored as the selected option index, True/False as "true"/"false",
 * and fill-in-the-blank supports multiple accepted answers separated by "|".
 */
export function gradeObjective(question: GradableQuestion, response: string): GradeOutcome {
  const expected = question.correctAnswer.trim();
  const given = (response ?? "").trim();

  if (!given) {
    return { isCorrect: false, pointsAwarded: 0, needsManualGrading: false };
  }

  if (question.type === "mcq") {
    const isCorrect = given === expected || normaliseText(given) === normaliseText(expected);
    return { isCorrect, pointsAwarded: isCorrect ? question.points : 0, needsManualGrading: false };
  }

  if (question.type === "truefalse") {
    const isCorrect = given.toLowerCase() === expected.toLowerCase();
    return { isCorrect, pointsAwarded: isCorrect ? question.points : 0, needsManualGrading: false };
  }

  if (question.type === "fill_blank") {
    const accepted = expected
      .split("|")
      .map((part) => normaliseText(part))
      .filter(Boolean);
    const isCorrect = accepted.includes(normaliseText(given));
    return { isCorrect, pointsAwarded: isCorrect ? question.points : 0, needsManualGrading: false };
  }

  // Essays always require a human reviewer.
  return { isCorrect: false, pointsAwarded: 0, needsManualGrading: true };
}

export function isObjective(type: QuestionType): boolean {
  return type === "mcq" || type === "truefalse" || type === "fill_blank";
}

export function questionTypeLabel(type: QuestionType): string {
  switch (type) {
    case "mcq":
      return "Multiple Choice";
    case "truefalse":
      return "True / False";
    case "fill_blank":
      return "Fill in the Blank";
    case "essay":
      return "Essay";
    default:
      return type;
  }
}

const CERT_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateCertificateId(): string {
  let code = "";
  for (let i = 0; i < 8; i += 1) {
    code += CERT_ALPHABET[Math.floor(Math.random() * CERT_ALPHABET.length)];
  }
  return `EXM-${new Date().getFullYear()}-${code}`;
}

export function percentage(score: number, maxScore: number): number {
  if (maxScore <= 0) return 0;
  return Math.round((score / maxScore) * 1000) / 10;
}
