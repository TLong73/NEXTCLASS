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
export const EXAM_SYNC_EVENT = "nextclass:exam-sync";

export const DEFAULT_REPORT_CONFIG: ReportTemplateConfig = {
  headerTitle: "PHIẾU BÁO KẾT QUẢ",
  subtitlePrefix: "",
  showRank: true,
  showBreakdown: true,
  showStepNotes: true,
  closingNote: "",
};

function emitSync() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(EXAM_SYNC_EVENT));
  }
}

export function generateSlug(length = 6): string {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  let result = "";
  for (let i = 0; i < length; i += 1) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

export function loadExams(): Exam[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(EXAMS_KEY);
    return raw ? (JSON.parse(raw) as Exam[]) : [];
  } catch {
    return [];
  }
}

export function saveExams(exams: Exam[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(EXAMS_KEY, JSON.stringify(exams));
  emitSync();
}

export function loadSubmissions(): ExamSubmission[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SUBMISSIONS_KEY);
    return raw ? (JSON.parse(raw) as ExamSubmission[]) : [];
  } catch {
    return [];
  }
}

export function saveSubmissions(submissions: ExamSubmission[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(SUBMISSIONS_KEY, JSON.stringify(submissions));
  emitSync();
}

export function loadReportConfig(): ReportTemplateConfig {
  if (typeof window === "undefined") return DEFAULT_REPORT_CONFIG;
  try {
    const raw = window.localStorage.getItem(REPORT_CONFIG_KEY);
    return raw ? { ...DEFAULT_REPORT_CONFIG, ...JSON.parse(raw) } : DEFAULT_REPORT_CONFIG;
  } catch {
    return DEFAULT_REPORT_CONFIG;
  }
}

export function saveReportConfig(config: ReportTemplateConfig) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(REPORT_CONFIG_KEY, JSON.stringify(config));
}

export function compressImageFile(file: File, maxWidth = 1200, quality = 0.8): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const width = Math.round(img.width * scale);
        const height = Math.round(img.height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = () => reject(new Error("Không đọc được ảnh"));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error("Lỗi tải file"));
    reader.readAsDataURL(file);
  });
}