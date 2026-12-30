import type { DemoAttempt } from "@/data/mockDemoData";
import type { StoredExam, StoredStudent } from "@/lib/classStore";
import type { Choice, SheetAnswers } from "@/lib/grading";
import { workspaceStudentId } from "@/lib/stable-id";

export type ServerQuestionGrade = {
  questionId: string;
  score: number;
  maxScore?: number;
  stepFeedback?: string;
};

export type ServerSubmission = {
  id: string;
  studentId: string;
  studentName: string;
  submittedAt: string;
  status?: "submitted" | "ai_graded" | "reviewed" | string;
  answers: {
    part1?: unknown;
    part2?: unknown;
    part3?: unknown;
  };
  comment: string;
  part1Score?: number;
  part2Score?: number;
  part3Score?: number;
  essayScore?: number | null;
  totalScore?: number;
  questionGrades?: ServerQuestionGrade[];
};

export const SEEN_SUBMISSIONS_KEY = "nextclass-seen-submissions";

export function seenSubmissionsKey(userId?: string | null): string {
  return userId ? `${SEEN_SUBMISSIONS_KEY}:${userId}` : SEEN_SUBMISSIONS_KEY;
}

function isChoice(value: unknown): value is Choice {
  return value === "A" || value === "B" || value === "C" || value === "D";
}

function readAnswers(exam: StoredExam, raw: ServerSubmission["answers"]): SheetAnswers | null {
  const part1Raw = Array.isArray(raw.part1) ? raw.part1 : null;
  const part2Raw = Array.isArray(raw.part2) ? raw.part2 : null;
  const part3Raw = Array.isArray(raw.part3) ? raw.part3 : null;
  if (!part1Raw || !part2Raw || !part3Raw) return null;
  if (part1Raw.length !== exam.part1.length) return null;
  if (part2Raw.length !== exam.part2.length) return null;
  if (part3Raw.length !== exam.part3.length) return null;

  return {
    part1: part1Raw.map((value) => (isChoice(value) ? value : null)),
    part2: part2Raw.map((row) => {
      const cells = Array.isArray(row) ? row : [];
      return [0, 1, 2, 3].map((index) => {
        const value = cells[index];
        return value === true || value === false ? value : null;
      });
    }),
    part3: part3Raw.map((value) => {
      if (typeof value === "string") return value;
      if (typeof value === "number" && Number.isFinite(value)) return String(value);
      return "";
    }),
  };
}

function readQuestionGrades(raw: unknown): ServerQuestionGrade[] {
  if (!Array.isArray(raw)) return [];
  const grades: ServerQuestionGrade[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;
    const questionId = typeof rec.questionId === "string" ? rec.questionId.trim() : "";
    const score = Number(rec.score);
    if (!questionId || !Number.isFinite(score)) continue;
    const grade: ServerQuestionGrade = { questionId, score };
    const maxScore = Number(rec.maxScore);
    if (Number.isFinite(maxScore)) grade.maxScore = maxScore;
    const feedback = rec.stepFeedback ?? rec.feedback;
    if (typeof feedback === "string") grade.stepFeedback = feedback;
    grades.push(grade);
  }
  return grades;
}

export function attemptFromSubmission(
  exam: StoredExam,
  student: StoredStudent,
  submission: ServerSubmission,
  previous?: DemoAttempt | null,
): DemoAttempt | null {
  const sheet = readAnswers(exam, submission.answers ?? {});
  if (!sheet) return null;
  const reviewed = submission.status === "reviewed" || submission.status === "ai_graded";
  const previousEssay = previous as
    | (DemoAttempt & { essayScore?: number | null; essayGrades?: ServerQuestionGrade[] })
    | null
    | undefined;
  const essayScore =
    reviewed && typeof submission.essayScore === "number" && Number.isFinite(submission.essayScore)
      ? submission.essayScore
      : previousEssay?.essayScore;
  const essayGrades = reviewed
    ? readQuestionGrades(submission.questionGrades)
    : previousEssay?.essayGrades ?? [];
  return {
    id: previous?.id ?? `${exam.id}:${student.id}`,
    classId: exam.classId,
    examId: exam.id,
    studentId: student.id,
    studentName: student.name,
    source: "live",
    comment: previous?.comment ?? (submission.comment || undefined),
    manual: previous?.manual ?? null,
    ...sheet,
    ...(typeof essayScore === "number" ? { essayScore } : {}),
    ...(essayGrades.length > 0 ? { essayGrades } : {}),
  } as DemoAttempt;
}

export function attemptsToMerge(input: {
  userId: string;
  exam: StoredExam;
  students: StoredStudent[];
  attempts: DemoAttempt[];
  submissions: ServerSubmission[];
}): DemoAttempt[] {
  const studentMap = new Map<string, StoredStudent>();
  for (const item of input.students) {
    studentMap.set(workspaceStudentId(input.userId, input.exam.classId, item.id), item);
  }

  const attemptByStudentId = new Map<string, DemoAttempt>();
  for (const item of input.attempts) {
    if (item.examId === input.exam.id) {
      attemptByStudentId.set(item.studentId, item);
    }
  }

  const next: DemoAttempt[] = [];
  for (const submission of input.submissions) {
    const student = studentMap.get(submission.studentId);
    if (!student) continue;

    const existing = attemptByStudentId.get(student.id) ?? null;
    if (existing?.manual) continue;

    const mapped = attemptFromSubmission(input.exam, student, submission, existing);
    if (!mapped) continue;

    const sameSheet =
      existing &&
      JSON.stringify({ part1: existing.part1, part2: existing.part2, part3: existing.part3 }) ===
        JSON.stringify({ part1: mapped.part1, part2: mapped.part2, part3: mapped.part3 });
    const hasNewComment = Boolean(submission.comment) && !existing?.comment;
    const previousEssay = existing as (DemoAttempt & { essayScore?: number | null }) | null;
    const nextEssay = mapped as DemoAttempt & { essayScore?: number | null };
    const essayChanged =
      typeof nextEssay.essayScore === "number" && previousEssay?.essayScore !== nextEssay.essayScore;

    if (sameSheet && !hasNewComment && !essayChanged) continue;
    next.push(mapped);
  }
  return next;
}

export function readSeenSubmissions(userId?: string | null): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const key = seenSubmissionsKey(userId);
    const parsed = JSON.parse(window.localStorage.getItem(key) || "[]") as unknown;
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((item): item is string => typeof item === "string"));
  } catch {
    return new Set();
  }
}

export function markSubmissionsSeen(ids: string[], userId?: string | null) {
  if (typeof window === "undefined" || ids.length === 0) return;
  try {
    const key = seenSubmissionsKey(userId);
    const seen = readSeenSubmissions(userId);
    for (const id of ids) seen.add(id);
    window.localStorage.setItem(key, JSON.stringify([...seen]));
  } catch {
    // Bỏ qua khi trình duyệt chặn localStorage
  }
}

export async function fetchExamSubmissions(
  serverExamId: string,
  signal?: AbortSignal,
): Promise<
  | { ok: true; submissions: ServerSubmission[] }
  | { ok: false; status: number }
> {
  try {
    const response = await fetch(`/api/exams/${encodeURIComponent(serverExamId)}/submissions`, {
      cache: "no-store",
      credentials: "same-origin",
      signal,
    });
    if (!response.ok) return { ok: false, status: response.status };
    const payload = (await response.json()) as { submissions?: ServerSubmission[] };
    return { ok: true, submissions: Array.isArray(payload.submissions) ? payload.submissions : [] };
  } catch {
    return { ok: false, status: 0 };
  }
}
