"use client";

import { Fragment, useEffect, useMemo, useRef, useState, type ClipboardEvent } from "react";
import {
  Archive,
  ArrowLeft,
  Calculator,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  Eye,
  EyeOff,
  FileText,
  ImageIcon,
  ImagePlus,
  ListChecks,
  Lock,
  Minus,
  MoreHorizontal,
  Plus,
  RotateCcw,
  RotateCw,
  Search,
  Settings2,
  Sparkles,
  Target,
  Trash2,
  Trophy,
  Unlock,
  X,
  ZoomIn,
} from "lucide-react";
import { ScoreReportModal } from "@/components/demo/ScoreReportModal";
import { useSentMarks } from "@/components/demo/StudentPickList";
import type { DemoAttempt, ManualScore } from "@/data/mockDemoData";
import { DEFAULT_COMMENT } from "@/data/mockDemoData";
import { examSlug, localISODate, type StoredExam, type StoredStudent } from "@/lib/classStore";
import {
  EXAM_SYNC_EVENT,
  loadSubmissions,
  saveSubmissions,
  type Exam as ReportExam,
  type ExamSubmission as ReportSubmission,
  type StudentAnswer,
} from "@/lib/examStore";
import { classTitle } from "@/lib/format";
import { gradeSheet, rankFor, type Choice, type Exam, type GradeResult, type SheetAnswers } from "@/lib/grading";

const choices: Choice[] = ["A", "B", "C", "D"];

const QUICK_HOURS = [
  "06", "07", "08", "09", "10", "11",
  "12", "13", "14", "15", "16", "17",
  "18", "19", "20", "21", "22", "23",
];

const QUICK_MINUTES = [
  "00", "05", "10", "15", "20", "25",
  "30", "35", "40", "45", "50", "55",
];

const bands = [
  { label: "8.5 - 10đ", match: (score: number) => score >= 8.5, color: "#10B981", gradFrom: "#34D399", gradTo: "#059669" },
  { label: "7.0 - 8.4đ", match: (score: number) => score >= 7 && score < 8.5, color: "#2563EB", gradFrom: "#60A5FA", gradTo: "#2563EB" },
  { label: "5.0 - 6.9đ", match: (score: number) => score >= 5 && score < 7, color: "#F59E0B", gradFrom: "#FBBF24", gradTo: "#D97706" },
  { label: "Dưới 5đ", match: (score: number) => score < 5, color: "#F43F5E", gradFrom: "#FB7185", gradTo: "#E11D48" },
];

type QuestionGradeItem = {
  questionId: string;
  score: number;
  maxScore?: number;
  feedback?: string;
  stepFeedback?: string;
};

type RawSubmission = ReturnType<typeof loadSubmissions>[number];

export type EssayQuestionItem = {
  id: string;
  maxScore: number;
  sampleSolutionText: string;
  sampleSolutionImages: string[];
};

type ExamExtended = StoredExam & {
  openAt?: string;
  closeAt?: string;
  essay?: EssayQuestionItem[];
};

type AttemptWithEssay = DemoAttempt & {
  essayScore?: number | null;
  essayGrades?: QuestionGradeItem[];
  essayAnswers?: (StudentAnswer & { answerImages?: string[] })[];
};

type GradedRow = {
  student: StoredStudent;
  attempt: AttemptWithEssay | null;
  submission: RawSubmission | null;
  submitted: boolean;
  grade: GradeResult | null;
  essayScore: number | null;
  essayAiDraft: boolean;
  essayPending: boolean;
  totalScore: number | null;
  rank: number | null;
};

type StatusToastState = {
  examId: string;
  title: string;
  prevAccepting: boolean;
  nextAccepting: boolean;
};

function formatScore(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  if (!Number.isFinite(rounded) || Object.is(rounded, -0) || rounded === 0) {
    return "0";
  }
  if (Number.isInteger(rounded)) {
    return String(rounded);
  }
  return rounded.toFixed(2).replace(/\.?0+$/, "").replace(".", ",");
}

function sanitizePastedSolution(raw: string): string {
  return raw
    .normalize("NFC")
    .replace(/[\u200B-\u200D\uFEFF\u00AD\u2060]/g, "")
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "")
    .replace(/[\u00A0\u2000-\u200A\u202F\u205F\u3000]/g, " ")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n");
}

async function compressSolutionImage(file: File, maxDim = 1280, quality = 0.82): Promise<string> {
  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Không đọc được file ảnh."));
    reader.readAsDataURL(file);
  });

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Không tải được ảnh."));
      image.src = rawUrl;
    });

    const ratio = Math.min(1, maxDim / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.width * ratio));
    canvas.height = Math.max(1, Math.round(img.height * ratio));

    const ctx = canvas.getContext("2d");
    if (!ctx) return rawUrl;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", quality);
  } catch {
    return rawUrl;
  }
}

function formatScheduleLabel(isoDateTime?: string) {
  if (!isoDateTime) return "";
  const [datePart, timePart] = isoDateTime.split("T");
  if (!datePart || !timePart) return isoDateTime;
  const [year, month, day] = datePart.split("-");
  return `${timePart.slice(0, 5)} (${day}/${month}/${year})`;
}

function isoToViDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return "";
  return `${d.padStart(2, "0")}/${m.padStart(2, "0")}/${y}`;
}

function viDateToIso(vi: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(vi.trim());
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1900 || year > 2100) return null;
  const check = new Date(year, month - 1, day);
  if (check.getFullYear() !== year || check.getMonth() !== month - 1 || check.getDate() !== day) return null;
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function extractInsertedDigit(prev: string, nextDigits: string): string {
  let i = 0;
  while (i < prev.length && i < nextDigits.length && prev[i] === nextDigits[i]) {
    i++;
  }
  return nextDigits[i] ?? nextDigits.slice(-1);
}

function splitSchedule(isoDateTime: string | undefined, fallbackDate: string) {
  if (!isoDateTime) {
    return { date: fallbackDate, hour: "", minute: "" };
  }
  const [datePart, timePart] = isoDateTime.split("T");
  const [h = "", m = ""] = (timePart || "").split(":");
  return {
    date: datePart || fallbackDate,
    hour: h.slice(0, 2),
    minute: m.slice(0, 2),
  };
}

function resolveEssayScore(
  hasEssay: boolean,
  submitted: boolean,
  attempt: AttemptWithEssay | null,
  submission: RawSubmission | null,
): number | null {
  if (!hasEssay || !submitted) return null;
  if (typeof attempt?.essayScore === "number") {
    return clamp(attempt.essayScore, 10);
  }
  if (
    submission &&
    (submission.status === "reviewed" || submission.status === "ai_graded") &&
    typeof submission.totalScore === "number"
  ) {
    return clamp(submission.totalScore, 10);
  }
  if (attempt?.essayGrades && attempt.essayGrades.length > 0) {
    return clamp(
      attempt.essayGrades.reduce((sum, g) => sum + g.score, 0),
      10,
    );
  }
  if (submission?.questionGrades && submission.questionGrades.length > 0) {
    return clamp(
      submission.questionGrades.reduce((sum, g) => sum + g.score, 0),
      10,
    );
  }
  return null;
}

export function GradePanel({
  classId,
  classLabel,
  subject,
  teacher,
  students,
  exams,
  attempts,
  onSaveExam,
  onDeleteExam,
  onExamAccess,
  onAttempt,
}: {
  classId: string;
  classLabel: string;
  subject: string;
  teacher: string;
  students: StoredStudent[];
  exams: StoredExam[];
  attempts: DemoAttempt[];
  onSaveExam: (exam: StoredExam) => void;
  onDeleteExam?: (examId: string) => void;
  onExamAccess: (examId: string, patch: { accepting?: boolean; reveal?: boolean }) => void;
  onAttempt: (attempt: DemoAttempt) => void;
}) {
  const [examId, setExamId] = useState("");
  const [viewMode, setViewMode] = useState<"archive" | "grading">("archive");
  const [creatorOpen, setCreatorOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<ExamExtended | null>(null);
  const [copiedExamId, setCopiedExamId] = useState<string | null>(null);
  const [slipId, setSlipId] = useState<string | null>(null);
  const [essayDrawerStudentId, setEssayDrawerStudentId] = useState<string | null>(null);
  const [originUrl, setOriginUrl] = useState("");
  const [hoveredBand, setHoveredBand] = useState<string | null>(null);
  const [submissions, setSubmissions] = useState<RawSubmission[]>([]);

  const [archiveQuery, setArchiveQuery] = useState("");
  const [archiveStatus, setArchiveStatus] = useState<"all" | "open" | "closed">("all");
  const [statusMenuId, setStatusMenuId] = useState<string | null>(null);
  const [statusMenuCoords, setStatusMenuCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [menuCoords, setMenuCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletedExamIds, setDeletedExamIds] = useState<string[]>([]);
  const [statusToast, setStatusToast] = useState<StatusToastState | null>(null);

  const actionMenuRef = useRef<HTMLDivElement | null>(null);
  const statusMenuRef = useRef<HTMLDivElement | null>(null);

  const sentMarks = useSentMarks();

  useEffect(() => {
    function syncSubmissions() {
      setSubmissions(loadSubmissions());
    }
    syncSubmissions();
    window.addEventListener("storage", syncSubmissions);
    window.addEventListener(EXAM_SYNC_EVENT, syncSubmissions);
    return () => {
      window.removeEventListener("storage", syncSubmissions);
      window.removeEventListener(EXAM_SYNC_EVENT, syncSubmissions);
    };
  }, []);

  const visibleExams = useMemo(
    () => exams.filter((item) => !deletedExamIds.includes(item.id)),
    [exams, deletedExamIds],
  );

  const exam = (visibleExams.find((item) => item.id === examId) ?? visibleExams[0] ?? null) as ExamExtended | null;

  useEffect(() => {
    setOriginUrl(window.location.origin);
  }, []);

  useEffect(() => {
    if (!statusToast) return;
    const timer = window.setTimeout(() => {
      setStatusToast(null);
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [statusToast]);

  useEffect(() => {
    if (!openMenuId && !statusMenuId) return;
    function handleOutsideClick(event: MouseEvent) {
      const target = event.target as HTMLElement;
      if (
        openMenuId &&
        !actionMenuRef.current?.contains(target) &&
        !target.closest("[data-exam-menu-trigger='true']")
      ) {
        setOpenMenuId(null);
        setConfirmDeleteId(null);
      }
      if (
        statusMenuId &&
        !statusMenuRef.current?.contains(target) &&
        !target.closest("[data-status-menu-trigger='true']")
      ) {
        setStatusMenuId(null);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [openMenuId, statusMenuId]);

  const paper = exam ? paperOf(exam) : null;
  const hasObjective = Boolean(
    exam && (exam.part1.length > 0 || exam.part2.length > 0 || exam.part3.length > 0),
  );
  const hasEssay = Boolean(exam && (exam.essay?.length ?? 0) > 0);

  const classAttempts = attempts.filter((item) => item.examId === exam?.id);
  const classSubmissions = submissions.filter((item) => item.examId === exam?.id);

  const rows: GradedRow[] = useMemo(() => {
    if (!paper || !exam) return [];
    const baseRows = students.map((student) => {
      const attempt = (classAttempts.find((item) => item.studentId === student.id) ??
        null) as AttemptWithEssay | null;
      const submission = classSubmissions.find((item) => item.studentId === student.id) ?? null;
      const submitted = Boolean(attempt || submission);

      const grade =
        attempt && hasObjective
          ? scoreAttempt(attempt, paper)
          : submitted
            ? { part1: 0, part2: 0, part3: 0, total: 0, questions: [] }
            : null;

      const essayScore = resolveEssayScore(hasEssay, submitted, attempt, submission);
      const essayPending = hasEssay && submitted && essayScore === null;
      const essayAiDraft =
        hasEssay &&
        submitted &&
        essayScore !== null &&
        submission?.status === "ai_graded" &&
        typeof attempt?.essayScore !== "number";

      let totalScore: number | null = null;
      if (submitted) {
        const objectiveVal = grade?.total ?? 0;
        totalScore = clamp(objectiveVal + (essayScore ?? 0), 10);
      }

      return {
        student,
        attempt,
        submission,
        submitted,
        grade,
        essayScore,
        essayAiDraft,
        essayPending,
        totalScore,
        rank: null as number | null,
      };
    });

    const submittedTotals = baseRows
      .filter((r) => r.submitted && r.totalScore !== null)
      .map((r) => r.totalScore ?? 0);

    return baseRows.map((row) => ({
      ...row,
      rank:
        row.submitted && row.totalScore !== null
          ? rankFor(submittedTotals, row.totalScore)
          : null,
    }));
  }, [students, classAttempts, classSubmissions, paper, exam, hasObjective, hasEssay]);

  const submittedRows = rows.filter((row) => row.submitted && row.totalScore !== null);

  const totals = submittedRows.map((row) => row.totalScore ?? 0);
  const average = totals.length ? totals.reduce((sum, value) => sum + value, 0) / totals.length : 0;
  const highest = totals.length ? Math.max(...totals) : 0;
  const fromEight = totals.filter((score) => score >= 8).length;
  const rate = totals.length ? Math.round((fromEight / totals.length) * 100) : 0;
  const counts = bands.map((band) => {
    const count = totals.filter(band.match).length;
    const percent = totals.length ? Math.round((count / totals.length) * 100) : 0;
    return { ...band, count, percent };
  });

  const visibleParts = useMemo(() => {
    if (!exam) return [];
    const list: { key: keyof ManualScore; label: string; max: number }[] = [];
    if (exam.part1.length > 0) list.push({ key: "part1", label: "Trắc nghiệm", max: 3 });
    if (exam.part2.length > 0) list.push({ key: "part2", label: "Đúng / Sai", max: 4 });
    if (exam.part3.length > 0) list.push({ key: "part3", label: "Trả lời ngắn", max: 3 });
    return list;
  }, [exam]);

  const archiveItems = useMemo(() => {
    const q = archiveQuery.trim().toLowerCase();
    return visibleExams
      .map((rawItem) => {
        const item = rawItem as ExamExtended;
        const itemPaper = paperOf(item);
        const itemHasEssay = (item.essay?.length ?? 0) > 0;
        const itemHasObj =
          item.part1.length > 0 || item.part2.length > 0 || item.part3.length > 0;
        const itemAttempts = attempts.filter((a) => a.examId === item.id);
        const itemSubs = submissions.filter((s) => s.examId === item.id);

        const submittedStudents = students.filter(
          (s) =>
            itemAttempts.some((a) => a.studentId === s.id) ||
            itemSubs.some((sub) => sub.studentId === s.id),
        );

        const itemScores = submittedStudents.map((s) => {
          const att = (itemAttempts.find((a) => a.studentId === s.id) ??
            null) as AttemptWithEssay | null;
          const sub = itemSubs.find((x) => x.studentId === s.id) ?? null;
          const objScore = att && itemHasObj ? scoreAttempt(att, itemPaper).total : 0;
          const essScore = resolveEssayScore(itemHasEssay, true, att, sub) ?? 0;
          return clamp(objScore + essScore, 10);
        });

        const avgScore =
          itemScores.length > 0
            ? itemScores.reduce((sum, val) => sum + val, 0) / itemScores.length
            : null;
        return {
          exam: item,
          submittedCount: submittedStudents.length,
          avgScore,
        };
      })
      .filter(({ exam: item }) => {
        if (q && !item.title.toLowerCase().includes(q)) return false;
        if (archiveStatus === "open" && item.accepting === false) return false;
        if (archiveStatus === "closed" && item.accepting !== false) return false;
        return true;
      })
      .sort((a, b) => {
        const aClosed = a.exam.accepting === false ? 1 : 0;
        const bClosed = b.exam.accepting === false ? 1 : 0;
        return aClosed - bClosed;
      });
  }, [visibleExams, attempts, submissions, students, archiveQuery, archiveStatus]);

  const closedCount = useMemo(
    () => archiveItems.filter((entry) => entry.exam.accepting === false).length,
    [archiveItems],
  );

  const firstClosedIndex = useMemo(
    () => archiveItems.findIndex((entry) => entry.exam.accepting === false),
    [archiveItems],
  );

  const activeMenuExam = useMemo(
    () => (openMenuId ? (visibleExams.find((item) => item.id === openMenuId) as ExamExtended | undefined) ?? null : null),
    [openMenuId, visibleExams],
  );

  const activeStatusExam = useMemo(
    () =>
      statusMenuId ? (visibleExams.find((item) => item.id === statusMenuId) as ExamExtended | undefined) ?? null : null,
    [statusMenuId, visibleExams],
  );

  async function copyLinkFor(target: StoredExam) {
    const base = originUrl || window.location.origin;
    const url = `${base}/thi/${examSlug(target)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedExamId(target.id);
      window.setTimeout(() => {
        setCopiedExamId((prev) => (prev === target.id ? null : prev));
      }, 3000);
    } catch {
      setCopiedExamId(null);
    }
  }

  function applyExamStatus(target: ExamExtended, nextAccepting: boolean) {
    const prevAccepting = target.accepting !== false;
    setStatusMenuId(null);
    if (prevAccepting === nextAccepting) return;

    onExamAccess(target.id, { accepting: nextAccepting });
    setStatusToast({
      examId: target.id,
      title: target.title,
      prevAccepting,
      nextAccepting,
    });
  }

  function handleUndoStatus() {
    if (!statusToast) return;
    onExamAccess(statusToast.examId, { accepting: statusToast.prevAccepting });
    setStatusToast(null);
  }

  function handleDeleteExam(targetId: string) {
    setDeletedExamIds((prev) => (prev.includes(targetId) ? prev : [...prev, targetId]));
    if (examId === targetId) setExamId("");
    setConfirmDeleteId(null);
    setOpenMenuId(null);
    onDeleteExam?.(targetId);
  }

  function toggleStatusMenu(targetId: string, triggerEl: HTMLButtonElement) {
    if (statusMenuId === targetId) {
      setStatusMenuId(null);
      return;
    }
    const rect = triggerEl.getBoundingClientRect();
    const menuWidth = 156;
    const menuHeight = 88;
    const maxLeft = Math.max(12, window.innerWidth - menuWidth - 12);
    const left = Math.min(Math.max(12, rect.left), maxLeft);
    const spaceBelow = window.innerHeight - rect.bottom;
    const top =
      spaceBelow < menuHeight + 12 && rect.top > menuHeight + 12
        ? rect.top - menuHeight - 6
        : rect.bottom + 6;
    setStatusMenuCoords({ top, left });
    setOpenMenuId(null);
    setConfirmDeleteId(null);
    setStatusMenuId(targetId);
  }

  function toggleRowMenu(targetId: string, triggerEl: HTMLButtonElement) {
    if (openMenuId === targetId) {
      setOpenMenuId(null);
      setConfirmDeleteId(null);
      return;
    }
    const rect = triggerEl.getBoundingClientRect();
    const menuWidth = 176;
    const menuHeight = 104;
    const maxLeft = Math.max(12, window.innerWidth - menuWidth - 12);
    const left = Math.min(Math.max(12, rect.right - menuWidth), maxLeft);
    const spaceBelow = window.innerHeight - rect.bottom;
    const top =
      spaceBelow < menuHeight + 12 && rect.top > menuHeight + 12
        ? rect.top - menuHeight - 6
        : rect.bottom + 6;
    setMenuCoords({ top, left });
    setStatusMenuId(null);
    setConfirmDeleteId(null);
    setOpenMenuId(targetId);
  }

  function handleSaveEssayGrade(
    student: StoredStudent,
    questionGrades: QuestionGradeItem[],
    totalEssay: number,
    comment: string,
    goNext: boolean,
  ) {
    if (!exam || !paper) return;
    const targetRow = rows.find((r) => r.student.id === student.id);

    const formattedGrades: ReportSubmission["questionGrades"] = questionGrades.map((item) => {
      const qMax = exam.essay?.find((eq) => eq.id === item.questionId)?.maxScore ?? item.maxScore ?? 10;
      const feedbackText = item.stepFeedback ?? item.feedback ?? "";
      return {
        questionId: item.questionId,
        score: item.score,
        maxScore: qMax,
        stepFeedback: feedbackText,
      };
    });

    const allSubs = loadSubmissions();
    const existingIdx = allSubs.findIndex(
      (s) => s.examId === exam.id && s.studentId === student.id,
    );

    const updatedSub: RawSubmission =
      existingIdx >= 0
        ? {
            ...allSubs[existingIdx],
            status: "reviewed",
            questionGrades: formattedGrades,
            totalScore: totalEssay,
            teacherComment: comment,
          }
        : {
            id: `sub_${Date.now().toString(36)}`,
            examId: exam.id,
            studentId: student.id,
            submittedAt: new Date().toISOString(),
            status: "reviewed",
            answers: targetRow?.attempt?.essayAnswers ?? [],
            questionGrades: formattedGrades,
            totalScore: totalEssay,
            teacherComment: comment,
          };

    const nextSubs =
      existingIdx >= 0
        ? allSubs.map((s, i) => (i === existingIdx ? updatedSub : s))
        : [...allSubs, updatedSub];

    saveSubmissions(nextSubs);
    setSubmissions(nextSubs);
    window.dispatchEvent(new Event(EXAM_SYNC_EVENT));

    const prevAttempt = targetRow?.attempt ?? null;
    const sheet = prevAttempt ? fitSheet(prevAttempt, paper) : blankSheet(paper);
    const nextAttempt: AttemptWithEssay = {
      id: prevAttempt?.id ?? `${exam.id}:${student.id}`,
      classId: exam.classId,
      examId: exam.id,
      studentId: student.id,
      studentName: student.name,
      source: prevAttempt?.source ?? "live",
      comment: comment || prevAttempt?.comment,
      manual: prevAttempt?.manual ?? null,
      ...sheet,
      ...(prevAttempt?.essayAnswers ? { essayAnswers: prevAttempt.essayAnswers } : {}),
      essayScore: totalEssay,
      essayGrades: formattedGrades,
    };

    onAttempt(nextAttempt as DemoAttempt);

    if (goNext) {
      const nextReview = rows.find(
        (r) =>
          r.student.id !== student.id &&
          r.submitted &&
          (r.essayPending || r.essayAiDraft),
      );
      const currentIdx = rows.findIndex((r) => r.student.id === student.id);
      const nextSubmitted = rows.find((r, idx) => idx > currentIdx && r.submitted);
      const nextTarget = nextReview ?? nextSubmitted ?? null;
      if (nextTarget) {
        setEssayDrawerStudentId(nextTarget.student.id);
        return;
      }
    }

    setEssayDrawerStudentId(null);
  }

  return (
    <section className="mx-auto w-full max-w-6xl space-y-4 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {viewMode === "archive" ? (
          <div className="inline-flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
              <Archive className="h-4 w-4" />
            </span>
            <h2 className="font-heading text-base font-extrabold text-[#0F172A]">
              Kho bài ({visibleExams.length})
            </h2>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setViewMode("archive")}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#334155] transition hover:border-[#2563EB] hover:text-[#2563EB]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Kho bài ({visibleExams.length})</span>
          </button>
        )}

        {viewMode === "archive" ? (
          <button
            type="button"
            onClick={() => {
              setEditingExam(null);
              setCreatorOpen(true);
            }}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 text-sm font-semibold text-white hover:bg-[#1D4ED8]"
          >
            <Plus className="h-4 w-4" />
            Tạo phiếu trả lời
          </button>
        ) : null}
      </div>

      {viewMode === "archive" ? (
        <div className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-4">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_168px]">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="text"
                value={archiveQuery}
                onChange={(e) => setArchiveQuery(e.target.value)}
                placeholder="Tìm theo tên phiếu trả lời..."
                className="h-9 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pr-8 pl-9 text-xs font-medium text-[#0F172A] outline-none focus:border-[#2563EB] focus:bg-white"
              />
              {archiveQuery ? (
                <button
                  type="button"
                  aria-label="Xóa tìm kiếm"
                  onClick={() => setArchiveQuery("")}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-[#94A3B8] hover:text-[#0F172A]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>

            <div className="relative">
              <select
                aria-label="Lọc theo trạng thái"
                value={archiveStatus}
                onChange={(e) => setArchiveStatus(e.target.value as "all" | "open" | "closed")}
                className="h-9 w-full cursor-pointer appearance-none rounded-xl border border-[#E2E8F0] bg-white pr-8 pl-3 text-xs font-medium text-[#334155] outline-none focus:border-[#2563EB]"
              >
                <option value="all">Mọi trạng thái</option>
                <option value="open">Đang mở</option>
                <option value="closed">Kết thúc</option>
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
            </div>
          </div>

          {archiveItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#CBD5E1] py-10 text-center text-xs font-medium text-[#64748B]">
              {visibleExams.length === 0 ? "Chưa có phiếu trả lời" : "Không tìm thấy phiếu trả lời"}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
              <table className="w-full min-w-[640px] border-collapse text-left text-xs lg:table-fixed">
                <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]">
                  <tr className="h-10">
                    <th className="px-3.5 font-semibold">Tên phiếu trả lời</th>
                    <th className="w-36 px-3.5 font-semibold">Trạng thái</th>
                    <th className="w-36 px-3.5 font-semibold">Đã nộp</th>
                    <th className="w-24 px-3.5 font-semibold">ĐTB</th>
                    <th className="w-44 px-3.5 text-right font-semibold">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {archiveItems.map(({ exam: item, submittedCount, avgScore }, index) => {
                    const isClosed = item.accepting === false;
                    const isCopied = copiedExamId === item.id;
                    const isMenuOpen = openMenuId === item.id;
                    const isStatusOpen = statusMenuId === item.id;
                    const totalStudents = students.length;
                    const submitPercent =
                      totalStudents > 0 ? Math.min(100, Math.round((submittedCount / totalStudents) * 100)) : 0;
                    const isFullSubmitted = totalStudents > 0 && submittedCount >= totalStudents;
                    const showClosedDivider = index === firstClosedIndex && closedCount > 0;

                    const openGrading = () => {
                      setExamId(item.id);
                      setViewMode("grading");
                    };

                    return (
                      <Fragment key={item.id}>
                        {showClosedDivider ? (
                          <tr className="border-y border-[#E2E8F0] bg-[#F8FAFC]">
                            <td
                              colSpan={5}
                              className="px-3.5 py-2 text-[11px] font-bold tracking-wide text-[#64748B] uppercase"
                            >
                              Đã kết thúc ({closedCount})
                            </td>
                          </tr>
                        ) : null}

                        <tr
                          role="button"
                          tabIndex={0}
                          onClick={openGrading}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              openGrading();
                            }
                          }}
                          className={`cursor-pointer border-b border-[#E2E8F0] last:border-0 transition ${
                            isClosed
                              ? "bg-[#FAFAFA]/70 hover:bg-[#F1F5F9]/75"
                              : "bg-white hover:bg-[#EFF6FF]/55"
                          }`}
                        >
                          <td className="px-3.5 py-3">
                            <div className="flex flex-col gap-0.5 pr-2">
                              <span
                                className={`font-heading text-sm leading-snug ${
                                  isClosed ? "font-semibold text-[#64748B]" : "font-bold text-[#0F172A]"
                                }`}
                              >
                                {item.title}
                              </span>
                              <span className="text-[11px] font-medium text-[#94A3B8] tabular-nums">
                                {formatViDate(item.date)}
                              </span>
                            </div>
                          </td>

                          <td className="px-3.5 py-3">
                            <button
                              type="button"
                              aria-haspopup="menu"
                              aria-expanded={isStatusOpen}
                              data-status-menu-trigger="true"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleStatusMenu(item.id, e.currentTarget);
                              }}
                              className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                                isClosed
                                  ? "bg-[#FEF2F2] text-[#B91C1C] hover:bg-[#FEE2E2]"
                                  : "bg-[#ECFDF5] text-[#15803D] hover:bg-[#D1FAE5]"
                              }`}
                            >
                              {isClosed ? (
                                <>
                                  <Lock className="h-3 w-3" />
                                  <span>Kết thúc</span>
                                  <ChevronDown className="h-3 w-3 opacity-75" />
                                </>
                              ) : (
                                <>
                                  <Unlock className="h-3 w-3" />
                                  <span>Đang mở</span>
                                  <ChevronDown className="h-3 w-3 opacity-75" />
                                </>
                              )}
                            </button>
                          </td>

                          <td className="px-3.5 py-3">
                            <div className="w-24">
                              <span
                                className={`block font-semibold tabular-nums ${
                                  isClosed ? "text-[#64748B]" : "text-[#0F172A]"
                                }`}
                              >
                                {submittedCount}/{totalStudents} HS
                              </span>
                              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                                <div
                                  className="h-full rounded-full transition-all duration-300"
                                  style={{
                                    width: `${submitPercent}%`,
                                    backgroundColor: isFullSubmitted
                                      ? "#15803D"
                                      : submittedCount > 0
                                        ? "#2563EB"
                                        : "transparent",
                                  }}
                                />
                              </div>
                            </div>
                          </td>

                          <td className="px-3.5 py-3">
                            <span
                              className={`font-heading text-sm font-bold tabular-nums ${
                                avgScore == null
                                  ? "text-[#94A3B8]"
                                  : isClosed
                                    ? "text-[#64748B]"
                                    : "text-[#0F172A]"
                              }`}
                            >
                              {avgScore != null ? formatScore(avgScore) : "—"}
                            </span>
                          </td>

                          <td className="px-3.5 py-3">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void copyLinkFor(item);
                                }}
                                className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition ${
                                  isCopied
                                    ? "border-[#86EFAC] bg-[#ECFDF5] text-[#15803D]"
                                    : isClosed
                                      ? "border-[#E2E8F0] bg-[#F8FAFC] text-[#94A3B8] hover:border-[#CBD5E1] hover:text-[#475569]"
                                      : "border-[#CBD5E1] bg-white text-[#334155] hover:border-[#2563EB] hover:text-[#2563EB]"
                                }`}
                              >
                                {isCopied ? (
                                  <Check className="h-3.5 w-3.5 text-[#15803D]" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                                <span>{isCopied ? "Đã copy" : "Copy link"}</span>
                              </button>

                              <button
                                type="button"
                                aria-label="Thao tác khác"
                                aria-expanded={isMenuOpen}
                                data-exam-menu-trigger="true"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleRowMenu(item.id, e.currentTarget);
                                }}
                                className={`grid h-8 w-8 cursor-pointer place-items-center rounded-lg border transition ${
                                  isMenuOpen
                                    ? "border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]"
                                    : "border-[#E2E8F0] bg-white text-[#475569] hover:border-[#CBD5E1] hover:text-[#0F172A]"
                                }`}
                              >
                                <MoreHorizontal className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {activeStatusExam ? (
            <div
              ref={statusMenuRef}
              role="menu"
              style={{ top: statusMenuCoords.top, left: statusMenuCoords.left }}
              onClick={(e) => e.stopPropagation()}
              className="fixed z-50 w-40 rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-lg"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => applyExamStatus(activeStatusExam, true)}
                className="flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-[#15803D] hover:bg-[#ECFDF5]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Unlock className="h-3.5 w-3.5" />
                  <span>Đang mở</span>
                </span>
                {activeStatusExam.accepting !== false ? <Check className="h-3.5 w-3.5" /> : null}
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => applyExamStatus(activeStatusExam, false)}
                className="mt-0.5 flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-[#B91C1C] hover:bg-[#FEF2F2]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5" />
                  <span>Kết thúc</span>
                </span>
                {activeStatusExam.accepting === false ? <Check className="h-3.5 w-3.5" /> : null}
              </button>
            </div>
          ) : null}

          {activeMenuExam ? (
            <div
              ref={actionMenuRef}
              style={{ top: menuCoords.top, left: menuCoords.left }}
              onClick={(e) => e.stopPropagation()}
              className="fixed z-50 w-44 rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-lg"
            >
              <button
                type="button"
                onClick={() => {
                  const target = activeMenuExam;
                  setOpenMenuId(null);
                  setConfirmDeleteId(null);
                  setEditingExam(target);
                  setCreatorOpen(true);
                }}
                className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC] hover:text-[#2563EB]"
              >
                <Settings2 className="h-3.5 w-3.5" />
                <span>Sửa phiếu</span>
              </button>

              <div className="my-1 border-t border-[#F1F5F9]" />

              {confirmDeleteId === activeMenuExam.id ? (
                <div className="space-y-1.5 rounded-lg bg-[#FEF2F2] p-2">
                  <p className="text-[11px] font-semibold text-[#991B1B]">Xóa phiếu này?</p>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleDeleteExam(activeMenuExam.id)}
                      className="h-7 flex-1 cursor-pointer rounded-md bg-[#DC2626] px-2 text-[11px] font-semibold text-white hover:bg-[#B91C1C]"
                    >
                      Xóa
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="h-7 flex-1 cursor-pointer rounded-md border border-[#E2E8F0] bg-white px-2 text-[11px] font-medium text-[#64748B]"
                    >
                      Hủy
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(activeMenuExam.id)}
                  className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-[#DC2626] hover:bg-[#FEF2F2]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Xóa phiếu</span>
                </button>
              )}
            </div>
          ) : null}
        </div>
      ) : null}

      {statusToast ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 bottom-4 z-50 flex items-center gap-3 rounded-xl border border-[#1E293B] bg-[#0F172A] px-3.5 py-2.5 text-xs text-white shadow-lg"
        >
          <span className="max-w-[260px] truncate font-medium">
            {statusToast.nextAccepting
              ? `Đã mở lại phiếu "${statusToast.title}"`
              : `Đã kết thúc phiếu "${statusToast.title}"`}
          </span>
          <button
            type="button"
            onClick={handleUndoStatus}
            className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-white/15 px-2.5 text-xs font-semibold text-white transition hover:bg-white/25"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Hoàn tác</span>
          </button>
          <button
            type="button"
            aria-label="Đóng thông báo"
            onClick={() => setStatusToast(null)}
            className="cursor-pointer text-[#94A3B8] hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      {viewMode === "grading" && !exam ? (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white px-4 py-10 text-center">
          <p className="font-heading text-sm font-bold text-[#0F172A]">Chưa có phiếu trả lời</p>
        </div>
      ) : null}

      {viewMode === "grading" && exam ? (
        <div className="flex flex-col gap-3 rounded-xl border border-[#E2E8F0] bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-heading truncate text-base font-extrabold text-[#0F172A]">
                {exam.title}
              </h3>
              <span className="rounded-lg bg-[#F1F5F9] px-2 py-0.5 text-xs font-semibold text-[#475569]">
                {formatViDate(exam.date)}
              </span>
            </div>

            {exam.openAt || exam.closeAt ? (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {exam.openAt ? (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-[#F8FAFC] px-2.5 py-1 font-medium text-[#334155]">
                    <Clock className="h-3.5 w-3.5 text-[#2563EB]" />
                    Thời gian mở: <strong className="text-[#0F172A]">{formatScheduleLabel(exam.openAt)}</strong>
                  </span>
                ) : null}
                {exam.closeAt ? (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-[#F8FAFC] px-2.5 py-1 font-medium text-[#334155]">
                    <Clock className="h-3.5 w-3.5 text-[#B45309]" />
                    Thời gian đóng: <strong className="text-[#0F172A]">{formatScheduleLabel(exam.closeAt)}</strong>
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>

          <button
            type="button"
            aria-pressed={exam.reveal === true}
            onClick={() => onExamAccess(exam.id, { reveal: exam.reveal !== true })}
            className={`inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
              exam.reveal
                ? "border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]"
                : "border-[#E2E8F0] bg-white text-[#334155] hover:border-[#2563EB] hover:text-[#2563EB]"
            }`}
          >
            {exam.reveal ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            {exam.reveal ? "Đang cho xem đáp án" : "Cho xem đáp án"}
          </button>
        </div>
      ) : null}

      {viewMode === "grading" && exam && paper ? (
        <>
          <div className="grid gap-3 lg:grid-cols-[minmax(0,1.45fr)_minmax(18rem,1fr)]">
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
              <div className="flex items-center justify-between">
                <h3 className="font-heading text-sm font-bold text-[#0F172A]">Phổ điểm</h3>
                <span className="text-xs font-semibold text-[#64748B] tabular-nums">
                  {totals.length}/{students.length} HS
                </span>
              </div>
              <ScorePieChart
                bands={counts}
                totalGraded={totals.length}
                hoveredBand={hoveredBand}
                onHoverBand={setHoveredBand}
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5 lg:grid-cols-1">
              <ScoreStat
                icon={Calculator}
                iconBg="#EFF6FF"
                iconColor="#2563EB"
                label="Điểm trung bình"
                value={totals.length ? formatScore(average) : "—"}
                tone="#2563EB"
              />
              <ScoreStat
                icon={Trophy}
                iconBg="#FEF3C7"
                iconColor="#B45309"
                label="Điểm cao nhất"
                value={totals.length ? formatScore(highest) : "—"}
                tone="#B45309"
              />
              <ScoreStat
                icon={Target}
                iconBg="#DCFCE7"
                iconColor="#15803D"
                label="Tỷ lệ đạt từ 8.0đ"
                value={totals.length ? `${rate}%` : "—"}
                tone="#15803D"
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white">
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <thead className="border-b border-[#E2E8F0] text-xs text-[#64748B]">
                <tr className="h-10">
                  <th className="w-12 px-3 font-medium">STT</th>
                  <th className="w-16 px-3 font-medium">Hạng</th>
                  <th className="px-3 font-medium">Học sinh</th>
                  {visibleParts.map((part) => (
                    <th key={part.key} className="px-3 font-medium">
                      {part.label}
                    </th>
                  ))}
                  {hasEssay ? <th className="px-3 font-medium">Tự luận</th> : null}
                  <th className="px-3 font-medium">Tổng</th>
                  <th className="px-3 text-right font-medium">Phiếu</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5 + visibleParts.length + (hasEssay ? 1 : 0)}
                      className="px-3 py-6 text-center text-xs text-[#64748B]"
                    >
                      Lớp chưa có học sinh. Thêm học sinh ở Danh sách lớp.
                    </td>
                  </tr>
                ) : (
                  rows.map((row, index) => (
                    <tr
                      key={row.student.id}
                      className="border-b border-[#E2E8F0] last:border-0 hover:bg-[#F8FAFC]/70"
                    >
                      <td className="px-3 py-2.5 text-xs text-[#64748B] tabular-nums">
                        {index + 1}
                      </td>

                      <td className="px-3 py-2.5 text-xs font-bold tabular-nums">
                        {row.submitted && row.rank ? (
                          <span
                            className={`inline-flex h-6 min-w-6 items-center justify-center rounded-md px-1.5 ${
                              row.rank === 1
                                ? "bg-[#FEF3C7] text-[#B45309]"
                                : row.rank <= 3
                                  ? "bg-[#EFF6FF] text-[#2563EB]"
                                  : "bg-[#F1F5F9] text-[#475569]"
                            }`}
                          >
                            #{row.rank}
                          </span>
                        ) : (
                          <span className="text-[#94A3B8]">—</span>
                        )}
                      </td>

                      <td className="px-3 py-2.5 font-medium">
                        <span className="inline-flex flex-wrap items-center gap-2">
                          <span>{row.student.name}</span>
                          {exam && sentMarks.sent[`grade:${exam.id}:${row.student.id}`] ? (
                            <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[11px] font-semibold text-[#15803D]">
                              Đã gửi
                            </span>
                          ) : null}
                        </span>
                      </td>

                      {visibleParts.map((part) => (
                        <td key={part.key} className="px-3 py-2.5">
                          <PartField
                            key={`${row.student.id}-${part.key}-${row.grade?.[part.key] ?? "empty"}`}
                            value={row.grade?.[part.key] ?? null}
                            max={part.max}
                            onCommit={(value) =>
                              onAttempt(
                                withManual(
                                  exam,
                                  row.student,
                                  row.attempt,
                                  row.grade,
                                  part.key,
                                  value,
                                  paper,
                                ),
                              )
                            }
                          />
                        </td>
                      ))}

                      {hasEssay ? (
                        <td className="px-3 py-2.5">
                          {!row.submitted ? (
                            <span className="text-xs text-[#94A3B8]">—</span>
                          ) : row.essayPending ? (
                            <button
                              type="button"
                              onClick={() => setEssayDrawerStudentId(row.student.id)}
                              className="inline-flex h-8 cursor-pointer items-center rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-2.5 text-xs font-bold text-[#B45309] transition hover:border-[#F59E0B] hover:bg-[#FEF3C7]"
                            >
                              Chờ chấm
                            </button>
                          ) : row.essayAiDraft ? (
                            <button
                              type="button"
                              onClick={() => setEssayDrawerStudentId(row.student.id)}
                              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border border-[#A5F3FC] bg-[#ECFEFF] px-2.5 text-xs font-bold text-[#0E7490] tabular-nums transition hover:border-[#06B6D4]"
                            >
                              <Sparkles className="h-3 w-3 text-[#06B6D4]" />
                              <span>{formatScore(row.essayScore ?? 0)}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setEssayDrawerStudentId(row.student.id)}
                              className="inline-flex h-8 w-16 cursor-pointer items-center justify-center rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/60 px-2 text-sm font-bold text-[#1D4ED8] tabular-nums transition hover:border-[#2563EB]"
                            >
                              {formatScore(row.essayScore ?? 0)}
                            </button>
                          )}
                        </td>
                      ) : null}

                      <td className="px-3 py-2.5 font-heading font-bold tabular-nums">
                        {row.submitted && row.totalScore !== null
                          ? formatScore(row.totalScore)
                          : "—"}
                      </td>

                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => setSlipId(row.student.id)}
                          className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border border-[#2563EB] px-2.5 text-xs font-semibold text-[#2563EB] transition hover:bg-[#EFF6FF]"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          Phiếu báo điểm
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      ) : null}

      {creatorOpen ? (
        <ExamModal
          classId={classId}
          initialExam={editingExam}
          onClose={() => {
            setCreatorOpen(false);
            setEditingExam(null);
          }}
          onSave={(next) => {
            onSaveExam(next);
            setExamId(next.id);
            setCreatorOpen(false);
            setEditingExam(null);
          }}
        />
      ) : null}

      {essayDrawerStudentId && exam ? (
        <EssayGradingDrawer
          classLabel={classLabel}
          exam={exam}
          rows={rows}
          studentId={essayDrawerStudentId}
          onClose={() => setEssayDrawerStudentId(null)}
          onSaveGrade={handleSaveEssayGrade}
        />
      ) : null}

      {slipId && exam && paper
        ? (() => {
            const currentIndex = rows.findIndex((item) => item.student.id === slipId);
            const activeRow = currentIndex >= 0 ? rows[currentIndex] : rows[0];
            if (!activeRow) return null;

            const modalQuestions: ReportExam["questions"] = [];
            const modalGrades: ReportSubmission["questionGrades"] = [];

            if (exam.part1.length > 0) {
              modalQuestions.push({
                id: "part1",
                number: modalQuestions.length + 1,
                title: "Trắc nghiệm A/B/C/D",
                maxScore: 3,
                sampleSolutionText: "",
              });
              modalGrades.push({
                questionId: "part1",
                score: activeRow.grade?.part1 ?? 0,
                maxScore: 3,
                stepFeedback: "",
              });
            }
            if (exam.part2.length > 0) {
              modalQuestions.push({
                id: "part2",
                number: modalQuestions.length + 1,
                title: "Đúng / Sai",
                maxScore: 4,
                sampleSolutionText: "",
              });
              modalGrades.push({
                questionId: "part2",
                score: activeRow.grade?.part2 ?? 0,
                maxScore: 4,
                stepFeedback: "",
              });
            }
            if (exam.part3.length > 0) {
              modalQuestions.push({
                id: "part3",
                number: modalQuestions.length + 1,
                title: "Trả lời ngắn",
                maxScore: 3,
                sampleSolutionText: "",
              });
              modalGrades.push({
                questionId: "part3",
                score: activeRow.grade?.part3 ?? 0,
                maxScore: 3,
                stepFeedback: "",
              });
            }
            (exam.essay ?? []).forEach((eq, idx) => {
              const existingEssayGrades: QuestionGradeItem[] =
                activeRow.attempt?.essayGrades ?? activeRow.submission?.questionGrades ?? [];
              const found = existingEssayGrades.find((g) => g.questionId === eq.id);
              modalQuestions.push({
                id: eq.id,
                number: modalQuestions.length + 1,
                title: `Tự luận câu ${idx + 1}`,
                maxScore: eq.maxScore,
                sampleSolutionText: eq.sampleSolutionText ?? "",
              });
              modalGrades.push({
                questionId: eq.id,
                score: found?.score ?? 0,
                maxScore: eq.maxScore,
                stepFeedback: found?.stepFeedback ?? found?.feedback ?? "",
              });
            });

            const mappedExam = {
              id: exam.id,
              classId: exam.classId,
              title: exam.title,
              date: exam.date,
              questions: modalQuestions,
            } as unknown as ReportExam;

            const mappedSubmission = {
              id: activeRow.submission?.id ?? `${exam.id}:${activeRow.student.id}`,
              examId: exam.id,
              studentId: activeRow.student.id,
              studentName: activeRow.student.name,
              totalScore:
                activeRow.submitted && activeRow.totalScore !== null ? activeRow.totalScore : 0,
              teacherComment:
                activeRow.attempt?.comment ??
                activeRow.submission?.teacherComment ??
                DEFAULT_COMMENT,
              questionGrades: modalGrades,
            } as unknown as ReportSubmission;

            const prevStudent = currentIndex > 0 ? rows[currentIndex - 1]?.student : undefined;
            const nextStudent =
              currentIndex >= 0 && currentIndex < rows.length - 1
                ? rows[currentIndex + 1]?.student
                : undefined;

            return (
              <ScoreReportModal
                classNameLabel={classTitle(subject, teacher) || classLabel}
                exam={mappedExam}
                studentName={activeRow.student.name}
                submission={mappedSubmission}
                rank={activeRow.rank}
                totalRanked={totals.length}
                positionLabel={`${currentIndex + 1}/${rows.length}`}
                onPrev={prevStudent ? () => setSlipId(prevStudent.id) : undefined}
                onNext={nextStudent ? () => setSlipId(nextStudent.id) : undefined}
                onSaveComment={(nextComment) => {
                  onAttempt(withComment(exam, activeRow.student, activeRow.attempt, paper, nextComment));
                }}
                onClose={() => setSlipId(null)}
              />
            );
          })()
        : null}
    </section>
  );
}

type ScoreBandItem = (typeof bands)[number] & {
  count: number;
  percent: number;
};

function ScorePieChart({
  bands: items,
  totalGraded,
  hoveredBand,
  onHoverBand,
}: {
  bands: ScoreBandItem[];
  totalGraded: number;
  hoveredBand: string | null;
  onHoverBand: (label: string | null) => void;
}) {
  const size = 168;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 74;

  const slices = useMemo(() => {
    if (totalGraded <= 0) return [];
    let currentAngle = -Math.PI / 2;

    return items
      .map((item, bandIndex) => ({ ...item, bandIndex }))
      .filter((item) => item.count > 0)
      .map((item) => {
        const fraction = item.count / totalGraded;
        const sweep = fraction * Math.PI * 2;
        const startAngle = currentAngle;
        const endAngle = currentAngle + sweep;
        const midAngle = startAngle + sweep / 2;
        currentAngle = endAngle;

        const isFullCircle = fraction >= 0.9999;
        const x1 = cx + radius * Math.cos(startAngle);
        const y1 = cy + radius * Math.sin(startAngle);
        const x2 = cx + radius * Math.cos(endAngle);
        const y2 = cy + radius * Math.sin(endAngle);
        const largeArc = sweep > Math.PI ? 1 : 0;

        const pathData = isFullCircle
          ? ""
          : `M ${cx} ${cy} L ${x1.toFixed(3)} ${y1.toFixed(3)} A ${radius} ${radius} 0 ${largeArc} 1 ${x2.toFixed(3)} ${y2.toFixed(3)} Z`;

        const labelRadius = isFullCircle ? 0 : radius * 0.6;
        const lx = cx + labelRadius * Math.cos(midAngle);
        const ly = cy + labelRadius * Math.sin(midAngle);

        const popDistance = 5;
        const tx = isFullCircle ? 0 : Math.cos(midAngle) * popDistance;
        const ty = isFullCircle ? 0 : Math.sin(midAngle) * popDistance;

        return {
          ...item,
          isFullCircle,
          pathData,
          lx,
          ly,
          tx,
          ty,
        };
      });
  }, [items, totalGraded, cx, cy]);

  return (
    <div
      className="mt-3 flex flex-col items-center gap-6 sm:flex-row sm:items-center"
      role="img"
      aria-label={items.map((band) => `${band.label}: ${band.count} em (${band.percent}%)`).join(", ")}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="shrink-0 overflow-visible"
      >
        <defs>
          {items.map((item, idx) => (
            <linearGradient
              key={item.label}
              id={`pie-grad-${idx}`}
              x1="0%"
              y1="0%"
              x2="100%"
              y2="100%"
            >
              <stop offset="0%" stopColor={item.gradFrom} />
              <stop offset="100%" stopColor={item.gradTo} />
            </linearGradient>
          ))}
        </defs>

        {totalGraded <= 0 ? (
          <g>
            <circle
              cx={cx}
              cy={cy}
              r={radius}
              fill="#F8FAFC"
              stroke="#CBD5E1"
              strokeWidth={1.5}
              strokeDasharray="4 4"
            />
            <text
              x={cx}
              y={cy}
              textAnchor="middle"
              dominantBaseline="central"
              className="fill-[#64748B] text-xs font-semibold"
            >
              Chưa có điểm
            </text>
          </g>
        ) : (
          slices.map((slice) => {
            const isActive = hoveredBand === slice.label;
            const isDimmed = hoveredBand !== null && !isActive;

            return (
              <g
                key={slice.label}
                onMouseEnter={() => onHoverBand(slice.label)}
                onMouseLeave={() => onHoverBand(null)}
                style={{
                  transform: isActive
                    ? `translate(${slice.tx.toFixed(2)}px, ${slice.ty.toFixed(2)}px)`
                    : "translate(0px, 0px)",
                  opacity: isDimmed ? 0.72 : 1,
                  transition: "transform 200ms cubic-bezier(0.22, 1, 0.36, 1), opacity 160ms ease",
                }}
                className="cursor-pointer"
              >
                {slice.isFullCircle ? (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={radius}
                    fill={`url(#pie-grad-${slice.bandIndex})`}
                    stroke="#FFFFFF"
                    strokeWidth={2}
                  />
                ) : (
                  <path
                    d={slice.pathData}
                    fill={`url(#pie-grad-${slice.bandIndex})`}
                    stroke="#FFFFFF"
                    strokeWidth={2}
                    strokeLinejoin="round"
                  />
                )}

                {slice.percent >= 8 ? (
                  <text
                    x={slice.lx}
                    y={slice.ly}
                    textAnchor="middle"
                    dominantBaseline="central"
                    className="pointer-events-none fill-white font-heading text-[11.5px] font-extrabold select-none"
                  >
                    {slice.percent}%
                  </text>
                ) : null}
              </g>
            );
          })
        )}
      </svg>

      <div className="w-full flex-1 space-y-1.5">
        {items.map((band) => {
          const isActive = hoveredBand === band.label;
          return (
            <div
              key={band.label}
              onMouseEnter={() => onHoverBand(band.label)}
              onMouseLeave={() => onHoverBand(null)}
              className={`flex cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-xs transition ${
                isActive ? "bg-[#F1F5F9]" : "hover:bg-[#F8FAFC]"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: band.color }}
                />
                <span className="font-semibold text-[#334155]">{band.label}</span>
              </div>

              <span className="font-heading font-bold text-[#0F172A] tabular-nums">
                {band.count} <span className="font-medium text-[#64748B]">HS</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function paperOf(exam: StoredExam): Exam {
  return {
    title: exam.title,
    part1: exam.part1.map((answer, index) => ({ id: index + 1, answer, solution: `Đáp án ${answer}.` })),
    part2: exam.part2.map((answers, index) => ({
      id: exam.part1.length + index + 1,
      answers,
      solution: "Đối chiếu 4 ý a b c d.",
    })),
    part3: exam.part3.map((answer, index) => ({
      id: exam.part1.length + exam.part2.length + index + 1,
      answer,
      solution: `Đáp án ${answer}.`,
    })),
  };
}

function scoreAttempt(attempt: DemoAttempt, paper: Exam): GradeResult {
  if (attempt.manual) {
    const part1 = clamp(attempt.manual.part1, 3);
    const part2 = clamp(attempt.manual.part2, 4);
    const part3 = clamp(attempt.manual.part3, 3);
    return { part1, part2, part3, total: clamp(part1 + part2 + part3, 10), questions: [] };
  }
  return gradeSheet(fitSheet(attempt, paper), paper);
}

function fitSheet(attempt: DemoAttempt, paper: Exam): SheetAnswers {
  return {
    part1: paper.part1.map((_, index) => attempt.part1[index] ?? null),
    part2: paper.part2.map((_, index) => {
      const row = attempt.part2[index] ?? [];
      return [row[0] ?? null, row[1] ?? null, row[2] ?? null, row[3] ?? null];
    }),
    part3: paper.part3.map((_, index) => attempt.part3[index] ?? ""),
  };
}

function blankSheet(paper: Exam): SheetAnswers {
  return {
    part1: paper.part1.map(() => null),
    part2: paper.part2.map(() => [null, null, null, null]),
    part3: paper.part3.map(() => ""),
  };
}

function withManual(
  exam: StoredExam,
  student: StoredStudent,
  attempt: AttemptWithEssay | null,
  grade: GradeResult | null,
  part: keyof ManualScore,
  value: number,
  paper: Exam,
): DemoAttempt {
  const base = grade ?? { part1: 0, part2: 0, part3: 0, total: 0, questions: [] };
  const sheet = attempt ? fitSheet(attempt, paper) : blankSheet(paper);
  const nextAttempt: AttemptWithEssay = {
    id: attempt?.id ?? `${exam.id}:${student.id}`,
    classId: exam.classId,
    examId: exam.id,
    studentId: student.id,
    studentName: student.name,
    source: "live",
    comment: attempt?.comment,
    manual: { part1: base.part1, part2: base.part2, part3: base.part3, [part]: value },
    ...sheet,
    ...(attempt?.essayScore !== undefined ? { essayScore: attempt.essayScore } : {}),
    ...(attempt?.essayGrades ? { essayGrades: attempt.essayGrades } : {}),
    ...(attempt?.essayAnswers ? { essayAnswers: attempt.essayAnswers } : {}),
  };
  return nextAttempt as DemoAttempt;
}

function withComment(
  exam: StoredExam,
  student: StoredStudent,
  attempt: AttemptWithEssay | null,
  paper: Exam,
  comment: string,
): DemoAttempt {
  const sheet = attempt ? fitSheet(attempt, paper) : blankSheet(paper);
  const nextAttempt: AttemptWithEssay = {
    id: attempt?.id ?? `${exam.id}:${student.id}`,
    classId: exam.classId,
    examId: exam.id,
    studentId: student.id,
    studentName: student.name,
    source: attempt?.source ?? "live",
    comment,
    manual: attempt?.manual ?? null,
    ...sheet,
    ...(attempt?.essayScore !== undefined ? { essayScore: attempt.essayScore } : {}),
    ...(attempt?.essayGrades ? { essayGrades: attempt.essayGrades } : {}),
    ...(attempt?.essayAnswers ? { essayAnswers: attempt.essayAnswers } : {}),
  };
  return nextAttempt as DemoAttempt;
}

function clamp(value: number, max: number) {
  return Math.round(Math.min(max, Math.max(0, value)) * 100) / 100;
}

function formatViDate(iso: string) {
  const [year, month, day] = iso.split("-");
  if (!year || !month || !day) return iso;
  return `${day}/${month}/${year}`;
}

function ScoreStat({
  icon: Icon,
  iconBg,
  iconColor,
  label,
  value,
  tone,
}: {
  icon: typeof Calculator;
  iconBg: string;
  iconColor: string;
  label: string;
  value: string;
  tone: string;
}) {
  return (
    <div className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 lg:flex-row lg:items-center">
      <div className="flex items-center gap-2.5">
        <span
          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg"
          style={{ backgroundColor: iconBg, color: iconColor }}
        >
          <Icon className="h-4 w-4" />
        </span>
        <p className="text-xs font-semibold text-[#475569]">{label}</p>
      </div>
      <p
        className="mt-1.5 font-heading text-xl font-extrabold tracking-tight tabular-nums lg:mt-0"
        style={{ color: tone }}
      >
        {value}
      </p>
    </div>
  );
}

function PartField({
  value,
  max,
  onCommit,
}: {
  value: number | null;
  max: number;
  onCommit: (value: number) => void;
}) {
  const [text, setText] = useState(value == null ? "" : formatScore(value));
  function commit(raw: string) {
    const parsed = Number(raw.replace(/\s/g, "").replace(",", "."));
    if (!raw.trim() || !Number.isFinite(parsed)) {
      setText(value == null ? "" : formatScore(value));
      return;
    }
    const next = clamp(parsed, max);
    setText(formatScore(next));
    onCommit(next);
  }
  return (
    <input
      value={text}
      inputMode="decimal"
      aria-label={`Điểm tối đa ${max}`}
      onChange={(event) => setText(event.target.value)}
      onBlur={(event) => commit(event.currentTarget.value)}
      onKeyDown={(event) => {
        if (event.key === "Enter") commit(event.currentTarget.value);
      }}
      className="h-8 w-16 rounded-xl border border-[#E2E8F0] px-2 text-sm"
    />
  );
}

function EssayGradingDrawer({
  classLabel,
  exam,
  rows,
  studentId,
  onClose,
  onSaveGrade,
}: {
  classLabel: string;
  exam: ExamExtended;
  rows: GradedRow[];
  studentId: string;
  onClose: () => void;
  onSaveGrade: (
    student: StoredStudent,
    questionGrades: QuestionGradeItem[],
    totalEssay: number,
    comment: string,
    goNext: boolean,
  ) => void;
}) {
  const row = rows.find((item) => item.student.id === studentId) ?? null;
  const essayQuestions = exam.essay ?? [];

  const [scores, setScores] = useState<Record<string, string>>({});
  const [comment, setComment] = useState("");
  const [rotations, setRotations] = useState<Record<string, number>>({});
  const [showSampleIds, setShowSampleIds] = useState<Record<string, boolean>>({});
  const [zoomImg, setZoomImg] = useState<string | null>(null);

  useEffect(() => {
    if (!row) return;
    const existingGrades: QuestionGradeItem[] =
      row.attempt?.essayGrades ?? row.submission?.questionGrades ?? [];
    const nextScores: Record<string, string> = {};
    essayQuestions.forEach((eq) => {
      const found = existingGrades.find((g) => g.questionId === eq.id);
      nextScores[eq.id] = found ? formatScore(found.score) : "";
    });
    setScores(nextScores);
    setComment(row.attempt?.comment ?? row.submission?.teacherComment ?? "");
    setRotations({});
    setShowSampleIds({});
  }, [row, essayQuestions]);

  if (!row) return null;

  const hasObj = exam.part1.length > 0 || exam.part2.length > 0 || exam.part3.length > 0;
  const essayMaxSum = essayQuestions.reduce((s, q) => s + (Number(q.maxScore) || 0), 0);

  const liveEssayTotal = essayQuestions.reduce((sum, eq) => {
    const raw = (scores[eq.id] ?? "").replace(",", ".").trim();
    const num = Number(raw);
    if (raw === "" || !Number.isFinite(num) || num < 0) return sum;
    return sum + Math.min(num, Number(eq.maxScore) || 10);
  }, 0);

  const objTotal = row.grade?.total ?? 0;
  const liveOverallTotal = clamp(objTotal + liveEssayTotal, 10);

  function commit(goNext: boolean) {
    if (!row) return;
    const existingGrades: QuestionGradeItem[] =
      row.attempt?.essayGrades ?? row.submission?.questionGrades ?? [];
    const questionGrades: QuestionGradeItem[] = essayQuestions.map((eq) => {
      const raw = (scores[eq.id] ?? "").replace(",", ".").trim();
      const num = Number(raw);
      const valid = raw !== "" && Number.isFinite(num) && num >= 0 ? num : 0;
      const clamped = Math.min(valid, Number(eq.maxScore) || 10);
      const foundPrev = existingGrades.find((g) => g.questionId === eq.id);
      const prevFeedback = foundPrev?.stepFeedback ?? foundPrev?.feedback ?? "";
      return {
        questionId: eq.id,
        score: Math.round(clamped * 100) / 100,
        maxScore: eq.maxScore,
        stepFeedback: prevFeedback,
      };
    });
    const totalEssay =
      Math.round(questionGrades.reduce((s, item) => s + item.score, 0) * 100) / 100;
    onSaveGrade(row.student, questionGrades, totalEssay, comment.trim(), goNext);
  }

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-40 flex justify-end bg-[#0F172A]/45 backdrop-blur-[1px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-xl flex-col border-l border-[#E2E8F0] bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#E2E8F0] px-4 py-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="font-heading truncate text-base font-extrabold text-[#0F172A]">
                {row.student.name}
              </h3>
              <span className="shrink-0 rounded-md bg-[#F1F5F9] px-1.5 py-0.5 text-[11px] font-semibold text-[#475569]">
                {classLabel}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs tabular-nums">
              {hasObj ? (
                <span className="text-[#64748B]">
                  TN: <strong className="text-[#0F172A]">{formatScore(objTotal)}</strong>
                </span>
              ) : null}
              <span className="text-[#64748B]">
                Tự luận:{" "}
                <strong className="text-[#0F172A]">
                  {formatScore(liveEssayTotal)}/{formatScore(essayMaxSum)}
                </strong>
              </span>
              <span className="rounded-md bg-[#EFF6FF] px-1.5 py-0.5 font-bold text-[#2563EB]">
                Tổng: {formatScore(liveOverallTotal)}đ
              </span>
            </div>
          </div>

          <button
            type="button"
            aria-label="Đóng"
            onClick={onClose}
            className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {essayQuestions.map((eq, qIdx) => {
            const attemptAns = row.attempt?.essayAnswers?.find((a) => a.questionId === eq.id);
            const subAns = row.submission?.answers?.find(
              (a: StudentAnswer) => a.questionId === eq.id,
            ) as (StudentAnswer & { answerImages?: string[] }) | undefined;

            const existingGrades: QuestionGradeItem[] =
              row.submission?.questionGrades ?? row.attempt?.essayGrades ?? [];
            const aiGrade = existingGrades.find((g) => g.questionId === eq.id);
            const aiFeedbackText = aiGrade?.stepFeedback ?? aiGrade?.feedback ?? "";

            const photos =
              attemptAns?.answerImages ??
              subAns?.answerImages ??
              (attemptAns?.answerImage
                ? [attemptAns.answerImage]
                : subAns?.answerImage
                  ? [subAns.answerImage]
                  : []);

            const hasSample =
              Boolean(eq.sampleSolutionText?.trim()) ||
              (eq.sampleSolutionImages?.length ?? 0) > 0;
            const sampleOpen = Boolean(showSampleIds[eq.id]);

            return (
              <div
                key={eq.id}
                className="space-y-2.5 rounded-xl border border-[#E2E8F0] bg-white p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="font-heading text-sm font-extrabold text-[#0F172A]">
                      Câu {qIdx + 1}
                    </span>

                    {aiGrade ? (
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#A5F3FC] bg-[#ECFEFF] px-1.5 py-0.5 text-[11px] font-bold text-[#0E7490] tabular-nums">
                        <Sparkles className="h-3 w-3 text-[#06B6D4]" />
                        AI: {formatScore(aiGrade.score)}đ
                      </span>
                    ) : null}

                    {hasSample ? (
                      <button
                        type="button"
                        onClick={() =>
                          setShowSampleIds((prev) => ({ ...prev, [eq.id]: !prev[eq.id] }))
                        }
                        className="cursor-pointer rounded-md border border-[#E2E8F0] px-2 py-0.5 text-[11px] font-semibold text-[#475569] hover:border-[#2563EB] hover:text-[#2563EB]"
                      >
                        {sampleOpen ? "Ẩn đáp án" : "Đáp án mẫu"}
                      </button>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setScores((prev) => ({
                          ...prev,
                          [eq.id]: formatScore(eq.maxScore),
                        }))
                      }
                      className="h-8 cursor-pointer rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2 text-xs font-semibold text-[#334155] tabular-nums hover:border-[#2563EB] hover:text-[#2563EB]"
                    >
                      {formatScore(eq.maxScore)}đ
                    </button>

                    <input
                      type="text"
                      inputMode="decimal"
                      aria-label={`Điểm Câu ${qIdx + 1}`}
                      value={scores[eq.id] ?? ""}
                      onChange={(e) =>
                        setScores((prev) => ({ ...prev, [eq.id]: e.target.value }))
                      }
                      placeholder="0"
                      className="font-heading h-8 w-16 rounded-lg border border-[#2563EB] bg-white px-2 text-center text-sm font-extrabold text-[#0F172A] tabular-nums outline-none"
                    />
                    <span className="text-xs font-semibold text-[#64748B] tabular-nums">
                      / {formatScore(eq.maxScore)}
                    </span>
                  </div>
                </div>

                {aiFeedbackText ? (
                  <p className="rounded-lg bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-[#334155]">
                    {aiFeedbackText}
                  </p>
                ) : null}

                {sampleOpen ? (
                  <div className="space-y-2 rounded-lg border border-[#DBEAFE] bg-[#EFF6FF]/40 p-2.5 text-xs text-[#334155]">
                    {eq.sampleSolutionText ? (
                      <p className="whitespace-pre-line leading-relaxed">{eq.sampleSolutionText}</p>
                    ) : null}
                    {eq.sampleSolutionImages && eq.sampleSolutionImages.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {eq.sampleSolutionImages.map((src, idx) => (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            key={idx}
                            src={src}
                            alt={`Đáp án mẫu ${idx + 1}`}
                            onClick={() => setZoomImg(src)}
                            className="h-24 cursor-pointer rounded-lg border border-[#E2E8F0] bg-white object-contain"
                          />
                        ))}
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {photos.length === 0 ? (
                  <div className="flex items-center gap-2 rounded-lg bg-[#F8FAFC] px-3 py-2 text-xs text-[#94A3B8]">
                    <ImageIcon className="h-3.5 w-3.5 shrink-0" />
                    <span>Chưa có ảnh bài làm</span>
                  </div>
                ) : (
                  <div
                    className={`grid gap-2 ${
                      photos.length === 1 ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2"
                    }`}
                  >
                    {photos.map((src, imgIdx) => {
                      const rotKey = `${eq.id}-${imgIdx}`;
                      const deg = rotations[rotKey] ?? 0;
                      return (
                        <div
                          key={imgIdx}
                          className="group relative flex h-56 items-center justify-center overflow-hidden rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={src}
                            alt={`Bài làm câu ${qIdx + 1}`}
                            onClick={() => setZoomImg(src)}
                            style={{ transform: `rotate(${deg}deg)` }}
                            className="max-h-full max-w-full cursor-zoom-in object-contain transition-transform"
                          />
                          <div className="absolute top-2 right-2 flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white/95 p-0.5 shadow-xs">
                            <button
                              type="button"
                              aria-label="Xoay ảnh"
                              onClick={() =>
                                setRotations((prev) => ({
                                  ...prev,
                                  [rotKey]: ((prev[rotKey] ?? 0) + 90) % 360,
                                }))
                              }
                              className="grid h-7 w-7 cursor-pointer place-items-center rounded-md text-[#334155] hover:bg-[#F1F5F9]"
                            >
                              <RotateCw className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label="Phóng to ảnh"
                              onClick={() => setZoomImg(src)}
                              className="grid h-7 w-7 cursor-pointer place-items-center rounded-md text-[#2563EB] hover:bg-[#EFF6FF]"
                            >
                              <ZoomIn className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          <textarea
            rows={2}
            aria-label="Nhận xét"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Nhận xét..."
            className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#2563EB]"
          />
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="h-9 cursor-pointer rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-xs font-semibold text-[#475569] hover:bg-[#F1F5F9]"
          >
            Đóng
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => commit(false)}
              className="h-9 cursor-pointer rounded-xl border border-[#2563EB] bg-white px-3.5 text-xs font-semibold text-[#2563EB] hover:bg-[#EFF6FF]"
            >
              Lưu
            </button>
            <button
              type="button"
              onClick={() => commit(true)}
              className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-xl bg-[#2563EB] px-3.5 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
            >
              <span>Duyệt &amp; tiếp</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {zoomImg ? (
        <div
          onClick={(e) => {
            e.stopPropagation();
            setZoomImg(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/85 p-4"
        >
          <button
            type="button"
            aria-label="Đóng ảnh phóng to"
            onClick={() => setZoomImg(null)}
            className="fixed top-4 right-4 grid h-10 w-10 cursor-pointer place-items-center rounded-full bg-white text-[#0F172A]"
          >
            <X className="h-5 w-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={zoomImg}
            alt="Phóng to bài tự luận"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] max-w-full rounded-xl bg-white object-contain"
          />
        </div>
      ) : null}
    </div>
  );
}

function Time24Input({
  hour,
  minute,
  onChange,
  ariaPrefix,
}: {
  hour: string;
  minute: string;
  onChange: (nextHour: string, nextMinute: string) => void;
  ariaPrefix: string;
}) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const minuteInputRef = useRef<HTMLInputElement | null>(null);

  function openPopover() {
    if (wrapperRef.current) {
      const rect = wrapperRef.current.getBoundingClientRect();
      const popoverWidth = 320;
      const maxLeft = Math.max(12, window.innerWidth - popoverWidth - 12);
      const nextLeft = Math.min(rect.left, maxLeft);
      const spaceBelow = window.innerHeight - rect.bottom;
      const popoverHeight = 276;
      const nextTop =
        spaceBelow < popoverHeight && rect.top > popoverHeight
          ? rect.top - popoverHeight - 6
          : rect.bottom + 6;
      setCoords({ top: nextTop, left: nextLeft });
    }
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;
    function handleOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(target) &&
        popoverRef.current &&
        !popoverRef.current.contains(target)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  function handleHourChange(raw: string) {
    const digits = raw.replace(/\D/g, "");
    if (!digits) {
      onChange("", minute);
      return;
    }
    if (hour.length === 2 && digits.length === 3) {
      const fresh = extractInsertedDigit(hour, digits);
      onChange(fresh, minute);
      return;
    }
    const two = digits.slice(0, 2);
    if (two.length === 2) {
      const clampedH = String(Math.min(23, Math.max(0, Number(two)))).padStart(2, "0");
      onChange(clampedH, minute || "00");
      minuteInputRef.current?.focus();
      minuteInputRef.current?.select();
    } else {
      onChange(two, minute);
    }
  }

  function handleHourBlur() {
    if (!hour) return;
    const clampedH = String(Math.min(23, Math.max(0, Number(hour)))).padStart(2, "0");
    onChange(clampedH, minute ? minute.padStart(2, "0") : "00");
  }

  function handleMinuteChange(raw: string) {
    const digits = raw.replace(/\D/g, "");
    if (!digits) {
      onChange(hour, "");
      return;
    }
    if (minute.length === 2 && digits.length === 3) {
      const fresh = extractInsertedDigit(minute, digits);
      onChange(hour || "00", fresh);
      return;
    }
    const two = digits.slice(0, 2);
    if (two.length === 2) {
      const clampedM = String(Math.min(59, Math.max(0, Number(two)))).padStart(2, "0");
      onChange(hour || "00", clampedM);
    } else {
      onChange(hour || "00", two);
    }
  }

  function handleMinuteBlur() {
    if (!minute) {
      if (hour) onChange(hour.padStart(2, "0"), "00");
      return;
    }
    const clampedM = String(Math.min(59, Math.max(0, Number(minute)))).padStart(2, "0");
    onChange((hour || "00").padStart(2, "0"), clampedM);
  }

  return (
    <div ref={wrapperRef} className="relative shrink-0">
      <div
        onClick={openPopover}
        className={`inline-flex h-9 cursor-pointer items-center rounded-lg border bg-white px-2 text-xs font-bold text-[#0F172A] transition ${
          open ? "border-[#2563EB] ring-2 ring-[#2563EB]/15" : "border-[#CBD5E1] focus-within:border-[#2563EB]"
        }`}
      >
        <input
          type="text"
          inputMode="numeric"
          aria-label={`${ariaPrefix} - Giờ`}
          value={hour}
          onFocus={(e) => {
            openPopover();
            e.currentTarget.select();
          }}
          onChange={(e) => handleHourChange(e.target.value)}
          onBlur={handleHourBlur}
          className="w-6 bg-transparent text-center font-bold text-[#0F172A] tabular-nums outline-none"
        />
        <span className="px-0.5 text-[#64748B]">:</span>
        <input
          ref={minuteInputRef}
          type="text"
          inputMode="numeric"
          aria-label={`${ariaPrefix} - Phút`}
          value={minute}
          onFocus={(e) => {
            openPopover();
            e.currentTarget.select();
          }}
          onChange={(e) => handleMinuteChange(e.target.value)}
          onBlur={handleMinuteBlur}
          className="w-6 bg-transparent text-center font-bold text-[#0F172A] tabular-nums outline-none"
        />
        <button
          type="button"
          aria-label={`Chọn nhanh ${ariaPrefix}`}
          onClick={(e) => {
            e.stopPropagation();
            if (open) {
              setOpen(false);
            } else {
              openPopover();
            }
          }}
          className="ml-1 cursor-pointer text-[#64748B] hover:text-[#2563EB]"
        >
          <Clock className="h-3.5 w-3.5" />
        </button>
      </div>

      {open ? (
        <div
          ref={popoverRef}
          style={{ top: coords.top, left: coords.left }}
          className="fixed z-50 w-[320px] rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xl"
        >
          <span className="block text-xs font-bold text-[#64748B]">Chọn nhanh giờ</span>

          <div className="mt-2.5 grid grid-cols-6 gap-1.5">
            {QUICK_HOURS.map((h) => {
              const selected = hour === h;
              return (
                <button
                  key={h}
                  type="button"
                  onClick={() => onChange(h, minute || "00")}
                  className={`h-9 cursor-pointer rounded-xl text-sm font-bold tabular-nums transition ${
                    selected
                      ? "bg-[#2563EB] text-white shadow-xs"
                      : "bg-white text-[#0F172A] hover:bg-[#F1F5F9]"
                  }`}
                >
                  {h}
                </button>
              );
            })}
          </div>

          <div className="my-3 border-t border-[#F1F5F9]" />

          <span className="block text-xs font-bold text-[#64748B]">Chọn nhanh phút</span>

          <div className="mt-2.5 grid grid-cols-6 gap-1.5">
            {QUICK_MINUTES.map((m) => {
              const selected = minute === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    onChange(hour || "00", m);
                    setOpen(false);
                  }}
                  className={`h-9 cursor-pointer rounded-xl text-sm font-bold tabular-nums transition ${
                    selected
                      ? "bg-[#2563EB] text-white shadow-xs"
                      : "bg-[#F8FAFC] text-[#0F172A] hover:bg-[#EFF6FF] hover:text-[#2563EB]"
                  }`}
                >
                  :{m}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function DateViInput({
  isoDate,
  onChangeIso,
  ariaLabel,
}: {
  isoDate: string;
  onChangeIso: (nextIso: string) => void;
  ariaLabel: string;
}) {
  const [text, setText] = useState(() => isoToViDate(isoDate));
  const nativePickerRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setText(isoToViDate(isoDate));
  }, [isoDate]);

  function handleTextChange(raw: string) {
    const digits = raw.replace(/\D/g, "").slice(0, 8);
    let formatted = digits;
    if (digits.length > 4) {
      formatted = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
    } else if (digits.length > 2) {
      formatted = `${digits.slice(0, 2)}/${digits.slice(2)}`;
    }
    setText(formatted);
    if (digits.length === 8) {
      const validIso = viDateToIso(formatted);
      if (validIso) onChangeIso(validIso);
    }
  }

  function handleBlur() {
    const validIso = viDateToIso(text);
    if (validIso) {
      onChangeIso(validIso);
      setText(isoToViDate(validIso));
    } else {
      setText(isoToViDate(isoDate));
    }
  }

  return (
    <div className="relative flex h-9 min-w-0 flex-1 items-center rounded-lg border border-[#CBD5E1] bg-white px-2.5 focus-within:border-[#2563EB]">
      <input
        type="text"
        inputMode="numeric"
        maxLength={10}
        aria-label={ariaLabel}
        value={text}
        onChange={(e) => handleTextChange(e.target.value)}
        onBlur={handleBlur}
        className="w-full min-w-0 bg-transparent text-xs font-medium text-[#0F172A] tabular-nums outline-none"
      />
      <button
        type="button"
        aria-label={`Chọn lịch ${ariaLabel}`}
        onClick={() => {
          const el = nativePickerRef.current;
          if (!el) return;
          if (typeof el.showPicker === "function") {
            el.showPicker();
          } else {
            el.click();
          }
        }}
        className="ml-1 shrink-0 cursor-pointer text-[#64748B] hover:text-[#2563EB]"
      >
        <Calendar className="h-3.5 w-3.5" />
      </button>
      <input
        ref={nativePickerRef}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        value={isoDate}
        onChange={(e) => {
          if (e.target.value) onChangeIso(e.target.value);
        }}
        className="pointer-events-none absolute right-0 bottom-0 h-0 w-0 opacity-0"
      />
    </div>
  );
}

function ExamModal({
  classId,
  initialExam,
  onClose,
  onSave,
}: {
  classId: string;
  initialExam?: ExamExtended | null;
  onClose: () => void;
  onSave: (exam: StoredExam) => void;
}) {
  const today = localISODate();
  const isEditing = Boolean(initialExam);

  const initialOpen = splitSchedule(initialExam?.openAt, initialExam?.date || today);
  const initialClose = splitSchedule(initialExam?.closeAt, initialExam?.date || today);

  const [title, setTitle] = useState(initialExam?.title ?? "");

  const [openDate, setOpenDate] = useState(initialOpen.date);
  const [openHour, setOpenHour] = useState(initialOpen.hour);
  const [openMinute, setOpenMinute] = useState(initialOpen.minute);

  const [closeDate, setCloseDate] = useState(initialClose.date);
  const [closeHour, setCloseHour] = useState(initialClose.hour);
  const [closeMinute, setCloseMinute] = useState(initialClose.minute);

  const [useMcq, setUseMcq] = useState(() => Boolean(initialExam && initialExam.part1.length > 0));
  const [useTrueFalse, setUseTrueFalse] = useState(() => Boolean(initialExam && initialExam.part2.length > 0));
  const [useShortAnswer, setUseShortAnswer] = useState(() => Boolean(initialExam && initialExam.part3.length > 0));
  const [useEssay, setUseEssay] = useState(() => Boolean(initialExam && (initialExam.essay?.length ?? 0) > 0));

  const [part1, setPart1] = useState<Choice[]>(() =>
    initialExam && initialExam.part1.length > 0 ? [...initialExam.part1] : ["A", "A", "A", "A"],
  );
  const [part2, setPart2] = useState<[boolean, boolean, boolean, boolean][]>(() =>
    initialExam && initialExam.part2.length > 0
      ? initialExam.part2.map((row) => [Boolean(row[0]), Boolean(row[1]), Boolean(row[2]), Boolean(row[3])])
      : [
          [true, true, true, true],
          [true, true, true, true],
        ],
  );
  const [part3, setPart3] = useState<string[]>(() =>
    initialExam && initialExam.part3.length > 0 ? [...initialExam.part3] : ["", ""],
  );
  const [essay, setEssay] = useState<EssayQuestionItem[]>(() =>
    initialExam?.essay && initialExam.essay.length > 0
      ? initialExam.essay.map((item) => ({
          ...item,
          sampleSolutionImages: [...(item.sampleSolutionImages ?? [])],
        }))
      : [
          {
            id: "eq-1",
            maxScore: 2,
            sampleSolutionText: "",
            sampleSolutionImages: [],
          },
        ],
  );
  const [error, setError] = useState("");
  const fileInputsRef = useRef<Record<string, HTMLInputElement | null>>({});

  function addEssayQuestion() {
    setEssay((prev) => [
      ...prev,
      {
        id: `eq-${Date.now().toString(36)}`,
        maxScore: 1,
        sampleSolutionText: "",
        sampleSolutionImages: [],
      },
    ]);
  }

  function updateEssay(id: string, patch: Partial<EssayQuestionItem>) {
    setEssay((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  function removeEssay(id: string) {
    setEssay((prev) => (prev.length > 1 ? prev.filter((item) => item.id !== id) : prev));
  }

  async function appendSolutionImages(id: string, files: File[]) {
    const imageFiles = files.filter((f) => f.type.startsWith("image/"));
    if (imageFiles.length === 0) return;
    const compressedList = await Promise.all(imageFiles.map((file) => compressSolutionImage(file)));
    setEssay((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, sampleSolutionImages: [...item.sampleSolutionImages, ...compressedList] }
          : item,
      ),
    );
  }

  function removeSolutionImage(id: string, imgIndex: number) {
    setEssay((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              sampleSolutionImages: item.sampleSolutionImages.filter((_, idx) => idx !== imgIndex),
            }
          : item,
      ),
    );
  }

  function handleSolutionTextChange(id: string, rawValue: string) {
    updateEssay(id, { sampleSolutionText: sanitizePastedSolution(rawValue) });
  }

  function handleSolutionPaste(id: string, event: ClipboardEvent<HTMLDivElement>) {
    const fileList = Array.from(event.clipboardData?.files ?? []).filter((f) =>
      f.type.startsWith("image/"),
    );
    const itemFiles = Array.from(event.clipboardData?.items ?? [])
      .filter((item) => item.kind === "file" && item.type.startsWith("image/"))
      .map((item) => item.getAsFile())
      .filter((file): file is File => Boolean(file));

    const pastedImages = fileList.length > 0 ? fileList : itemFiles;
    if (pastedImages.length > 0) {
      event.preventDefault();
      void appendSolutionImages(id, pastedImages);
    }
  }

  function save() {
    const name = title.trim();
    if (!name) {
      setError("Nhập tên phiếu trả lời.");
      return;
    }

    const openTime = openHour ? `${openHour.padStart(2, "0")}:${(openMinute || "00").padStart(2, "0")}` : "";
    const closeTime = closeHour ? `${closeHour.padStart(2, "0")}:${(closeMinute || "00").padStart(2, "0")}` : "";
    const openAt = openTime && openDate ? `${openDate}T${openTime}` : undefined;
    const closeAt = closeTime && closeDate ? `${closeDate}T${closeTime}` : undefined;

    if (openAt && closeAt && closeAt <= openAt) {
      setError("Thời gian đóng phải sau Thời gian mở.");
      return;
    }

    const finalPart1 = useMcq ? part1 : [];
    const finalPart2 = useTrueFalse ? part2 : [];
    const finalPart3 = useShortAnswer ? part3.map((item) => item.trim().replace(/\./g, ",")) : [];
    const finalEssay = useEssay
      ? essay.map((item) => ({
          ...item,
          sampleSolutionText: item.sampleSolutionText.trim(),
        }))
      : [];

    if (!finalPart1.length && !finalPart2.length && !finalPart3.length && !finalEssay.length) {
      setError("Bật ít nhất một dạng câu hỏi.");
      return;
    }

    const id = initialExam?.id ?? `ex-${Date.now().toString(36)}`;
    const slug = initialExam?.slug ?? id.replace(/[^a-z0-9]/gi, "").toLowerCase();
    const nowIso = new Date().toISOString().slice(0, 16);
    const shouldStartClosed = Boolean(openAt && openAt > nowIso);

    const payload: ExamExtended = {
      id,
      slug,
      classId: initialExam?.classId ?? classId,
      title: name,
      date: openDate || initialExam?.date || today,
      part1: finalPart1,
      part2: finalPart2,
      part3: finalPart3,
      ...(shouldStartClosed
        ? { accepting: false }
        : initialExam?.accepting !== undefined
          ? { accepting: initialExam.accepting }
          : {}),
      ...(initialExam?.reveal !== undefined ? { reveal: initialExam.reveal } : {}),
      ...(openAt ? { openAt } : {}),
      ...(closeAt ? { closeAt } : {}),
      ...(finalEssay.length > 0 ? { essay: finalEssay } : {}),
    };
    onSave(payload);
  }

  const sectionPills = [
    { id: "mcq", label: "Trắc nghiệm A/B/C/D", active: useMcq, toggle: () => setUseMcq((v) => !v) },
    { id: "tf", label: "Đúng / Sai", active: useTrueFalse, toggle: () => setUseTrueFalse((v) => !v) },
    { id: "short", label: "Trả lời ngắn", active: useShortAnswer, toggle: () => setUseShortAnswer((v) => !v) },
    { id: "essay", label: "Tự luận", active: useEssay, toggle: () => setUseEssay((v) => !v) },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-[#0F172A]/45 p-0 sm:items-center sm:p-4">
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-[#CBD5E1] bg-white shadow-xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
              <ListChecks className="h-4 w-4" />
            </span>
            <h3 className="font-heading text-base font-extrabold text-[#0F172A] sm:text-lg">
              {isEditing ? "Sửa phiếu trả lời" : "Tạo phiếu trả lời"}
            </h3>
          </div>
          <button
            type="button"
            aria-label="Đóng"
            onClick={onClose}
            className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <label className="block text-xs font-semibold text-[#334155]">
            Tên phiếu trả lời
            <input
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
                if (error) setError("");
              }}
              autoFocus
              className="mt-1 h-10 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A] outline-none focus:border-[#2563EB]"
            />
          </label>

          <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 sm:grid-cols-2">
            <div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#334155]">
                  <Clock className="h-3.5 w-3.5 text-[#2563EB]" />
                  Thời gian mở
                </span>
                {openHour || openMinute ? (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenHour("");
                      setOpenMinute("");
                    }}
                    className="cursor-pointer text-xs font-medium text-[#64748B] hover:text-[#DC2626]"
                  >
                    Xóa giờ
                  </button>
                ) : null}
              </div>
              <div className="mt-1.5 flex items-center gap-1.5">
                <Time24Input
                  ariaPrefix="Thời gian mở"
                  hour={openHour}
                  minute={openMinute}
                  onChange={(h, m) => {
                    setOpenHour(h);
                    setOpenMinute(m);
                    if (error) setError("");
                  }}
                />
                <DateViInput ariaLabel="Ngày mở" isoDate={openDate} onChangeIso={setOpenDate} />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#334155]">
                  <Clock className="h-3.5 w-3.5 text-[#B45309]" />
                  Thời gian đóng
                </span>
                {closeHour || closeMinute ? (
                  <button
                    type="button"
                    onClick={() => {
                      setCloseHour("");
                      setCloseMinute("");
                    }}
                    className="cursor-pointer text-xs font-medium text-[#64748B] hover:text-[#DC2626]"
                  >
                    Xóa giờ
                  </button>
                ) : null}
              </div>
              <div className="mt-1.5 flex items-center gap-1.5">
                <Time24Input
                  ariaPrefix="Thời gian đóng"
                  hour={closeHour}
                  minute={closeMinute}
                  onChange={(h, m) => {
                    setCloseHour(h);
                    setCloseMinute(m);
                    if (error) setError("");
                  }}
                />
                <DateViInput ariaLabel="Ngày đóng" isoDate={closeDate} onChangeIso={setCloseDate} />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <span className="text-xs font-bold text-[#0F172A]">Dạng câu hỏi trong bài</span>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {sectionPills.map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  aria-pressed={pill.active}
                  onClick={() => {
                    pill.toggle();
                    if (error) setError("");
                  }}
                  className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition ${
                    pill.active
                      ? "border-[#2563EB] bg-[#2563EB] text-white"
                      : "border-[#CBD5E1] bg-white text-[#475569] hover:border-[#2563EB] hover:text-[#2563EB]"
                  }`}
                >
                  {pill.active ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5 opacity-60" />}
                  <span>{pill.label}</span>
                </button>
              ))}
            </div>
          </div>

          {useMcq ? (
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
              <div className="flex items-center justify-between gap-2 border-b border-[#F1F5F9] pb-2.5">
                <p className="font-heading text-sm font-extrabold text-[#0F172A]">Trắc nghiệm A/B/C/D</p>
                <div className="inline-flex h-8 items-center rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-0.5">
                  <button
                    type="button"
                    aria-label="Giảm số câu trắc nghiệm"
                    onClick={() => setPart1((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev))}
                    disabled={part1.length <= 1}
                    className="grid h-7 w-7 cursor-pointer place-items-center rounded-md text-[#475569] hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="min-w-[44px] text-center text-xs font-bold text-[#0F172A] tabular-nums">
                    {part1.length} câu
                  </span>
                  <button
                    type="button"
                    aria-label="Tăng số câu trắc nghiệm"
                    onClick={() => setPart1((prev) => [...prev, "A"])}
                    className="grid h-7 w-7 cursor-pointer place-items-center rounded-md text-[#475569] hover:bg-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {part1.map((answer, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between rounded-lg border border-[#F1F5F9] bg-[#F8FAFC]/70 px-2.5 py-1.5"
                  >
                    <span className="text-xs font-semibold text-[#475569] tabular-nums">Câu {index + 1}</span>
                    <div className="flex gap-1">
                      {choices.map((choice) => {
                        const selected = answer === choice;
                        return (
                          <button
                            key={choice}
                            type="button"
                            onClick={() =>
                              setPart1((prev) =>
                                prev.map((item, itemIndex) => (itemIndex === index ? choice : item)),
                              )
                            }
                            className={`h-7 w-8 cursor-pointer rounded-md border text-xs font-bold transition ${
                              selected
                                ? "border-[#2563EB] bg-[#2563EB] text-white"
                                : "border-[#E2E8F0] bg-white text-[#475569] hover:border-[#2563EB]"
                            }`}
                          >
                            {choice}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {useTrueFalse ? (
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
              <div className="flex items-center justify-between gap-2 border-b border-[#F1F5F9] pb-2.5">
                <p className="font-heading text-sm font-extrabold text-[#0F172A]">Đúng / Sai</p>
                <div className="inline-flex h-8 items-center rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-0.5">
                  <button
                    type="button"
                    aria-label="Giảm số câu Đúng/Sai"
                    onClick={() => setPart2((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev))}
                    disabled={part2.length <= 1}
                    className="grid h-7 w-7 cursor-pointer place-items-center rounded-md text-[#475569] hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="min-w-[44px] text-center text-xs font-bold text-[#0F172A] tabular-nums">
                    {part2.length} câu
                  </span>
                  <button
                    type="button"
                    aria-label="Tăng số câu Đúng/Sai"
                    onClick={() => setPart2((prev) => [...prev, [true, true, true, true]])}
                    className="grid h-7 w-7 cursor-pointer place-items-center rounded-md text-[#475569] hover:bg-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="mt-3 space-y-2">
                {part2.map((answers, index) => (
                  <div
                    key={index}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#F1F5F9] bg-[#F8FAFC]/70 px-3 py-2"
                  >
                    <span className="text-xs font-bold text-[#0F172A]">Câu {index + 1}</span>
                    <div className="grid grid-cols-4 gap-1.5">
                      {answers.map((answer, statement) => (
                        <button
                          key={statement}
                          type="button"
                          onClick={() =>
                            setPart2((prev) =>
                              prev.map((row, rowIndex) =>
                                rowIndex === index
                                  ? (row.map((item, itemIndex) => (itemIndex === statement ? !item : item)) as [
                                      boolean,
                                      boolean,
                                      boolean,
                                      boolean,
                                    ])
                                  : row,
                              ),
                            )
                          }
                          className={`h-7 cursor-pointer rounded-md border px-2 text-xs font-bold transition ${
                            answer
                              ? "border-[#2563EB] bg-[#2563EB] text-white"
                              : "border-[#CBD5E1] bg-white text-[#64748B]"
                          }`}
                        >
                          {["a", "b", "c", "d"][statement]}) {answer ? "Đúng" : "Sai"}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {useShortAnswer ? (
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
              <div className="flex items-center justify-between gap-2 border-b border-[#F1F5F9] pb-2.5">
                <p className="font-heading text-sm font-extrabold text-[#0F172A]">Trả lời ngắn</p>
                <div className="inline-flex h-8 items-center rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-0.5">
                  <button
                    type="button"
                    aria-label="Giảm số câu trả lời ngắn"
                    onClick={() => setPart3((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev))}
                    disabled={part3.length <= 1}
                    className="grid h-7 w-7 cursor-pointer place-items-center rounded-md text-[#475569] hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="min-w-[44px] text-center text-xs font-bold text-[#0F172A] tabular-nums">
                    {part3.length} câu
                  </span>
                  <button
                    type="button"
                    aria-label="Tăng số câu trả lời ngắn"
                    onClick={() => setPart3((prev) => [...prev, ""])}
                    className="grid h-7 w-7 cursor-pointer place-items-center rounded-md text-[#475569] hover:bg-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {part3.map((answer, index) => (
                  <label
                    key={index}
                    className="flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-semibold text-[#475569]"
                  >
                    <span className="shrink-0">C{index + 1}:</span>
                    <input
                      value={answer}
                      inputMode="decimal"
                      onChange={(event) => {
                        const commaOnly = event.target.value.replace(/\./g, ",");
                        setPart3((prev) =>
                          prev.map((item, itemIndex) => (itemIndex === index ? commaOnly : item)),
                        );
                      }}
                      className="w-full min-w-0 bg-transparent font-bold text-[#0F172A] outline-none"
                    />
                  </label>
                ))}
              </div>
            </div>
          ) : null}

          {useEssay ? (
            <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/35 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DBEAFE] pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#2563EB] text-white">
                    <FileText className="h-3.5 w-3.5" />
                  </span>
                  <p className="font-heading text-sm font-extrabold text-[#0F172A]">
                    Tự luận · Lời giải mẫu cho AI
                  </p>
                </div>

                <button
                  type="button"
                  onClick={addEssayQuestion}
                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg bg-[#2563EB] px-2.5 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Thêm câu tự luận</span>
                </button>
              </div>

              <div className="mt-3 space-y-3">
                {essay.map((item, index) => {
                  const isEmpty = !item.sampleSolutionText.trim() && item.sampleSolutionImages.length === 0;
                  return (
                    <div
                      key={item.id}
                      onPaste={(e) => handleSolutionPaste(item.id, e)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        const dropped = Array.from(e.dataTransfer.files || []);
                        void appendSolutionImages(item.id, dropped);
                      }}
                      className="rounded-xl border border-[#CBD5E1] bg-white p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-heading text-xs font-extrabold text-[#0F172A]">
                          Câu {index + 1}
                        </span>

                        <div className="flex items-center gap-2">
                          <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569]">
                            <span>Điểm tối đa:</span>
                            <input
                              type="number"
                              step="0.25"
                              min="0.25"
                              max="10"
                              value={item.maxScore}
                              onChange={(e) =>
                                updateEssay(item.id, {
                                  maxScore: Math.max(0.25, Number(e.target.value) || 0.25),
                                })
                              }
                              className="h-7 w-16 rounded-lg border border-[#CBD5E1] px-2 text-center text-xs font-bold text-[#0F172A] outline-none focus:border-[#2563EB]"
                            />
                          </label>

                          {essay.length > 1 ? (
                            <button
                              type="button"
                              aria-label="Xóa câu này"
                              onClick={() => removeEssay(item.id)}
                              className="grid h-7 w-7 cursor-pointer place-items-center rounded-lg text-[#94A3B8] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          ) : null}
                        </div>
                      </div>

                      <div
                        onClick={(e) => e.currentTarget.querySelector("textarea")?.focus()}
                        className="relative mt-2.5 min-h-[124px] cursor-text rounded-xl border border-[#CBD5E1] bg-white p-2.5 focus-within:border-[#2563EB]"
                      >
                        <input
                          ref={(el) => {
                            fileInputsRef.current[item.id] = el;
                          }}
                          type="file"
                          accept="image/*"
                          multiple
                          className="hidden"
                          onChange={(e) => {
                            const selectedFiles = Array.from(e.target.files || []);
                            void appendSolutionImages(item.id, selectedFiles);
                            e.target.value = "";
                          }}
                        />

                        {isEmpty ? (
                          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                fileInputsRef.current[item.id]?.click();
                              }}
                              className="pointer-events-auto inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-[#2563EB] hover:bg-[#EFF6FF]"
                            >
                              <ImagePlus className="h-4 w-4" />
                              <span>Tải/Copy ảnh vào đây</span>
                            </button>
                          </div>
                        ) : null}

                        <textarea
                          rows={isEmpty ? 4 : 3}
                          aria-label={`Lời giải mẫu Câu ${index + 1}`}
                          value={item.sampleSolutionText}
                          onChange={(e) => handleSolutionTextChange(item.id, e.target.value)}
                          className="relative z-10 block w-full resize-y bg-transparent text-xs leading-relaxed text-[#0F172A] outline-none"
                        />

                        {item.sampleSolutionImages.length > 0 ? (
                          <div className="relative z-20 mt-2 flex flex-wrap gap-2">
                            {item.sampleSolutionImages.map((imgSrc, imgIndex) => (
                              <div key={imgIndex} className="relative inline-block">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={imgSrc}
                                  alt={`Lời giải mẫu ${imgIndex + 1}`}
                                  className="h-28 max-w-[200px] rounded-lg border border-[#CBD5E1] bg-white object-contain"
                                />
                                <button
                                  type="button"
                                  aria-label="Xóa ảnh này"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    removeSolutionImage(item.id, imgIndex);
                                  }}
                                  className="absolute -top-2 -right-2 grid h-6 w-6 cursor-pointer place-items-center rounded-full border border-[#E2E8F0] bg-white text-[#DC2626] shadow-sm hover:bg-[#FEF2F2]"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        ) : null}

                        {!isEmpty ? (
                          <div className="relative z-20 mt-2 flex justify-end">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                fileInputsRef.current[item.id]?.click();
                              }}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-[#2563EB] hover:border-[#2563EB] hover:bg-[#EFF6FF]"
                            >
                              <ImagePlus className="h-3.5 w-3.5" />
                              <span>Tải/Copy ảnh vào đây</span>
                            </button>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {error ? <p className="text-xs font-semibold text-[#B91C1C]">{error}</p> : null}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="h-9 cursor-pointer rounded-xl border border-[#CBD5E1] bg-white px-4 text-xs font-semibold text-[#475569] hover:bg-[#F1F5F9]"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={save}
            className="h-9 cursor-pointer rounded-xl bg-[#2563EB] px-4 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
          >
            {isEditing ? "Cập nhật phiếu" : "Lưu phiếu"}
          </button>
        </div>
      </div>
    </div>
  );
}
