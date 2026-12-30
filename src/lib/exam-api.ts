import { createAdminClient } from "@/lib/supabase/admin";
import {
  ESSAY_MAX_IMAGES_PER_EXAM,
  ESSAY_MAX_IMAGES_PER_QUESTION,
  essayQuestionKey,
  essayUploadUrlBodySchema,
  examFromPublicRow,
  examStatus,
  isValidEssayFileName,
  isValidEssayObjectPath,
  readPublicEssay,
  thiSubmitBodySchema,
  toPublicExam,
  type EssayMimeType,
  type ExamPublicRow,
  type PublicStudentInput,
  type ThiSubmitBody,
} from "@/lib/exam-public";
import { gradeSheet, type GradeResult } from "@/lib/grading";

export const THI_BODY_LIMIT = 20 * 1024;
export const ESSAY_UPLOAD_BODY_LIMIT = 4 * 1024;
export const ESSAY_BUCKET = "essay-submissions";
const ESSAY_VIEW_TTL_SECONDS = 600;
const ESSAY_DOWNLOAD_LIMIT = 8 * 1024 * 1024;
const RAND_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

const EXT_BY_MIME: Record<EssayMimeType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const ALLOWED_DOWNLOAD_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);

export type StoredExamRow = ExamPublicRow & {
  id: string;
  class_id: string;
  slug: string;
  reveal_answers?: boolean | null;
};

type StudentRow = PublicStudentInput & {
  class_id: string;
};

export type EssayImagesMap = Record<string, string[]>;

export type SignedEssayImage = {
  url: string;
  expiresAt: string;
};

function admin() {
  return createAdminClient();
}

function randomToken(length = 8): string {
  const bytes = new Uint8Array(length);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => RAND_ALPHABET[byte % RAND_ALPHABET.length]).join("");
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function nextSequenceStart(existingNames: string[], questionId: string): number {
  const key = essayQuestionKey(questionId);
  const re = new RegExp(`^${escapeRegExp(key)}-(\\d+)-[a-z0-9]{8}\\.(jpg|jpeg|png|webp)$`);
  let maxSeq = 0;
  for (const name of existingNames) {
    const match = name.match(re);
    if (!match) continue;
    const n = Number(match[1]);
    if (Number.isInteger(n) && n > maxSeq) maxSeq = n;
  }
  return maxSeq + 1;
}

export function normalizeEssayImagesRecord(raw: unknown): EssayImagesMap {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const result: EssayImagesMap = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!Array.isArray(value)) continue;
    const paths = value.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
    if (paths.length > 0) result[key] = paths;
  }
  return result;
}

export async function loadExamBySlug(slug: string): Promise<StoredExamRow | null> {
  const { data, error } = await admin()
    .from("exams")
    .select(
      "id, class_id, slug, title, exam_date, part1, part2, part3, essay, is_open, open_at, close_at, reveal_answers, exam_file_url, exam_file_name, exam_file_type",
    )
    .eq("slug", slug)
    .limit(1);
  if (error || !data?.[0]) return null;
  return data[0] as StoredExamRow;
}

export async function loadClassStudents(classId: string): Promise<StudentRow[]> {
  const { data, error } = await admin()
    .from("students")
    .select("id, name, class_id")
    .eq("class_id", classId);
  if (error || !data) return [];
  return (data as StudentRow[]).filter((student) => student.id && student.name);
}

export async function publicExamPayload(exam: StoredExamRow) {
  const students = examStatus(exam) === "open" ? await loadClassStudents(exam.class_id) : [];
  return toPublicExam(exam, students);
}

export function answersMatchExam(exam: StoredExamRow, body: ThiSubmitBody): boolean {
  const paper = examFromPublicRow(exam);
  return (
    body.answers.part1.length === paper.part1.length &&
    body.answers.part2.length === paper.part2.length &&
    body.answers.part3.length === paper.part3.length
  );
}

export function gradeSubmission(exam: StoredExamRow, body: ThiSubmitBody): GradeResult {
  const paper = examFromPublicRow(exam);
  return gradeSheet(
    {
      part1: body.answers.part1,
      part2: body.answers.part2,
      part3: body.answers.part3,
    },
    paper,
  );
}

export function publicGrade(result: GradeResult, reveal: boolean) {
  return {
    total: result.total,
    part1: result.part1,
    part2: result.part2,
    part3: result.part3,
    part1Max: result.part1Max ?? 0,
    part2Max: result.part2Max ?? 0,
    part3Max: result.part3Max ?? 0,
    maxTotal: result.maxTotal ?? 0,
    questions: result.questions.map((question) => ({
      id: question.id,
      section: question.section,
      score: question.score,
      max: question.max,
      correct: question.correct,
      ...(reveal ? { solution: question.solution } : {}),
    })),
  };
}

export async function findSubmission(examId: string, studentId: string) {
  const { data, error } = await admin()
    .from("exam_submissions")
    .select("submitted_at, total_score")
    .eq("exam_id", examId)
    .eq("student_id", studentId)
    .limit(1);
  if (error) return { error: true as const, row: null };
  return { error: false as const, row: data?.[0] ?? null };
}

export async function listStudentEssayFiles(examId: string, studentId: string) {
  const folder = `${examId}/${studentId}`;
  const { data, error } = await admin()
    .storage
    .from(ESSAY_BUCKET)
    .list(folder, { limit: 100 });
  if (error) {
    const message = `${error.message ?? ""} ${error.name ?? ""}`.toLowerCase();
    if (message.includes("not found") || message.includes("does not exist") || message.includes("bucket")) {
      return { ok: true as const, names: [] as string[] };
    }
    return { ok: false as const, names: [] as string[] };
  }
  const names = (data ?? [])
    .filter((item) => Boolean(item.name) && item.id !== null)
    .map((item) => item.name);
  return { ok: true as const, names };
}

export async function deleteStudentEssayFiles(examId: string, studentId: string) {
  const listed = await listStudentEssayFiles(examId, studentId);
  if (!listed.ok) return { ok: false as const };
  if (listed.names.length === 0) return { ok: true as const };
  const paths = listed.names.map((name) => `${examId}/${studentId}/${name}`);
  const { error } = await admin().storage.from(ESSAY_BUCKET).remove(paths);
  if (error) return { ok: false as const };
  return { ok: true as const };
}

export async function createEssayUploadUrls(input: {
  examId: string;
  studentId: string;
  questionId: string;
  count: number;
  contentType: EssayMimeType;
  existingNames: string[];
}) {
  const storage = admin().storage.from(ESSAY_BUCKET);
  const key = essayQuestionKey(input.questionId);
  const ext = EXT_BY_MIME[input.contentType];
  const startSeq = nextSequenceStart(input.existingNames, input.questionId);

  const files: { path: string; token: string; signedUrl: string }[] = [];
  for (let i = 0; i < input.count; i += 1) {
    const path = `${input.examId}/${input.studentId}/${key}-${startSeq + i}-${randomToken(8)}.${ext}`;
    const { data, error } = await storage.createSignedUploadUrl(path);
    if (error || !data?.token || !data?.path) {
      return { ok: false as const };
    }
    files.push({
      path: data.path,
      token: data.token,
      signedUrl: data.signedUrl,
    });
  }
  return { ok: true as const, files };
}

export async function validateEssayImages(
  exam: StoredExamRow,
  studentId: string,
  rawEssayImages?: Record<string, string[]>,
): Promise<
  | { ok: true; essayImages: EssayImagesMap }
  | { ok: false; error: "invalid_essay_images" | "too_many_images" | "invalid_image_path" | "image_not_found" | "unavailable" }
> {
  if (!rawEssayImages) return { ok: true, essayImages: {} };

  const entries = Object.entries(rawEssayImages).filter(([, paths]) => paths.length > 0);
  if (entries.length === 0) return { ok: true, essayImages: {} };

  const essayIds = new Set(readPublicEssay(exam.essay).map((item) => item.id));
  const prefix = `${exam.id}/${studentId}/`;
  const normalized: EssayImagesMap = {};
  const seenPaths = new Set<string>();
  const requiredNames: string[] = [];
  let total = 0;

  for (const [questionId, paths] of entries) {
    if (!essayIds.has(questionId)) return { ok: false, error: "invalid_essay_images" };
    if (paths.length > ESSAY_MAX_IMAGES_PER_QUESTION) return { ok: false, error: "too_many_images" };
    total += paths.length;
    if (total > ESSAY_MAX_IMAGES_PER_EXAM) return { ok: false, error: "too_many_images" };

    for (const path of paths) {
      if (seenPaths.has(path)) return { ok: false, error: "invalid_image_path" };
      if (!isValidEssayObjectPath(path, exam.id, studentId, questionId)) {
        return { ok: false, error: "invalid_image_path" };
      }
      seenPaths.add(path);
      requiredNames.push(path.slice(prefix.length));
    }
    normalized[questionId] = [...paths];
  }

  const listed = await listStudentEssayFiles(exam.id, studentId);
  if (!listed.ok) return { ok: false, error: "unavailable" };

  const existingSet = new Set(listed.names);
  for (const name of requiredNames) {
    if (!existingSet.has(name)) return { ok: false, error: "image_not_found" };
  }

  return { ok: true, essayImages: normalized };
}

export async function createSignedEssayViewUrls(
  examId: string,
  studentId: string,
  rawEssayImages: unknown,
  expiresInSeconds = ESSAY_VIEW_TTL_SECONDS,
): Promise<Record<string, SignedEssayImage[]>> {
  const map = normalizeEssayImagesRecord(rawEssayImages);
  const uniquePaths: string[] = [];
  const seen = new Set<string>();

  for (const [questionId, paths] of Object.entries(map)) {
    for (const path of paths) {
      if (!isValidEssayObjectPath(path, examId, studentId, questionId)) continue;
      if (!seen.has(path)) {
        seen.add(path);
        uniquePaths.push(path);
      }
    }
  }

  if (uniquePaths.length === 0) return {};

  const { data, error } = await admin()
    .storage
    .from(ESSAY_BUCKET)
    .createSignedUrls(uniquePaths, expiresInSeconds);
  if (error || !data) return {};

  const expiresAt = new Date(Date.now() + expiresInSeconds * 1000).toISOString();
  const signedByPath = new Map<string, string>();
  for (const item of data) {
    if (item && !item.error && item.path && item.signedUrl) {
      signedByPath.set(item.path, item.signedUrl);
    }
  }

  const result: Record<string, SignedEssayImage[]> = {};
  for (const [questionId, paths] of Object.entries(map)) {
    const urls: SignedEssayImage[] = [];
    for (const path of paths) {
      if (!isValidEssayObjectPath(path, examId, studentId, questionId)) continue;
      const url = signedByPath.get(path);
      if (url) urls.push({ url, expiresAt });
    }
    if (urls.length > 0) result[questionId] = urls;
  }
  return result;
}

function mimeFromStorageFile(path: string, blobType: string): string {
  const cleaned = blobType.split(";")[0].trim().toLowerCase();
  if (ALLOWED_DOWNLOAD_MIME.has(cleaned)) return cleaned;
  const lower = path.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  return "";
}

export async function downloadEssayImagePart(
  path: string,
): Promise<{ inlineData: { mimeType: string; data: string } } | null> {
  const { data, error } = await admin().storage.from(ESSAY_BUCKET).download(path);
  if (error || !data) return null;
  if (data.size <= 0 || data.size > ESSAY_DOWNLOAD_LIMIT) return null;
  const mimeType = mimeFromStorageFile(path, data.type || "");
  if (!ALLOWED_DOWNLOAD_MIME.has(mimeType)) return null;
  const buffer = Buffer.from(await data.arrayBuffer());
  if (buffer.length === 0 || buffer.length > ESSAY_DOWNLOAD_LIMIT) return null;
  return {
    inlineData: {
      mimeType,
      data: buffer.toString("base64"),
    },
  };
}

export async function insertSubmission(input: {
  examId: string;
  studentId: string;
  answers: ThiSubmitBody["answers"];
  grade: GradeResult;
  essayImages?: EssayImagesMap;
}) {
  const { data, error } = await admin()
    .from("exam_submissions")
    .insert({
      exam_id: input.examId,
      student_id: input.studentId,
      part1_score: input.grade.part1,
      part2_score: input.grade.part2,
      part3_score: input.grade.part3,
      essay_score: null,
      total_score: input.grade.total,
      answers: input.answers,
      essay_images: input.essayImages ?? {},
      question_grades: input.grade.questions,
      status: "submitted",
      teacher_comment: "",
    })
    .select("submitted_at, total_score")
    .limit(1);
  return { data: data?.[0] ?? null, error };
}

export function parseUploadUrlBody(raw: string) {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ok: false as const };
  }
  const parsed = essayUploadUrlBodySchema.safeParse(json);
  if (!parsed.success) return { ok: false as const };
  return { ok: true as const, body: parsed.data };
}

export function parseSubmitBody(raw: string) {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ok: false as const };
  }
  const parsed = thiSubmitBodySchema.safeParse(json);
  if (!parsed.success) return { ok: false as const };
  return { ok: true as const, body: parsed.data };
}

export { isValidEssayFileName };
