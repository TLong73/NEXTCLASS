import { z } from "zod";
import {
  gradeSheet,
  type Choice,
  type Exam,
  type SheetAnswers,
} from "@/lib/grading";

export type ExamPublicStatus = "open" | "not_open" | "closed";

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const ESSAY_MAX_IMAGES_PER_QUESTION = 3;
export const ESSAY_MAX_IMAGES_PER_EXAM = 10;
export const ESSAY_MAX_UPLOAD_FILES_PER_QUESTION = 6;
export const ESSAY_MAX_UPLOAD_FILES_PER_EXAM = 18;
export const ESSAY_UPLOAD_MAX_BYTES = 3 * 1024 * 1024;
export const ESSAY_ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export type EssayMimeType = (typeof ESSAY_ALLOWED_MIME_TYPES)[number];

export type PublicEssayItem = {
  id: string;
  title: string;
  maxScore: number;
};

export type ExamPublicRow = {
  title?: string | null;
  exam_date?: string | null;
  date?: string | null;
  part1?: unknown;
  part2?: unknown;
  part3?: unknown;
  essay?: unknown;
  is_open?: boolean | null;
  open_at?: string | null;
  close_at?: string | null;
  exam_file_url?: string | null;
  exam_file_name?: string | null;
  exam_file_type?: string | null;
  examFileUrl?: string | null;
  examFileName?: string | null;
  examFileType?: string | null;
  part1Point?: number;
  part2Point?: number;
  part3Point?: number;
};

export type PublicStudentInput = {
  id: string;
  name: string;
};

export type PublicQuestionId = { id: number };

export type PublicExamOpen = {
  status: "open";
  opensAt: string | null;
  closesAt: string | null;
  exam: {
    title: string;
    date: string;
    examFileUrl: string | null;
    examFileName: string | null;
    examFileType: string | null;
    part1: PublicQuestionId[];
    part2: PublicQuestionId[];
    part3: PublicQuestionId[];
    hasEssay: boolean;
    essay?: PublicEssayItem[];
    max: { part1: number; part2: number; part3: number; total: number };
  };
  students: { id: string; name: string }[];
};

export type PublicExamClosed = {
  status: "not_open" | "closed";
  title: string;
  opensAt: string | null;
  closesAt: string | null;
};

export type PublicExamPayload = PublicExamOpen | PublicExamClosed;

const CHOICES: Choice[] = ["A", "B", "C", "D"];
const SLUG_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

function asIso(value: string | null | undefined): string | null {
  if (!value) return null;
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) return value;
  return new Date(ms).toISOString();
}

function asTime(value: string | null | undefined): number | null {
  if (!value) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

function asChoice(value: unknown): Choice | null {
  return value === "A" || value === "B" || value === "C" || value === "D" ? value : null;
}

function asBool(value: unknown): boolean {
  return value === true;
}

function readPart1(raw: unknown): Choice[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => asChoice(item) ?? "A");
}

function readPart2(raw: unknown): [boolean, boolean, boolean, boolean][] {
  if (!Array.isArray(raw)) return [];
  return raw.map((row) => {
    const cells = Array.isArray(row) ? row : [];
    return [asBool(cells[0]), asBool(cells[1]), asBool(cells[2]), asBool(cells[3])];
  });
}

function readPart3(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => (typeof item === "string" ? item : ""));
}

/** Chỉ rút ra id, title, maxScore để trả công khai; tuyệt đối không chép barem/lời giải mẫu. */
export function readPublicEssay(raw: unknown): PublicEssayItem[] {
  if (!Array.isArray(raw)) return [];
  const items: PublicEssayItem[] = [];
  for (let index = 0; index < raw.length; index += 1) {
    const entry = raw[index];
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    const rec = entry as Record<string, unknown>;
    const id = typeof rec.id === "string" ? rec.id.trim() : "";
    if (!id || id.length > 100) continue;
    const rawTitle = typeof rec.title === "string" ? rec.title.trim() : "";
    const rawMax = Number(rec.maxScore);
    const maxScore = Number.isFinite(rawMax) && rawMax >= 0 ? rawMax : 0;
    items.push({
      id,
      title: rawTitle ? rawTitle.slice(0, 120) : `Câu ${index + 1}`,
      maxScore,
    });
  }
  return items;
}

export function essayQuestionKey(questionId: string): string {
  return questionId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function isValidEssayFileName(fileName: string, questionId: string): boolean {
  if (!fileName || fileName.includes("/") || fileName.includes("\\") || fileName.includes("..")) {
    return false;
  }
  const key = essayQuestionKey(questionId);
  if (!key) return false;
  return new RegExp(`^${escapeRegExp(key)}-\\d+-[a-z0-9]{8}\\.(jpg|jpeg|png|webp)$`).test(fileName);
}

export function isValidEssayObjectPath(
  path: string,
  examId: string,
  studentId: string,
  questionId: string,
): boolean {
  const prefix = `${examId}/${studentId}/`;
  if (!path.startsWith(prefix)) return false;
  const fileName = path.slice(prefix.length);
  return isValidEssayFileName(fileName, questionId);
}

/** Đổi hàng exams trên live thành đề để gradeSheet chấm. Không đổi luật chấm. */
export function examFromPublicRow(row: ExamPublicRow): Exam {
  const part1 = readPart1(row.part1);
  const part2 = readPart2(row.part2);
  const part3 = readPart3(row.part3);
  return {
    title: row.title?.trim() || "Bài kiểm tra",
    part1: part1.map((answer, index) => ({ id: index + 1, answer, solution: "" })),
    part2: part2.map((answers, index) => ({
      id: part1.length + index + 1,
      answers,
      solution: "",
    })),
    part3: part3.map((answer, index) => ({
      id: part1.length + part2.length + index + 1,
      answer,
      solution: "",
    })),
    part1Point: row.part1Point,
    part2Point: row.part2Point,
    part3Point: row.part3Point,
  };
}

function blankSheet(exam: Exam): SheetAnswers {
  return {
    part1: exam.part1.map(() => null),
    part2: exam.part2.map(() => [null, null, null, null]),
    part3: exam.part3.map(() => ""),
  };
}

export function examStatus(row: ExamPublicRow, now: Date = new Date()): ExamPublicStatus {
  const nowMs = now.getTime();
  const closeMs = asTime(row.close_at);
  const openMs = asTime(row.open_at);
  if (closeMs !== null && closeMs <= nowMs) return "closed";
  if (row.is_open === false) return "closed";
  if (openMs !== null && openMs > nowMs) return "not_open";
  return "open";
}

export function toPublicExam(row: ExamPublicRow, students: PublicStudentInput[]): PublicExamPayload {
  const status = examStatus(row);
  const opensAt = asIso(row.open_at);
  const closesAt = asIso(row.close_at);
  const title = row.title?.trim() || "Bài kiểm tra";

  if (status !== "open") {
    return { status, title, opensAt, closesAt };
  }

  const paper = examFromPublicRow(row);
  const graded = gradeSheet(blankSheet(paper), paper);
  const fileType = row.exam_file_type ?? row.examFileType ?? null;
  const essay = readPublicEssay(row.essay);

  return {
    status: "open",
    opensAt,
    closesAt,
    exam: {
      title,
      date: row.exam_date || row.date || "",
      examFileUrl: row.exam_file_url ?? row.examFileUrl ?? null,
      examFileName: row.exam_file_name ?? row.examFileName ?? null,
      examFileType: fileType,
      part1: paper.part1.map((question) => ({ id: question.id })),
      part2: paper.part2.map((question) => ({ id: question.id })),
      part3: paper.part3.map((question) => ({ id: question.id })),
      hasEssay: essay.length > 0,
      ...(essay.length > 0 ? { essay } : {}),
      max: {
        part1: graded.part1Max ?? 0,
        part2: graded.part2Max ?? 0,
        part3: graded.part3Max ?? 0,
        total: graded.maxTotal ?? 0,
      },
    },
    students: students.map((student) => ({ id: student.id, name: student.name })),
  };
}

const part3AnswerSchema = z
  .string()
  .max(16)
  .regex(/^[0-9.,-]*$/);

const essayImagesSchema = z.record(
  z.string().min(1).max(100),
  z.array(z.string().min(1).max(260)).max(ESSAY_MAX_IMAGES_PER_QUESTION),
);

export const essayUploadUrlBodySchema = z.object({
  studentId: z.string().regex(UUID_RE),
  questionId: z.string().trim().min(1).max(100),
  count: z.number().int().min(1).max(ESSAY_MAX_IMAGES_PER_QUESTION),
  contentType: z.enum(ESSAY_ALLOWED_MIME_TYPES),
});

export type EssayUploadUrlBody = z.infer<typeof essayUploadUrlBodySchema>;

export const thiSubmitBodySchema = z.object({
  studentId: z.string().regex(UUID_RE),
  answers: z.object({
    part1: z.array(z.union([z.enum(CHOICES), z.null()])),
    part2: z.array(
      z.tuple([
        z.union([z.boolean(), z.null()]),
        z.union([z.boolean(), z.null()]),
        z.union([z.boolean(), z.null()]),
        z.union([z.boolean(), z.null()]),
      ]),
    ),
    part3: z.array(part3AnswerSchema),
  }),
  essayImages: essayImagesSchema.optional(),
});

export type ThiSubmitBody = z.infer<typeof thiSubmitBodySchema>;

export function slugifyExamTitle(title: string): string {
  const cleaned = title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
  return cleaned || "de";
}

function randomSlugTail(length = 8): string {
  const bytes = new Uint8Array(length);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  } else {
    for (let index = 0; index < length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (byte) => SLUG_ALPHABET[byte % SLUG_ALPHABET.length]).join("");
}

/** Slug mới: tên đề đã rút gọn + 8 ký tự a-z0-9. */
export function newExamSlug(title: string): string {
  return `${slugifyExamTitle(title)}-${randomSlugTail(8)}`;
}
