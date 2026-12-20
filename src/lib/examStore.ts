"use client";

export type SubmissionStatus = "submitted" | "ai_graded" | "reviewed";

export interface ExamQuestion {
  id: string;
  number: number;
  title: string;
  maxScore: number;
  sampleSolutionText: string;
  sampleSolutionImage?: string;
}

export interface Exam {
  id: string;
  classId: string;
  title: string;
  slug: string;
  isOpen: boolean;
  createdAt: string;
  questions: ExamQuestion[];
}

export interface StudentAnswer {
  questionId: string;
  answerText: string;
  answerImage?: string;
}

export interface QuestionGrade {
  questionId: string;
  score: number;
  maxScore: number;
  stepFeedback: string;
}

export interface ExamSubmission {
  id: string;
  examId: string;
  studentId: string;
  submittedAt: string;
  status: SubmissionStatus;
  answers: StudentAnswer[];
  questionGrades: QuestionGrade[];
  totalScore: number;
  teacherComment: string;
}

export interface ReportTemplateConfig {
  headerTitle: string;
  subtitlePrefix: string;
  showRank: boolean;
  showBreakdown: boolean;
  showStepNotes: boolean;
  closingNote: string;
}

const EXAMS_KEY = "nextclass_exams_v1";
const SUBMISSIONS_KEY = "nextclass_submissions_v1";
const REPORT_CONFIG_KEY = "nextclass_report_config_v1";
const STORE_KEYS = new Set([EXAMS_KEY, SUBMISSIONS_KEY, REPORT_CONFIG_KEY]);
export const EXAM_SYNC_EVENT = "nextclass:exam-sync";

const MAX_ENCODED_DATA_URL_LENGTH = 350_000;
const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
const SLUG_CHARS = "abcdefghjkmnpqrstuvwxyz23456789";

export const DEFAULT_REPORT_CONFIG: ReportTemplateConfig = {
  headerTitle: "PHIẾU BÁO KẾT QUẢ",
  subtitlePrefix: "",
  showRank: true,
  showBreakdown: true,
  showStepNotes: true,
  closingNote: "",
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toFiniteNumber(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function emitSync() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(EXAM_SYNC_EVENT));
  }
}

function safeWriteJson(key: string, value: unknown): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (err) {
    console.warn(`[examStore] Không lưu được "${key}" vào localStorage (có thể đã đầy bộ nhớ):`, err);
    return false;
  }
}

function normalizeQuestion(raw: unknown, index: number): ExamQuestion | null {
  if (!isPlainObject(raw) || typeof raw.id !== "string" || !raw.id) return null;
  return {
    id: raw.id,
    number: Math.max(1, Math.round(toFiniteNumber(raw.number, index + 1))),
    title: typeof raw.title === "string" ? raw.title : `Câu ${index + 1}`,
    maxScore: Math.max(0, toFiniteNumber(raw.maxScore, 0)),
    sampleSolutionText: typeof raw.sampleSolutionText === "string" ? raw.sampleSolutionText : "",
    sampleSolutionImage:
      typeof raw.sampleSolutionImage === "string" && raw.sampleSolutionImage
        ? raw.sampleSolutionImage
        : undefined,
  };
}

function normalizeExam(raw: unknown): Exam | null {
  if (
    !isPlainObject(raw) ||
    typeof raw.id !== "string" ||
    !raw.id ||
    typeof raw.classId !== "string"
  ) {
    return null;
  }
  const questions = Array.isArray(raw.questions)
    ? raw.questions
        .map((item, idx) => normalizeQuestion(item, idx))
        .filter((item): item is ExamQuestion => item !== null)
    : [];
  return {
    id: raw.id,
    classId: raw.classId,
    title: typeof raw.title === "string" ? raw.title : "Bài kiểm tra",
    slug: typeof raw.slug === "string" && raw.slug ? raw.slug : raw.id,
    isOpen: raw.isOpen !== false,
    createdAt: typeof raw.createdAt === "string" ? raw.createdAt : new Date().toISOString(),
    questions,
  };
}

function normalizeSubmission(raw: unknown): ExamSubmission | null {
  if (
    !isPlainObject(raw) ||
    typeof raw.id !== "string" ||
    !raw.id ||
    typeof raw.examId !== "string" ||
    typeof raw.studentId !== "string"
  ) {
    return null;
  }
  const status: SubmissionStatus =
    raw.status === "ai_graded" || raw.status === "reviewed" ? raw.status : "submitted";
  const answers: StudentAnswer[] = Array.isArray(raw.answers)
    ? raw.answers
        .filter(
          (item): item is Record<string, unknown> =>
            isPlainObject(item) && typeof item.questionId === "string",
        )
        .map((item) => ({
          questionId: String(item.questionId),
          answerText: typeof item.answerText === "string" ? item.answerText : "",
          answerImage:
            typeof item.answerImage === "string" && item.answerImage
              ? item.answerImage
              : undefined,
        }))
    : [];
  const questionGrades: QuestionGrade[] = Array.isArray(raw.questionGrades)
    ? raw.questionGrades
        .filter(
          (item): item is Record<string, unknown> =>
            isPlainObject(item) && typeof item.questionId === "string",
        )
        .map((item) => ({
          questionId: String(item.questionId),
          score: Math.max(0, toFiniteNumber(item.score, 0)),
          maxScore: Math.max(0, toFiniteNumber(item.maxScore, 0)),
          stepFeedback: typeof item.stepFeedback === "string" ? item.stepFeedback : "",
        }))
    : [];
  return {
    id: raw.id,
    examId: raw.examId,
    studentId: raw.studentId,
    submittedAt:
      typeof raw.submittedAt === "string" ? raw.submittedAt : new Date().toISOString(),
    status,
    answers,
    questionGrades,
    totalScore: Math.max(0, toFiniteNumber(raw.totalScore, 0)),
    teacherComment: typeof raw.teacherComment === "string" ? raw.teacherComment : "",
  };
}

function randomSlugCandidate(length: number): string {
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const bytes = new Uint8Array(length);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => SLUG_CHARS[b % SLUG_CHARS.length]).join("");
  }
  let result = "";
  for (let i = 0; i < length; i += 1) {
    result += SLUG_CHARS[Math.floor(Math.random() * SLUG_CHARS.length)];
  }
  return result;
}

export function generateSlug(length = 6, existingSlugs?: Iterable<string>): string {
  const safeLen = Math.max(4, Math.min(16, Math.round(length)));
  const taken = new Set<string>(
    existingSlugs
      ? existingSlugs
      : typeof window !== "undefined"
        ? loadExams().map((item) => item.slug)
        : [],
  );
  for (let attempt = 0; attempt < 24; attempt += 1) {
    const candidate = randomSlugCandidate(attempt < 16 ? safeLen : safeLen + 2);
    if (!taken.has(candidate)) return candidate;
  }
  return `${randomSlugCandidate(safeLen)}${Date.now().toString(36).slice(-3)}`;
}

export function loadExams(): Exam[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(EXAMS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(normalizeExam)
      .filter((item): item is Exam => item !== null);
  } catch {
    return [];
  }
}

export function saveExams(exams: Exam[]): boolean {
  const normalized = exams
    .map(normalizeExam)
    .filter((item): item is Exam => item !== null);
  const ok = safeWriteJson(EXAMS_KEY, normalized);
  if (ok) emitSync();
  return ok;
}

export function loadSubmissions(): ExamSubmission[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SUBMISSIONS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(normalizeSubmission)
      .filter((item): item is ExamSubmission => item !== null);
  } catch {
    return [];
  }
}

export function saveSubmissions(submissions: ExamSubmission[]): boolean {
  const normalized = submissions
    .map(normalizeSubmission)
    .filter((item): item is ExamSubmission => item !== null);
  const ok = safeWriteJson(SUBMISSIONS_KEY, normalized);
  if (ok) emitSync();
  return ok;
}

export function loadReportConfig(): ReportTemplateConfig {
  if (typeof window === "undefined") return DEFAULT_REPORT_CONFIG;
  try {
    const raw = window.localStorage.getItem(REPORT_CONFIG_KEY);
    if (!raw) return DEFAULT_REPORT_CONFIG;
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) return DEFAULT_REPORT_CONFIG;
    return {
      headerTitle:
        typeof parsed.headerTitle === "string" && parsed.headerTitle.trim()
          ? parsed.headerTitle
          : DEFAULT_REPORT_CONFIG.headerTitle,
      subtitlePrefix:
        typeof parsed.subtitlePrefix === "string"
          ? parsed.subtitlePrefix
          : DEFAULT_REPORT_CONFIG.subtitlePrefix,
      showRank:
        typeof parsed.showRank === "boolean" ? parsed.showRank : DEFAULT_REPORT_CONFIG.showRank,
      showBreakdown:
        typeof parsed.showBreakdown === "boolean"
          ? parsed.showBreakdown
          : DEFAULT_REPORT_CONFIG.showBreakdown,
      showStepNotes:
        typeof parsed.showStepNotes === "boolean"
          ? parsed.showStepNotes
          : DEFAULT_REPORT_CONFIG.showStepNotes,
      closingNote:
        typeof parsed.closingNote === "string"
          ? parsed.closingNote
          : DEFAULT_REPORT_CONFIG.closingNote,
    };
  } catch {
    return DEFAULT_REPORT_CONFIG;
  }
}

export function saveReportConfig(config: ReportTemplateConfig): boolean {
  const normalized: ReportTemplateConfig = {
    headerTitle: config.headerTitle.trim() || DEFAULT_REPORT_CONFIG.headerTitle,
    subtitlePrefix: config.subtitlePrefix,
    showRank: Boolean(config.showRank),
    showBreakdown: Boolean(config.showBreakdown),
    showStepNotes: Boolean(config.showStepNotes),
    closingNote: config.closingNote,
  };
  const ok = safeWriteJson(REPORT_CONFIG_KEY, normalized);
  if (ok) emitSync();
  return ok;
}

// Đồng bộ cả trong cùng tab lẫn giữa các tab khác nhau.
export function subscribeExamSync(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || STORE_KEYS.has(event.key)) {
      listener();
    }
  };
  window.addEventListener(EXAM_SYNC_EVENT, listener);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EXAM_SYNC_EVENT, listener);
    window.removeEventListener("storage", onStorage);
  };
}

// Dọn ảnh Base64 & dữ liệu mồ côi khi xóa đề/lớp/học sinh từ classStore hoặc DemoApp.
export function removeExamCascade(examId: string): boolean {
  if (!examId) return false;
  const examsOk = saveExams(loadExams().filter((item) => item.id !== examId));
  const subsOk = saveSubmissions(loadSubmissions().filter((item) => item.examId !== examId));
  return examsOk && subsOk;
}

export function removeClassExamData(classId: string): boolean {
  if (!classId) return false;
  const currentExams = loadExams();
  const removedIds = new Set(
    currentExams.filter((item) => item.classId === classId).map((item) => item.id),
  );
  const examsOk = saveExams(currentExams.filter((item) => item.classId !== classId));
  const subsOk = saveSubmissions(
    loadSubmissions().filter((item) => !removedIds.has(item.examId)),
  );
  return examsOk && subsOk;
}

export function removeSubmissionsForStudent(studentId: string, classId?: string): boolean {
  if (!studentId) return false;
  if (!classId) {
    return saveSubmissions(loadSubmissions().filter((item) => item.studentId !== studentId));
  }
  const classExamIds = new Set(
    loadExams()
      .filter((item) => item.classId === classId)
      .map((item) => item.id),
  );
  return saveSubmissions(
    loadSubmissions().filter(
      (item) => !(item.studentId === studentId && classExamIds.has(item.examId)),
    ),
  );
}

export function compressImageFile(
  file: File,
  maxWidth = 1000,
  quality = 0.72,
  maxHeight = 1280,
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file || file.size === 0) {
      reject(new Error("File ảnh không hợp lệ"));
      return;
    }
    if (file.type && !file.type.startsWith("image/")) {
      reject(new Error("Chỉ hỗ trợ file ảnh"));
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      reject(new Error("Ảnh quá lớn (tối đa 20 MB)"));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        if (!img.width || !img.height) {
          reject(new Error("Không đọc được kích thước ảnh"));
          return;
        }
        const scale = Math.min(1, maxWidth / img.width, maxHeight / img.height);
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Trình duyệt không hỗ trợ nén ảnh"));
          return;
        }
        // Tô nền trắng trước để ảnh PNG nền trong suốt không bị đen khi chuyển JPEG.
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        let encoded = canvas.toDataURL("image/jpeg", quality);
        if (encoded.length > MAX_ENCODED_DATA_URL_LENGTH && quality > 0.55) {
          encoded = canvas.toDataURL("image/jpeg", 0.55);
        }
        resolve(encoded);
      } catch (err) {
        reject(err instanceof Error ? err : new Error("Lỗi nén ảnh"));
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Không đọc được ảnh"));
    };
    img.src = objectUrl;
  });
}
