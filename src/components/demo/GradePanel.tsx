"use client";

import { Fragment, useCallback, useEffect, useId, useMemo, useRef, useState, type ClipboardEvent } from "react";
import {
  AlertCircle,
  Archive,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Paperclip,
  ImageIcon,
  ImagePlus,
  ListChecks,
  Lock,
  Minus,
  MoreHorizontal,
  Plus,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Search,
  Settings2,
  Sparkles,
  Trash2,
  Unlock,
  X,
  ZoomIn,
} from "lucide-react";
// Dòng 37
import { UUID_RE } from "@/lib/exam-public";

import { ScoreReportModal } from "@/components/demo/ScoreReportModal";
import { useSentMarks } from "@/components/demo/StudentPickList";
import type { DemoAttempt, ManualScore } from "@/data/mockDemoData";
import { MenuSelect } from "@/components/ui/MenuSelect";
import {
  examServerIsOpen,
  examSlug,
  flushWorkspaceToServer,
  localISODate,
  type StoredExam,
  type StoredStudent,
} from "@/lib/classStore";
import {
  deleteSubmissionForRetry,
  patchExamOpen,
  patchSubmissionScores,
} from "@/lib/teacher-exam-api";
import {
  attemptsToMerge,
  fetchExamSubmissions,
  markSubmissionsSeen,
  readSeenSubmissions,
} from "@/lib/submission-map";
import { workspaceExamId, workspaceStudentId } from "@/lib/stable-id";
import { getSupabase } from "@/lib/supabaseClient";
import { newExamSlug } from "@/lib/exam-public";
import { uploadExamFile, examFileKind } from "@/lib/examFile";
import {
  EXAM_SYNC_EVENT,
  loadSubmissions,
  saveSubmissions,
  type Exam as ReportExam,
  type ExamSubmission as ReportSubmission,
  type StudentAnswer,
} from "@/lib/examStore";
import { classTitle } from "@/lib/format";
import {
  DEFAULT_QUESTION_POINTS,
  getPartMaxScores,
  gradeSheet,
  rankFor,
  type Choice,
  type Exam,
  type GradeResult,
  type SheetAnswers,
} from "@/lib/grading";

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

type ExamStatus = "scheduled" | "open" | "closed";

type ExamExtended = StoredExam & {
  openAt?: string;
  closeAt?: string;
  statusChoice?: ExamStatus;
  essay?: EssayQuestionItem[];
  part1Point?: number;
  part2Point?: number;
  part3Point?: number;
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
  prev: ExamStatus;
  next: ExamStatus;
};

function safeMaxScore(value: unknown, fallback = 10): number {
  const num = Number(value);
  return Number.isFinite(num) && num >= 0 ? num : fallback;
}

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

    const maxSide = Math.max(img.width, img.height);
    if (maxSide <= 0) return rawUrl;

    const ratio = Math.min(1, maxDim / maxSide);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.width * ratio));
    canvas.height = Math.max(1, Math.round(img.height * ratio));

    const ctx = canvas.getContext("2d");
    if (!ctx) return rawUrl;

    // Tô nền trắng để ảnh PNG trong suốt không bị chuyển thành nền đen khi xuất JPEG
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", quality);
  } catch {
    // Chỉ giữ ảnh gốc khi là định dạng AI đọc được; HEIC hoặc file lỗi thì báo để thầy cô chụp lại
    if (/^data:image\/(jpeg|png|webp);base64,/i.test(rawUrl)) return rawUrl;
    throw new Error("Không đọc được ảnh (có thể là HEIC hoặc file lỗi). Hãy dùng ảnh JPG hoặc PNG.");
  }
}

const MANUAL_CLOSE_KEY = "nextclass-manual-exam-close";



function readManualCloses(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(MANUAL_CLOSE_KEY) || "[]") as unknown;
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function rememberManualClose(examId: string, closed: boolean) {
  if (typeof window === "undefined") return;
  try {
    const ids = new Set(readManualCloses());
    if (closed) ids.add(examId);
    else ids.delete(examId);
    window.localStorage.setItem(MANUAL_CLOSE_KEY, JSON.stringify([...ids]));
  } catch {
    // Bỏ qua khi trình duyệt chặn hoặc hết dung lượng localStorage
  }
}

function saveSubmissionsSafe(nextSubs: RawSubmission[]): { ok: boolean; error?: string } {
  try {
    const saved = saveSubmissions(nextSubs) as unknown;
    if (saved === false) {
      return {
        ok: false,
        error: "Bộ nhớ trình duyệt đã đầy hoặc bị chặn, chưa lưu được bài chấm. Hãy xóa bớt đề cũ hoặc giảm ảnh.",
      };
    }
    return { ok: true };
  } catch (err) {
    const isQuota =
      err instanceof DOMException &&
      (err.name === "QuotaExceededError" || err.name === "NS_ERROR_DOM_QUOTA_REACHED");
    return {
      ok: false,
      error: isQuota
        ? "Bộ nhớ trình duyệt đã đầy, chưa lưu được bài chấm. Hãy xóa bớt đề cũ hoặc giảm ảnh."
        : "Chưa lưu được bài chấm vào bộ nhớ trình duyệt.",
    };
  }
}


function localStamp(date = new Date()) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function placeExamMenu(
  rect: { top: number; bottom: number; right: number },
  menuHeight: number,
) {
  const menuWidth = 176;
  const maxLeft = Math.max(12, window.innerWidth - menuWidth - 12);
  const left = Math.min(Math.max(12, rect.right - menuWidth), maxLeft);
  const spaceBelow = window.innerHeight - rect.bottom;
  const top =
    spaceBelow < menuHeight + 12 && rect.top > menuHeight + 12
      ? rect.top - menuHeight - 6
      : Math.min(rect.bottom + 6, Math.max(12, window.innerHeight - menuHeight - 12));
  return { top, left };
}

function placeStatusMenu(rect: { top: number; bottom: number; left: number }) {
  const menuWidth = 176;
  const menuHeight = 132;
  const maxLeft = Math.max(12, window.innerWidth - menuWidth - 12);
  const left = Math.min(Math.max(12, rect.left), maxLeft);
  const spaceBelow = window.innerHeight - rect.bottom;
  const preferredTop =
    spaceBelow < menuHeight + 12 && rect.top > menuHeight + 12
      ? rect.top - menuHeight - 6
      : rect.bottom + 6;
  const top = Math.min(preferredTop, Math.max(12, window.innerHeight - menuHeight - 12));
  return { top, left };
}

function InlineConfirm({
  message,
  confirmLabel,
  onCancel,
  onConfirm,
}: {
  message: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div
      className="absolute inset-0 z-30 flex items-end justify-center bg-[#0F172A]/45 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:items-center"
      onClick={(event) => {
        event.stopPropagation();
        onCancel();
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label={message}
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-sm rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-lg"
      >
        <p className="text-sm font-semibold text-[#0F172A]">{message}</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-11 cursor-pointer rounded-xl border border-[#E2E8F0] bg-white text-sm font-semibold text-[#334155] hover:bg-[#F8FAFC]"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="h-11 cursor-pointer rounded-xl bg-[#2563EB] text-sm font-semibold text-white hover:bg-[#1D4ED8]"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

function examPhase(
  exam: { accepting?: boolean; openAt?: string; closeAt?: string; statusChoice?: ExamStatus },
  now = "",
): ExamStatus {
  if (exam.statusChoice === "scheduled" || exam.statusChoice === "open" || exam.statusChoice === "closed") {
    return exam.statusChoice;
  }
  if (now) {
    if (exam.closeAt && exam.closeAt <= now) return "closed";
    if (exam.openAt && exam.openAt > now) return "scheduled";
  }
  if (exam.accepting === false) return "closed";
  return "open";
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
  maxEssay = 10,
): number | null {
  if (!hasEssay || !submitted) return null;
  const limit = safeMaxScore(maxEssay, 10);

  if (typeof attempt?.essayScore === "number" && Number.isFinite(attempt.essayScore)) {
    return clamp(attempt.essayScore, limit);
  }
  if (
    submission &&
    (submission.status === "reviewed" || submission.status === "ai_graded") &&
    typeof submission.totalScore === "number" &&
    Number.isFinite(submission.totalScore)
  ) {
    return clamp(submission.totalScore, limit);
  }
  if (attempt?.essayGrades && attempt.essayGrades.length > 0) {
    return clamp(
      attempt.essayGrades.reduce((sum, g) => sum + (Number.isFinite(g.score) ? g.score : 0), 0),
      limit,
    );
  }
  // Bài chưa được chấm hay duyệt thì không được coi là đã có điểm, dù đã có sẵn mảng questionGrades
  if (
    submission &&
    (submission.status === "reviewed" || submission.status === "ai_graded") &&
    submission.questionGrades &&
    submission.questionGrades.length > 0
  ) {
    return clamp(
      submission.questionGrades.reduce((sum, g) => sum + (Number.isFinite(g.score) ? g.score : 0), 0),
      limit,
    );
  }
  return null;
}

// Điểm tự luận do AI chấm nhưng giáo viên chưa duyệt (chưa bấm Lưu trong khung chấm)
function isEssayAiDraft(
  hasEssay: boolean,
  submitted: boolean,
  essayScore: number | null,
  attempt: AttemptWithEssay | null,
  submission: RawSubmission | null,
): boolean {
  return (
    hasEssay &&
    submitted &&
    essayScore !== null &&
    submission?.status === "ai_graded" &&
    typeof attempt?.essayScore !== "number"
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
  const reactId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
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
              id={`pie-grad-${reactId}-${idx}`}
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
                    fill={`url(#pie-grad-${reactId}-${slice.bandIndex})`}
                    stroke="#FFFFFF"
                    strokeWidth={2}
                  />
                ) : (
                  <path
                    d={slice.pathData}
                    fill={`url(#pie-grad-${reactId}-${slice.bandIndex})`}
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

function paperOf(exam: ExamExtended): Exam {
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
    part1Point: exam.part1Point,
    part2Point: exam.part2Point,
    part3Point: exam.part3Point,
  };
}

function scoreAttempt(attempt: DemoAttempt, paper: Exam): GradeResult {
  const maxes = getPartMaxScores(paper);
  if (attempt.manual) {
    const part1 = clamp(attempt.manual.part1, maxes.part1);
    const part2 = clamp(attempt.manual.part2, maxes.part2);
    const part3 = clamp(attempt.manual.part3, maxes.part3);
    return {
      part1,
      part2,
      part3,
      part1Max: maxes.part1,
      part2Max: maxes.part2,
      part3Max: maxes.part3,
      maxTotal: maxes.total,
      total: clamp(part1 + part2 + part3, maxes.total),
      questions: [],
    };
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
  if (!Number.isFinite(value)) return 0;
  const safeMax = Number.isFinite(max) && max >= 0 ? max : 0;
  return Math.round(Math.min(safeMax, Math.max(0, value)) * 100) / 100;
}

function formatViDate(iso: string) {
  const [year, month, day] = iso.split("-");
  if (!year || !month || !day) return iso;
  return `${day}/${month}/${year}`;
}

// Phiếu báo điểm chỉ dành cho bài đã nộp và đã được thầy cô chấm xong
function slipBlockReason(row: GradedRow): string | null {
  if (!row.submitted) return "Học sinh chưa nộp bài";
  if (row.essayPending) return "Tự luận chưa chấm";
  if (row.essayAiDraft) return "Điểm tự luận mới là nháp AI, hãy duyệt trước";
  return null;
}

type QuestionErrorItem = {
  key: string;
  label: string;
  sectionLabel: string;
  order: number;
  wrongCount: number;
  attemptedCount: number;
  wrongPercent: number;
};

function QuestionErrorCard({
  items,
  hasDetailedData,
  gradedCount,
}: {
  items: QuestionErrorItem[];
  hasDetailedData: boolean;
  gradedCount: number;
}) {
  const [expanded, setExpanded] = useState(false);

  const wrongItems = useMemo(() => items.filter((item) => item.wrongCount > 0), [items]);
  const maxWrongPercent = wrongItems.length > 0 ? wrongItems[0].wrongPercent : 0;
  const topMissed = useMemo(
    () => (maxWrongPercent > 0 ? wrongItems.filter((item) => item.wrongPercent === maxWrongPercent) : []),
    [wrongItems, maxWrongPercent],
  );

  const visibleItems = expanded ? wrongItems : wrongItems.slice(0, 5);
  const hasMore = wrongItems.length > 5;

  return (
    <div className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-4">
      <div>
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-heading text-sm font-bold text-[#0F172A]">Tỷ lệ câu sai</h3>
          <span className="text-xs font-semibold text-[#64748B] tabular-nums">
            {wrongItems.length > 0 ? `${wrongItems.length}/${items.length} câu có HS sai` : `${items.length} câu`}
          </span>
        </div>

        {gradedCount === 0 ? (
          <div className="mt-4 flex min-h-[148px] items-center justify-center rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 text-center text-xs font-medium text-[#64748B]">
            Chưa có bài nộp để thống kê câu sai.
          </div>
        ) : !hasDetailedData ? (
          <div className="mt-4 flex min-h-[148px] items-center justify-center rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 text-center text-xs font-medium text-[#64748B]">
            Chưa có chi tiết từng câu (đang dùng điểm nhập tay theo phần).
          </div>
        ) : wrongItems.length === 0 ? (
          <div className="mt-4 flex min-h-[148px] items-center justify-center rounded-xl border border-[#DCFCE7] bg-[#F0FDF4] px-4 text-center text-xs font-semibold text-[#15803D]">
            Tất cả học sinh đã nộp đều làm đúng toàn bộ các câu.
          </div>
        ) : (
          <div className="mt-3 space-y-3">
            {topMissed.length > 0 ? (
              <div className="flex items-start gap-2.5 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#E11D48]" />
                <div className="min-w-0 flex-1 text-xs leading-relaxed">
                  <span className="font-bold text-[#9F1239]">Sai nhiều nhất: </span>
                  <span className="font-heading font-extrabold text-[#0F172A]">
                    {topMissed.map((q) => `${q.label} (${q.sectionLabel})`).join(", ")}
                  </span>
                  <span className="ml-1.5 inline-flex items-center rounded-md bg-white px-1.5 py-0.5 font-heading text-[11px] font-extrabold text-[#E11D48] tabular-nums">
                    {maxWrongPercent}% ({topMissed[0].wrongCount}/{topMissed[0].attemptedCount} HS)
                  </span>
                </div>
              </div>
            ) : null}

            <div className="space-y-2">
              {visibleItems.map((item) => {
                const barColor =
                  item.wrongPercent >= 60
                    ? "#E11D48"
                    : item.wrongPercent >= 35
                      ? "#F59E0B"
                      : "#2563EB";

                return (
                  <div key={item.key} className="flex items-center gap-2.5 text-xs">
                    <div className="flex w-28 shrink-0 items-center gap-1.5 truncate">
                      <span className="font-heading font-bold text-[#0F172A]">{item.label}</span>
                      <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] font-semibold text-[#64748B]">
                        {item.sectionLabel}
                      </span>
                    </div>

                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#F1F5F9]">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.max(4, item.wrongPercent)}%`,
                          backgroundColor: barColor,
                        }}
                      />
                    </div>

                    <div className="w-20 shrink-0 text-right font-heading font-bold text-[#0F172A] tabular-nums">
                      {item.wrongPercent}%{" "}
                      <span className="font-sans text-[11px] font-medium text-[#64748B]">
                        ({item.wrongCount}/{item.attemptedCount})
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {hasMore ? (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="mt-2.5 inline-flex cursor-pointer items-center justify-center gap-1 self-end rounded-lg px-2 py-1 text-xs font-semibold text-[#2563EB] hover:bg-[#EFF6FF]"
        >
          <span>{expanded ? "Thu gọn" : `Xem tất cả ${wrongItems.length} câu sai`}</span>
          {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      ) : null}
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
  const committingRef = useRef(false);

  useEffect(() => {
    setText(value == null ? "" : formatScore(value));
  }, [value]);

  function commit(raw: string) {
    const cleaned = raw.replace(/\s/g, "").replace(",", ".");
    const parsed = Number(cleaned);
    // Số âm là gõ nhầm: giữ điểm cũ, không lưu thành 0
    if (!cleaned || !Number.isFinite(parsed) || parsed < 0) {
      setText(value == null ? "" : formatScore(value));
      return;
    }
    const next = clamp(parsed, max);
    setText(formatScore(next));
    // Không ghi đè thành điểm manual nếu giá trị thực tế không thay đổi
    if (value !== null && Math.abs(next - clamp(value, max)) < 1e-6) {
      return;
    }
    onCommit(next);
  }

  return (
    <input
      value={text}
      inputMode="decimal"
      aria-label={`Điểm tối đa ${max}`}
      onChange={(event) => setText(event.target.value)}
      onBlur={(event) => {
        if (committingRef.current) {
          committingRef.current = false;
          return;
        }
        commit(event.currentTarget.value);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          committingRef.current = true;
          commit(event.currentTarget.value);
          event.currentTarget.blur();
          committingRef.current = false;
        }
      }}
      className="h-10 w-16 rounded-xl border border-[#E2E8F0] px-2 text-base md:h-8 md:text-sm"
    />
  );
}
export function GradePanel({
  classId,
  classLabel,
  subject,
  teacher,
  students,
  exams,
  attempts,
  viewMode: controlledViewMode,
  onViewModeChange,
  onSaveExam,
  onDeleteExam,
  onDeleteAttempt,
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
  viewMode?: "archive" | "grading";
  onViewModeChange?: (mode: "archive" | "grading") => void;
  onSaveExam: (exam: StoredExam) => void;
  onDeleteExam?: (examId: string) => void;
  onDeleteAttempt?: (examId: string, studentId: string) => void;
  onExamAccess: (examId: string, patch: { accepting?: boolean; reveal?: boolean; statusChoice?: ExamStatus }) => void;
  onAttempt: (attempt: DemoAttempt) => void;
}) {
  const [examId, setExamId] = useState("");
  const [internalViewMode, setInternalViewMode] = useState<"archive" | "grading">("archive");
  const viewMode = controlledViewMode ?? internalViewMode;
  const setViewMode = onViewModeChange ?? setInternalViewMode;
  const [creatorOpen, setCreatorOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<ExamExtended | null>(null);
  const [copiedExamId, setCopiedExamId] = useState<string | null>(null);
  const [copyingExamId, setCopyingExamId] = useState<string | null>(null);
  const [confirmRetryId, setConfirmRetryId] = useState<string | null>(null);
  const [slipId, setSlipId] = useState<string | null>(null);
  const [essayDrawerStudentId, setEssayDrawerStudentId] = useState<string | null>(null);
  const [examViewerOpen, setExamViewerOpen] = useState(false);

  const [originUrl, setOriginUrl] = useState("");
  const [nowStamp, setNowStamp] = useState("");
  const [hoveredBand, setHoveredBand] = useState<string | null>(null);
  const [submissions, setSubmissions] = useState<RawSubmission[]>([]);
  const [submitLoadNote, setSubmitLoadNote] = useState("");
  const [refreshingSubs, setRefreshingSubs] = useState(false);
  const [unseenByExam, setUnseenByExam] = useState<Record<string, string[]>>({});
  const [submissionIdByStudent, setSubmissionIdByStudent] = useState<Record<string, string>>({});
  const attemptsRef = useRef(attempts);
  const studentsRef = useRef(students);
  const examsRef = useRef(exams);
  const onAttemptRef = useRef(onAttempt);
  const onDeleteAttemptRef = useRef(onDeleteAttempt);
  const teacherUserIdRef = useRef<string | null>(null);
  attemptsRef.current = attempts;
  studentsRef.current = students;
  examsRef.current = exams;
  onAttemptRef.current = onAttempt;
  onDeleteAttemptRef.current = onDeleteAttempt;

  const [archiveQuery, setArchiveQuery] = useState("");
  const [archiveStatus, setArchiveStatus] = useState<"all" | ExamStatus>("all");
  const [statusMenuId, setStatusMenuId] = useState<string | null>(null);
  const [statusMenuCoords, setStatusMenuCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [menuCoords, setMenuCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const [menuAnchor, setMenuAnchor] = useState<{ top: number; bottom: number; right: number } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletedExamIds, setDeletedExamIds] = useState<string[]>([]);
  const [statusToast, setStatusToast] = useState<StatusToastState | null>(null);
  const [errorToast, setErrorToast] = useState<string | null>(null);

  const actionMenuRef = useRef<HTMLDivElement | null>(null);
  const statusMenuRef = useRef<HTMLDivElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const sentMarks = useSentMarks();

  useEffect(() => {
    setExamId("");
    setCreatorOpen(false);
    setEditingExam(null);
    setSlipId(null);
    setEssayDrawerStudentId(null);
    setExamViewerOpen(false);
    setOpenMenuId(null);
    setStatusMenuId(null);
    setConfirmDeleteId(null);
    setArchiveQuery("");
    setArchiveStatus("all");
    setHoveredBand(null);
    setDeletedExamIds([]);
    setStatusToast(null);
    setErrorToast(null);
    setCopiedExamId(null);
  }, [classId]);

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

  useEffect(() => {
    setOriginUrl(window.location.origin);
    setNowStamp(localStamp());
    const interval = window.setInterval(() => {
      setNowStamp(localStamp());
    }, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const visibleExams = useMemo(
    () => exams.filter((item) => !deletedExamIds.includes(item.id)),
    [exams, deletedExamIds],
  );

  const exam = (visibleExams.find((item) => item.id === examId) ?? visibleExams[0] ?? null) as ExamExtended | null;
  const targetExamId = exam?.id ?? "";

  const pullSubmissions = useCallback(async (examIds?: string[]) => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data } = await supabase.auth.getUser();
    const userId = data.user?.id;
    if (!userId) return;
    teacherUserIdRef.current = userId;

    const targets = examsRef.current.filter((item) => !examIds || examIds.includes(item.id));
    if (targets.length === 0) return;

    setRefreshingSubs(true);
    let failed = false;
    const seen = readSeenSubmissions(userId);
    const nextUnseen: Record<string, string[]> = {};
    const nextIds: Record<string, string> = {};
    const loadedExamIds = new Set<string>();

    for (const item of targets) {
      const loaded = await fetchExamSubmissions(workspaceExamId(userId, item.id));
      if (!loaded.ok) {
        if (loaded.status !== 404) failed = true;
        continue;
      }
      loadedExamIds.add(item.id);
      const classStudents = studentsRef.current.filter((student) => student.classId === item.classId);
      const serverStudentIds = new Set<string>();
      for (const submission of loaded.submissions) {
        const student = classStudents.find(
          (entry) => workspaceStudentId(userId, item.classId, entry.id) === submission.studentId,
        );
        if (student) serverStudentIds.add(student.id);
      }

      const allSubs = loadSubmissions();
      const localSubmittedIds = new Set(
        allSubs.filter((row) => row.examId === item.id).map((row) => row.studentId),
      );

      for (const attempt of attemptsRef.current) {
        if (attempt.examId !== item.id) continue;
        if (serverStudentIds.has(attempt.studentId)) continue;
        if (!localSubmittedIds.has(attempt.studentId)) continue;
        onDeleteAttemptRef.current?.(item.id, attempt.studentId);
      }

      const merged = attemptsToMerge({
        userId,
        exam: item,
        students: classStudents,
        attempts: attemptsRef.current.filter((attempt) => {
          if (attempt.examId !== item.id) return true;
          if (serverStudentIds.has(attempt.studentId)) return true;
          return !localSubmittedIds.has(attempt.studentId);
        }),
        submissions: loaded.submissions,
      });
      for (const attempt of merged) onAttemptRef.current(attempt);

      let subsChanged = false;
      const keptSubs = allSubs.filter((row) => {
        if (row.examId !== item.id) return true;
        if (serverStudentIds.has(row.studentId)) return true;
        subsChanged = true;
        return false;
      });
      const nextSubs = [...keptSubs];
      const unseen: string[] = [];
      for (const submission of loaded.submissions) {
        const student = classStudents.find(
          (entry) => workspaceStudentId(userId, item.classId, entry.id) === submission.studentId,
        );
        if (!student) continue;
        nextIds[`${item.id}:${student.id}`] = submission.id;
        if (!seen.has(submission.id)) unseen.push(submission.id);

        const reviewed = submission.status === "reviewed" || submission.status === "ai_graded";
        const idx = nextSubs.findIndex((row) => row.examId === item.id && row.studentId === student.id);
        const grades = (Array.isArray(submission.questionGrades) ? submission.questionGrades : []).map(
          (grade) => ({
            questionId: grade.questionId,
            score: grade.score,
            maxScore: typeof grade.maxScore === "number" ? grade.maxScore : 0,
            stepFeedback: grade.stepFeedback ?? "",
          }),
        );
        const essayOrZero = typeof submission.essayScore === "number" ? submission.essayScore : 0;
        if (idx < 0) {
          nextSubs.push({
            id: submission.id,
            examId: item.id,
            studentId: student.id,
            submittedAt: submission.submittedAt || new Date().toISOString(),
            status: reviewed ? (submission.status as "reviewed" | "ai_graded") : "submitted",
            answers: [],
            questionGrades: reviewed ? grades : [],
            totalScore: essayOrZero,
            teacherComment: submission.comment || "",
          });
          subsChanged = true;
        } else if (reviewed && nextSubs[idx].status !== "reviewed") {
          nextSubs[idx] = {
            ...nextSubs[idx],
            status: submission.status === "ai_graded" ? "ai_graded" : "reviewed",
            questionGrades: grades.length > 0 ? grades : nextSubs[idx].questionGrades,
            totalScore: typeof submission.essayScore === "number" ? submission.essayScore : nextSubs[idx].totalScore,
            teacherComment: submission.comment || nextSubs[idx].teacherComment,
          };
          subsChanged = true;
        }
      }
      if (subsChanged) {
        const saved = saveSubmissionsSafe(nextSubs);
        if (saved.ok) {
          setSubmissions(nextSubs);
          window.dispatchEvent(new Event(EXAM_SYNC_EVENT));
        }
      }
      nextUnseen[item.id] = unseen;
    }

    setSubmissionIdByStudent((current) => {
      const mergedIds = { ...current, ...nextIds };
      for (const item of targets) {
        if (!loadedExamIds.has(item.id)) continue;
        for (const student of studentsRef.current) {
          if (student.classId !== item.classId) continue;
          const key = `${item.id}:${student.id}`;
          if (!nextIds[key]) delete mergedIds[key];
        }
      }
      return mergedIds;
    });
    setUnseenByExam((current) => ({ ...current, ...nextUnseen }));
    setSubmitLoadNote(failed ? "Chưa tải được bài nộp." : "");
    setRefreshingSubs(false);
  }, []);

  useEffect(() => {
    void pullSubmissions();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void pullSubmissions();
    }, 30000);
    function onVisible() {
      if (document.visibilityState === "visible") void pullSubmissions();
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [pullSubmissions, classId, exams.map((item) => item.id).join(",")]);

  useEffect(() => {
    if (viewMode !== "grading" || !targetExamId) return;
    void pullSubmissions([targetExamId]);
  }, [viewMode, targetExamId, pullSubmissions]);

  function markStudentSeen(localExamId: string, studentId: string) {
    const submissionId = submissionIdByStudent[`${localExamId}:${studentId}`];
    if (!submissionId) return;
    markSubmissionsSeen([submissionId], teacherUserIdRef.current);
    setUnseenByExam((current) => ({
      ...current,
      [localExamId]: (current[localExamId] ?? []).filter((id) => id !== submissionId),
    }));
  }

  function isNewSubmission(localExamId: string, studentId: string) {
    const submissionId = submissionIdByStudent[`${localExamId}:${studentId}`];
    return Boolean(submissionId && (unseenByExam[localExamId] ?? []).includes(submissionId));
  }

  useEffect(() => {
    if (!statusToast) return;
    const timer = window.setTimeout(() => {
      setStatusToast(null);
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [statusToast]);

  useEffect(() => {
    if (!errorToast) return;
    const holdMs = errorToast.includes("Link:") ? 20000 : 5000;
    const timer = window.setTimeout(() => {
      setErrorToast(null);
    }, holdMs);
    return () => window.clearTimeout(timer);
  }, [errorToast]);

  useEffect(() => {
    if (!openMenuId && !statusMenuId) return;
    function closeMenus() {
      setOpenMenuId(null);
      setStatusMenuId(null);
      setConfirmDeleteId(null);
    }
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
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") closeMenus();
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", closeMenus, true);
    window.addEventListener("resize", closeMenus);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", closeMenus, true);
      window.removeEventListener("resize", closeMenus);
    };
  }, [openMenuId, statusMenuId]);

  const paper = useMemo(() => (exam ? paperOf(exam) : null), [exam]);
  const hasObjective = Boolean(
    exam && (exam.part1.length > 0 || exam.part2.length > 0 || exam.part3.length > 0),
  );
  const hasEssay = Boolean(exam && (exam.essay?.length ?? 0) > 0);

  function commitPart(row: GradedRow, partKey: keyof ManualScore, value: number) {
    if (!exam || !paper) return;
    markStudentSeen(exam.id, row.student.id);
    const nextAttempt = withManual(exam, row.student, row.attempt, row.grade, partKey, value, paper);
    onAttempt(nextAttempt);
    const manual = (nextAttempt as AttemptWithEssay).manual;
    const essayScore = (nextAttempt as AttemptWithEssay).essayScore;
    const part1 = manual?.part1 ?? row.grade?.part1 ?? 0;
    const part2 = manual?.part2 ?? row.grade?.part2 ?? 0;
    const part3 = manual?.part3 ?? row.grade?.part3 ?? 0;
    const essay = typeof essayScore === "number" ? essayScore : 0;
    void patchSubmissionScores(exam.id, exam.classId, row.student.id, {
      part1Score: part1,
      part2Score: part2,
      part3Score: part3,
      totalScore: Math.round((part1 + part2 + part3 + essay) * 100) / 100,
    }).then((ok) => {
      if (!ok) setErrorToast("Đã lưu trên máy. Chưa ghi được điểm lên máy chủ.");
    });
  }

  const classAttempts = useMemo(
    () => (targetExamId ? attempts.filter((item) => item.examId === targetExamId) : []),
    [attempts, targetExamId],
  );
  const classSubmissions = useMemo(
    () => (targetExamId ? submissions.filter((item) => item.examId === targetExamId) : []),
    [submissions, targetExamId],
  );

  const rows: GradedRow[] = useMemo(() => {
    if (!paper || !exam) return [];
    const objMax = hasObjective ? getPartMaxScores(paper).total : 0;
    const essayMax = hasEssay
      ? (exam.essay ?? []).reduce((sum, q) => sum + safeMaxScore(q.maxScore, 0), 0)
      : 0;
    const totalMax = objMax + essayMax;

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

      const essayScore = resolveEssayScore(
        hasEssay,
        submitted,
        attempt,
        submission,
        essayMax > 0 ? essayMax : 10,
      );
      const essayPending = hasEssay && submitted && essayScore === null;
      const essayAiDraft = isEssayAiDraft(hasEssay, submitted, essayScore, attempt, submission);

      let totalScore: number | null = null;
      if (submitted && !essayPending) {
        const objectiveVal = grade?.total ?? 0;
        totalScore = clamp(objectiveVal + (essayScore ?? 0), totalMax > 0 ? totalMax : 10);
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

    // Nháp AI chưa duyệt không tham gia xếp hạng, tránh hạng đổi khi giáo viên sửa điểm
    const submittedTotals = baseRows
      .filter((r) => r.submitted && !r.essayPending && !r.essayAiDraft && r.totalScore !== null)
      .map((r) => r.totalScore ?? 0);

    return baseRows.map((row) => ({
      ...row,
      rank:
        row.submitted && !row.essayPending && !row.essayAiDraft && row.totalScore !== null
          ? rankFor(submittedTotals, row.totalScore)
          : null,
    }));
  }, [students, classAttempts, classSubmissions, paper, exam, hasObjective, hasEssay]);

  const gradedRows = useMemo(
    () =>
      rows.filter(
        (row) =>
          row.submitted && !row.essayPending && !row.essayAiDraft && row.totalScore !== null,
      ),
    [rows],
  );
  const allSubmittedRows = useMemo(() => rows.filter((row) => row.submitted), [rows]);
  const pendingEssayCount = useMemo(() => rows.filter((row) => row.essayPending).length, [rows]);
  const aiDraftCount = useMemo(() => rows.filter((row) => row.essayAiDraft).length, [rows]);

  const examTotalMax = useMemo(() => {
    if (!exam || !paper) return 10;
    const objMax = hasObjective ? getPartMaxScores(paper).total : 0;
    const essayMax = hasEssay
      ? (exam.essay ?? []).reduce((sum, q) => sum + safeMaxScore(q.maxScore, 0), 0)
      : 0;
    const total = objMax + essayMax;
    return total > 0 ? total : 10;
  }, [exam, paper, hasObjective, hasEssay]);

  const totals = gradedRows.map((row) => row.totalScore ?? 0);
  // Phổ điểm luôn tính theo thang 10, kể cả khi đề có tổng điểm khác 10
  const totalsOn10 = totals.map((value) =>
    examTotalMax === 10 ? value : Math.round(((value * 10) / examTotalMax) * 100) / 100,
  );
  const counts = bands.map((band) => {
    const count = totalsOn10.filter(band.match).length;
    const percent = totals.length ? Math.round((count / totals.length) * 100) : 0;
    return { ...band, count, percent };
  });

  const questionErrorStats = useMemo(() => {
    if (!exam || !paper) {
      return { items: [], hasDetailedData: false, gradedCount: 0 };
    }

    type StatBucket = {
      key: string;
      label: string;
      sectionLabel: string;
      order: number;
      wrongCount: number;
      attemptedCount: number;
    };

    const map = new Map<string, StatBucket>();
    let orderCounter = 0;

    paper.part1.forEach((q) => {
      const key = `I-${q.id}`;
      map.set(key, {
        key,
        label: `Câu ${q.id}`,
        sectionLabel: "Phần I",
        order: orderCounter++,
        wrongCount: 0,
        attemptedCount: 0,
      });
    });

    paper.part2.forEach((q) => {
      const key = `II-${q.id}`;
      map.set(key, {
        key,
        label: `Câu ${q.id}`,
        sectionLabel: "Phần II",
        order: orderCounter++,
        wrongCount: 0,
        attemptedCount: 0,
      });
    });

    paper.part3.forEach((q) => {
      const key = `III-${q.id}`;
      map.set(key, {
        key,
        label: `Câu ${q.id}`,
        sectionLabel: "Phần III",
        order: orderCounter++,
        wrongCount: 0,
        attemptedCount: 0,
      });
    });

    (exam.essay ?? []).forEach((eq, idx) => {
      const key = `essay-${eq.id}`;
      map.set(key, {
        key,
        label: `Tự luận ${idx + 1}`,
        sectionLabel: "Tự luận",
        order: orderCounter++,
        wrongCount: 0,
        attemptedCount: 0,
      });
    });

    let hasDetailedData = false;

    allSubmittedRows.forEach((row) => {
      if (row.grade && row.grade.questions.length > 0) {
        hasDetailedData = true;
        row.grade.questions.forEach((q) => {
          const key = `${q.section}-${q.id}`;
          const bucket = map.get(key);
          if (!bucket) return;
          bucket.attemptedCount += 1;
          if (!q.correct) {
            bucket.wrongCount += 1;
          }
        });
      }

      if (hasEssay && row.essayScore !== null && !row.essayAiDraft) {
        const essayGrades = getExistingEssayGrades(row);
        (exam.essay ?? []).forEach((eq) => {
          const found = essayGrades.find((g) => g.questionId === eq.id);
          if (!found) return;
          const bucket = map.get(`essay-${eq.id}`);
          if (!bucket) return;
          hasDetailedData = true;
          bucket.attemptedCount += 1;
          if (found.score < safeMaxScore(eq.maxScore, 0)) {
            bucket.wrongCount += 1;
          }
        });
      }
    });

    const items = Array.from(map.values())
      .filter((item) => item.attemptedCount > 0)
      .map((item) => ({
        ...item,
        wrongPercent: Math.round((item.wrongCount / item.attemptedCount) * 100),
      }))
      .sort((a, b) => {
        if (b.wrongPercent !== a.wrongPercent) return b.wrongPercent - a.wrongPercent;
        if (b.wrongCount !== a.wrongCount) return b.wrongCount - a.wrongCount;
        return a.order - b.order;
      });

    return {
      items,
      hasDetailedData,
      gradedCount: hasDetailedData ? allSubmittedRows.length : gradedRows.length,
    };
  }, [exam, paper, allSubmittedRows, gradedRows.length, hasEssay]);

  const visibleParts = useMemo(() => {
    if (!exam) return [];
    const maxes = getPartMaxScores(exam);
    const list: { key: keyof ManualScore; label: string; max: number }[] = [];
    if (exam.part1.length > 0) list.push({ key: "part1", label: "Trắc nghiệm", max: maxes.part1 });
    if (exam.part2.length > 0) list.push({ key: "part2", label: "Đúng / Sai", max: maxes.part2 });
    if (exam.part3.length > 0) list.push({ key: "part3", label: "Trả lời ngắn", max: maxes.part3 });
    return list;
  }, [exam]);

  const archiveItems = useMemo(() => {
    const q = archiveQuery.trim().toLowerCase();
    const refNow = nowStamp || undefined;
    const rankOrder: Record<ExamStatus, number> = { open: 0, scheduled: 1, closed: 2 };

    return visibleExams
      .map((rawItem) => {
        const item = rawItem as ExamExtended;
        const itemPaper = paperOf(item);
        const itemHasEssay = (item.essay?.length ?? 0) > 0;
        const itemHasObj =
          item.part1.length > 0 || item.part2.length > 0 || item.part3.length > 0;
        const itemObjMax = itemHasObj ? getPartMaxScores(itemPaper).total : 0;
        const itemEssayMax = itemHasEssay
          ? (item.essay ?? []).reduce((sum, eq) => sum + safeMaxScore(eq.maxScore, 0), 0)
          : 0;
        const itemTotalMax = itemObjMax + itemEssayMax;
        const itemAttempts = attempts.filter((a) => a.examId === item.id);
        const itemSubs = submissions.filter((s) => s.examId === item.id);

        const submittedStudents = students.filter(
          (s) =>
            itemAttempts.some((a) => a.studentId === s.id) ||
            itemSubs.some((sub) => sub.studentId === s.id),
        );

        const itemScores: number[] = [];
        let pendingCount = 0;

        submittedStudents.forEach((s) => {
          const att = (itemAttempts.find((a) => a.studentId === s.id) ??
            null) as AttemptWithEssay | null;
          const sub = itemSubs.find((x) => x.studentId === s.id) ?? null;
          const essScore = resolveEssayScore(
            itemHasEssay,
            true,
            att,
            sub,
            itemEssayMax > 0 ? itemEssayMax : 10,
          );
          // Chưa chấm hoặc mới là nháp AI thì chưa tính vào điểm trung bình
          if (
            itemHasEssay &&
            (essScore === null || isEssayAiDraft(itemHasEssay, true, essScore, att, sub))
          ) {
            pendingCount += 1;
            return;
          }
          const objScore = att && itemHasObj ? scoreAttempt(att, itemPaper).total : 0;
          itemScores.push(clamp(objScore + (essScore ?? 0), itemTotalMax > 0 ? itemTotalMax : 10));
        });

        const avgScore =
          itemScores.length > 0
            ? itemScores.reduce((sum, val) => sum + val, 0) / itemScores.length
            : null;
        return {
          exam: item,
          phase: examPhase(item, refNow),
          submittedCount: submittedStudents.length,
          pendingCount,
          avgScore,
        };
      })
      .filter(({ exam: item, phase }) => {
        if (q && !item.title.toLowerCase().includes(q)) return false;
        if (archiveStatus !== "all" && phase !== archiveStatus) return false;
        return true;
      })
      .sort((a, b) => rankOrder[a.phase] - rankOrder[b.phase]);
  }, [visibleExams, attempts, submissions, students, archiveQuery, archiveStatus, nowStamp]);

  const closedCount = useMemo(
    () => archiveItems.filter((entry) => entry.phase === "closed").length,
    [archiveItems],
  );

  const firstClosedIndex = useMemo(
    () => archiveItems.findIndex((entry) => entry.phase === "closed"),
    [archiveItems],
  );

  const activeMenuExam = useMemo(
    () => (openMenuId ? (visibleExams.find((item) => item.id === openMenuId) as ExamExtended | undefined) ?? null : null),
    [openMenuId, visibleExams],
  );

  const deleteSubCount = useMemo(
    () =>
      activeMenuExam ? submissions.filter((item) => item.examId === activeMenuExam.id).length : 0,
    [activeMenuExam, submissions],
  );

  const activeStatusExam = useMemo(
    () =>
      statusMenuId ? (visibleExams.find((item) => item.id === statusMenuId) as ExamExtended | undefined) ?? null : null,
    [statusMenuId, visibleExams],
  );

  useEffect(() => {
    const now = nowStamp || localStamp();
    const manual = new Set(readManualCloses());
    visibleExams.forEach((rawExam) => {
      const item = rawExam as ExamExtended;
      if (item.statusChoice === "closed" || manual.has(item.id)) return;
      if (item.closeAt && item.closeAt <= now && item.accepting !== false) {
        onExamAccess(item.id, { accepting: false, statusChoice: "closed" });
        void syncExamOpenFlag(item.id, false);
        return;
      }
      if (item.statusChoice === "open") return;
      if (!item.openAt || item.accepting !== false) return;
      const inWindow = item.openAt <= now && (!item.closeAt || item.closeAt > now);
      if (inWindow) {
        onExamAccess(item.id, { accepting: true, statusChoice: "open" });
        void syncExamOpenFlag(item.id, true);
      }
    });
  }, [visibleExams, onExamAccess, nowStamp]);

  async function syncExamOpenFlag(localExamId: string, isOpen: boolean) {
    await flushWorkspaceToServer();
    const ok = await patchExamOpen(localExamId, isOpen);
    if (!ok) setErrorToast("Đã đổi trên máy. Chưa cập nhật được trạng thái đề trên máy chủ.");
    return ok;
  }

  async function copyTextKeepingGesture(textPromise: Promise<string>): Promise<boolean> {
    const blobPromise = textPromise.then((text) => new Blob([text], { type: "text/plain" }));
    void blobPromise.catch(() => undefined);
    void textPromise.catch(() => undefined);
    if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
      try {
        await navigator.clipboard.write([new ClipboardItem({ "text/plain": blobPromise })]);
        return true;
      } catch {
        // Safari/Zalo có thể từ chối Promise; thử lại sau khi đã có chữ.
      }
    }
    try {
      const text = await textPromise;
      if (!navigator.clipboard?.writeText) return false;
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }

  async function copyLinkFor(target: StoredExam) {
    const base = originUrl || window.location.origin;
    const slug = examSlug(target);
    const url = `${base}/thi/${slug}`;
    setCopyingExamId(target.id);

    const ready = (async () => {
      const pushed = await flushWorkspaceToServer();
      if (!pushed) return { ok: false as const, url, status: "" };
      const check = await fetch(`/api/thi/${encodeURIComponent(slug)}`, { cache: "no-store" });
      if (!check.ok) return { ok: false as const, url, status: "" };
      let status = "open";
      try {
        const payload = (await check.json()) as { status?: string };
        if (payload.status) status = payload.status;
      } catch {
        status = "open";
      }
      return { ok: true as const, url, status };
    })();

    const textPromise = ready.then((result) => {
      if (!result.ok) throw new Error("server");
      return result.url;
    });
    const clipboardWrite = copyTextKeepingGesture(textPromise);

    try {
      const result = await ready;
      const copied = await clipboardWrite;
      if (!result.ok) {
        setCopiedExamId(null);
        setErrorToast("Chưa đưa được đề lên máy chủ. Kiểm tra mạng rồi thử lại.");
        return;
      }
      if (!copied) {
        setCopiedExamId(null);
        setErrorToast(`Đã đưa đề lên. Chưa copy được. Link: ${result.url}`);
        return;
      }
      setCopiedExamId(target.id);
      if (result.status === "not_open") {
        setErrorToast("Đã copy link. Đề chưa tới giờ mở.");
      } else if (result.status === "closed") {
        setErrorToast("Đã copy link. Đề đang đóng.");
      }
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedExamId((prev) => (prev === target.id ? null : prev));
        copyTimerRef.current = null;
      }, 3000);
    } catch {
      setCopiedExamId(null);
      setErrorToast("Chưa đưa được đề lên máy chủ. Kiểm tra mạng rồi thử lại.");
    } finally {
      setCopyingExamId((prev) => (prev === target.id ? null : prev));
    }
  }

  function applyExamStatus(target: ExamExtended, next: ExamStatus) {
    const prev = examPhase(target, nowStamp || undefined);
    setStatusMenuId(null);
    if (prev === next) return;

    rememberManualClose(target.id, next !== "open");
    onExamAccess(target.id, { accepting: next === "open", statusChoice: next });
    const serverOpen = examServerIsOpen({
      accepting: next === "open",
      statusChoice: next,
      openAt: target.openAt,
    });
    void syncExamOpenFlag(target.id, serverOpen);
    setStatusToast({
      examId: target.id,
      title: target.title,
      prev,
      next,
    });
  }

  function handleUndoStatus() {
    if (!statusToast) return;
    rememberManualClose(statusToast.examId, statusToast.prev !== "open");
    onExamAccess(statusToast.examId, { accepting: statusToast.prev === "open", statusChoice: statusToast.prev });
    const target = visibleExams.find((item) => item.id === statusToast.examId) as ExamExtended | undefined;
    const serverOpen = examServerIsOpen({
      accepting: statusToast.prev === "open",
      statusChoice: statusToast.prev,
      openAt: target?.openAt,
    });
    void syncExamOpenFlag(statusToast.examId, serverOpen);
    setStatusToast(null);
  }

  // Ghi nhận xét giáo viên sửa trong phiếu điểm vào bài nộp đã có, để các nơi đọc từ examStore không bị lệch
  function syncTeacherComment(studentId: string, comment: string) {
    if (!exam) return;
    const allSubs = loadSubmissions();
    const idx = allSubs.findIndex((s) => s.examId === exam.id && s.studentId === studentId);
    if (idx < 0 || (allSubs[idx].teacherComment ?? "") === comment) return;
    const nextSubs = allSubs.map((s, i) => (i === idx ? { ...s, teacherComment: comment } : s));
    const saved = saveSubmissionsSafe(nextSubs);
    if (!saved.ok) {
      setErrorToast(saved.error ?? "Chưa lưu được nhận xét vào bộ nhớ trình duyệt.");
      return;
    }
    setSubmissions(nextSubs);
    window.dispatchEvent(new Event(EXAM_SYNC_EVENT));
  }

  async function handleRetryStudent(studentId: string) {
    if (!exam) return;
    const ok = await deleteSubmissionForRetry(exam.id, exam.classId, studentId);
    if (!ok) {
      setErrorToast("Chưa cho làm lại được. Kiểm tra mạng rồi thử lại.");
      return;
    }
    onDeleteAttempt?.(exam.id, studentId);
    const remaining = loadSubmissions().filter(
      (item) => !(item.examId === exam.id && item.studentId === studentId),
    );
    const saved = saveSubmissionsSafe(remaining);
    if (saved.ok) {
      setSubmissions(remaining);
      window.dispatchEvent(new Event(EXAM_SYNC_EVENT));
    }
    setConfirmRetryId(null);
    setEssayDrawerStudentId((current) => (current === studentId ? null : current));
    setSlipId((current) => (current === studentId ? null : current));
  }

  async function handleDeleteExam(targetId: string) {
    // Chưa nối onDeleteExam thì không xóa giả (chỉ ẩn cục bộ rồi đề quay lại khi tải lại trang)
    if (!onDeleteExam) return;

    onExamAccess(targetId, { accepting: false, statusChoice: "closed" });
    await flushWorkspaceToServer();
    const closed = await patchExamOpen(targetId, false);
    if (!closed) {
      setErrorToast("Chưa đóng được đề trên máy chủ. Hãy thử lại.");
      return;
    }

    // Gọi tầng lưu trữ trước; chỉ khi xóa thành công mới ẩn đề và dọn bài nộp cục bộ
    try {
      const result = onDeleteExam(targetId) as unknown;
      if (result === false) {
        setErrorToast("Chưa xóa được đề. Hãy thử lại.");
        return;
      }
    } catch {
      setErrorToast("Chưa xóa được đề. Hãy thử lại.");
      return;
    }

    setDeletedExamIds((prev) => (prev.includes(targetId) ? prev : [...prev, targetId]));
    setCopiedExamId((prev) => (prev === targetId ? null : prev));
    rememberManualClose(targetId, false);

    // Dọn bài nộp của đề đã xóa, vì ảnh tự luận dạng base64 rất nặng và dễ làm đầy localStorage
    const allSubs = loadSubmissions();
    const remainingSubs = allSubs.filter((s) => s.examId !== targetId);
    if (remainingSubs.length !== allSubs.length) {
      const saved = saveSubmissionsSafe(remainingSubs);
      if (saved.ok) {
        setSubmissions(remainingSubs);
        window.dispatchEvent(new Event(EXAM_SYNC_EVENT));
      } else {
        setErrorToast(saved.error ?? "Chưa dọn được bài nộp của đề đã xóa.");
      }
    }

    if (examId === targetId) {
      setExamId("");
      setSlipId(null);
      setEssayDrawerStudentId(null);
      setExamViewerOpen(false);
    }
    if (editingExam?.id === targetId) {
      setEditingExam(null);
      setCreatorOpen(false);
    }
    if (statusToast?.examId === targetId) {
      setStatusToast(null);
    }
    setConfirmDeleteId(null);
    setOpenMenuId(null);
  }

  function toggleStatusMenu(targetId: string, triggerEl: HTMLButtonElement) {
    if (statusMenuId === targetId) {
      setStatusMenuId(null);
      return;
    }
    const rect = triggerEl.getBoundingClientRect();
    setStatusMenuCoords(placeStatusMenu(rect));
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
    setMenuAnchor({ top: rect.top, bottom: rect.bottom, right: rect.right });
    setMenuCoords(placeExamMenu(rect, 104));
    setStatusMenuId(null);
    setConfirmDeleteId(null);
    setOpenMenuId(targetId);
  }

  useEffect(() => {
    if (!openMenuId || !menuAnchor) return;
    const menuHeight = confirmDeleteId === openMenuId ? 188 : 104;
    setMenuCoords(placeExamMenu(menuAnchor, menuHeight));
  }, [confirmDeleteId, menuAnchor, openMenuId]);

  function handleSaveEssayGrade(
    student: StoredStudent,
    questionGrades: QuestionGradeItem[],
    totalEssay: number,
    comment: string,
    goNext: boolean,
  ): string | null {
    if (!exam || !paper) return "Không tìm thấy đề kiểm tra.";
    const targetRow = rows.find((r) => r.student.id === student.id);

    const formattedGrades: ReportSubmission["questionGrades"] = questionGrades.map((item) => {
      const qMax = safeMaxScore(
        exam.essay?.find((eq) => eq.id === item.questionId)?.maxScore ?? item.maxScore,
        10,
      );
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

    const saved = saveSubmissionsSafe(nextSubs);
    if (!saved.ok) {
      const msg = saved.error ?? "Chưa lưu được bài chấm vào bộ nhớ trình duyệt.";
      setErrorToast(msg);
      return msg;
    }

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
      comment,
      manual: prevAttempt?.manual ?? null,
      ...sheet,
      ...(prevAttempt?.essayAnswers ? { essayAnswers: prevAttempt.essayAnswers } : {}),
      essayScore: totalEssay,
      essayGrades: formattedGrades,
    };

    onAttempt(nextAttempt as DemoAttempt);

    const objective = targetRow?.grade;
    const part1 = objective?.part1 ?? 0;
    const part2 = objective?.part2 ?? 0;
    const part3 = objective?.part3 ?? 0;
    void patchSubmissionScores(exam.id, exam.classId, student.id, {
      part1Score: part1,
      part2Score: part2,
      part3Score: part3,
      essayScore: totalEssay,
      totalScore: Math.round((part1 + part2 + part3 + totalEssay) * 100) / 100,
      comment,
      questionGrades: formattedGrades.map((item) => ({
        questionId: item.questionId,
        score: item.score,
        maxScore: item.maxScore,
        stepFeedback: item.stepFeedback,
      })),
    }).then((ok) => {
      if (!ok) setErrorToast("Đã lưu trên máy. Chưa ghi được điểm tự luận lên máy chủ.");
    });

    if (goNext) {
      const currentIdx = rows.findIndex((r) => r.student.id === student.id);
      const afterCurrent = currentIdx >= 0 ? rows.slice(currentIdx + 1) : rows;
      const beforeCurrent = currentIdx >= 0 ? rows.slice(0, currentIdx) : [];

      const nextReviewAfter = afterCurrent.find(
        (r) => r.submitted && (r.essayPending || r.essayAiDraft),
      );
      const nextReviewBefore = beforeCurrent.find(
        (r) => r.submitted && (r.essayPending || r.essayAiDraft),
      );
      const nextSubmittedAfter = afterCurrent.find((r) => r.submitted);

      const nextTarget = nextReviewAfter ?? nextReviewBefore ?? nextSubmittedAfter ?? null;
      if (nextTarget && nextTarget.student.id !== student.id) {
        setEssayDrawerStudentId(nextTarget.student.id);
        return null;
      }
    }

    setEssayDrawerStudentId(null);
    return null;
  }

  function handleSelectExam(nextExamId: string) {
    setExamId(nextExamId);
    setHoveredBand(null);
    setSlipId(null);
    setEssayDrawerStudentId(null);
    setExamViewerOpen(false);
  }

  return (
    <section className="mx-auto w-full max-w-6xl space-y-4 pb-16">
      {viewMode === "archive" ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
              <Archive className="h-4 w-4" />
            </span>
            <h2 className="font-heading text-base font-extrabold text-[#0F172A]">
              Kho bài ({visibleExams.length})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void pullSubmissions()}
              disabled={refreshingSubs}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-sm font-semibold text-[#334155] hover:border-[#2563EB] hover:text-[#2563EB] disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${refreshingSubs ? "animate-spin" : ""}`} />
              Làm mới
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingExam(null);
                setCreatorOpen(true);
              }}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 text-sm font-semibold text-white hover:bg-[#1D4ED8]"
            >
              <Plus className="h-4 w-4" />
              Tạo đề
            </button>
          </div>
        </div>
      ) : null}

      {submitLoadNote ? (
        <p className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-sm font-medium text-[#B91C1C]">
          {submitLoadNote}
        </p>
      ) : null}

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
                className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pr-8 pl-9 text-xs font-medium text-[#0F172A] outline-none focus:border-[#2563EB] focus:bg-white md:h-9"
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
                onChange={(e) => setArchiveStatus(e.target.value as "all" | ExamStatus)}
                className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-[#E2E8F0] bg-white pr-8 pl-3 text-xs font-medium text-[#334155] outline-none focus:border-[#2563EB] md:h-9"
              >
                <option value="all">Mọi trạng thái</option>
                <option value="open">Đang mở</option>
                <option value="scheduled">Chưa mở</option>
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
            <>
            <div className="space-y-2.5 md:hidden">
              {archiveItems.map(({ exam: item, phase, submittedCount, pendingCount, avgScore }, index) => {
                const isClosed = phase === "closed";
                const isScheduled = phase === "scheduled";
                const isCopied = copiedExamId === item.id;
                const isCopying = copyingExamId === item.id;
                const isMenuOpen = openMenuId === item.id;
                const isStatusOpen = statusMenuId === item.id;
                const totalStudents = students.length;
                const submitPercent =
                  totalStudents > 0 ? Math.min(100, Math.round((submittedCount / totalStudents) * 100)) : 0;
                const isFullSubmitted = totalStudents > 0 && submittedCount >= totalStudents;
                const showClosedDivider =
                  archiveStatus !== "closed" && index === firstClosedIndex && closedCount > 0;
                const openGrading = () => {
                  handleSelectExam(item.id);
                  setViewMode("grading");
                };

                return (
                  <Fragment key={item.id}>
                    {showClosedDivider ? (
                      <p className="px-1 pt-1 text-[11px] font-bold tracking-wide text-[#64748B] uppercase">
                        Đã kết thúc ({closedCount})
                      </p>
                    ) : null}
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={openGrading}
                      onKeyDown={(e) => {
                        if (e.target !== e.currentTarget) return;
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          openGrading();
                        }
                      }}
                      className={`cursor-pointer rounded-xl border border-[#E2E8F0] p-3.5 ${
                        isClosed ? "bg-[#FAFAFA]" : "bg-white"
                      }`}
                    >
                      <p
                        className={`font-heading text-sm leading-snug break-words ${
                          isClosed ? "font-semibold text-[#64748B]" : "font-bold text-[#0F172A]"
                        }`}
                      >
                        {item.title}
                      </p>
                      <div className="mt-2">
                        <button
                          type="button"
                          aria-haspopup="menu"
                          aria-expanded={isStatusOpen}
                          data-status-menu-trigger="true"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleStatusMenu(item.id, e.currentTarget);
                          }}
                          className={`inline-flex h-10 cursor-pointer items-center gap-1 rounded-full px-2.5 text-xs font-semibold transition ${
                            isClosed
                              ? "bg-[#FEF2F2] text-[#B91C1C] hover:bg-[#FEE2E2]"
                              : isScheduled
                                ? "bg-[#FFFBEB] text-[#B45309] hover:bg-[#FEF3C7]"
                                : "bg-[#ECFDF5] text-[#15803D] hover:bg-[#D1FAE5]"
                          }`}
                        >
                          {isScheduled ? (
                            <>
                              <Clock className="h-3 w-3" />
                              <span>Chưa mở</span>
                              <ChevronDown className="h-3 w-3 opacity-75" />
                            </>
                          ) : isClosed ? (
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
                      </div>
                      <div className="mt-2">
                        <span
                          className={`block text-xs font-semibold tabular-nums ${
                            isClosed ? "text-[#64748B]" : "text-[#0F172A]"
                          }`}
                        >
                          Đã nộp {submittedCount}/{totalStudents}
                        </span>
                        {(unseenByExam[item.id] ?? []).length > 0 ? (
                          <span className="mt-1 inline-flex rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-bold text-[#2563EB]">
                            Mới nộp {(unseenByExam[item.id] ?? []).length}
                          </span>
                        ) : null}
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
                      <p
                        className="mt-2 text-xs text-[#64748B]"
                        title={pendingCount > 0 ? `${pendingCount} bài tự luận chờ chấm` : undefined}
                      >
                        ĐTB{" "}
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
                      </p>
                      <p className={`mt-2 text-xs tabular-nums ${item.openAt ? "font-medium text-[#334155]" : "text-[#94A3B8]"}`}>
                        Mở: {item.openAt ? formatScheduleLabel(item.openAt) : "—"}
                      </p>
                      <p className={`mt-0.5 text-xs tabular-nums ${item.closeAt ? "font-medium text-[#334155]" : "text-[#94A3B8]"}`}>
                        Đóng: {item.closeAt ? formatScheduleLabel(item.closeAt) : "—"}
                      </p>
                      <div className="mt-3 flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isCopying}
                          onClick={(e) => {
                            e.stopPropagation();
                            void copyLinkFor(item);
                          }}
                          className={`inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition disabled:cursor-wait disabled:opacity-70 ${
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
                          <span>{isCopying ? "Đang đưa đề lên..." : isCopied ? "Đã copy" : "Copy link"}</span>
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
                          className={`grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-lg border transition ${
                            isMenuOpen
                              ? "border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]"
                              : "border-[#E2E8F0] bg-white text-[#475569] hover:border-[#CBD5E1] hover:text-[#0F172A]"
                          }`}
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </Fragment>
                );
              })}
            </div>

            <div className="hidden overflow-x-auto rounded-xl border border-[#E2E8F0] md:block">
              <table className="w-full min-w-[860px] border-collapse text-left text-xs lg:table-fixed">
                <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]">
                  <tr className="h-10">
                    <th className="w-[22%] px-3.5 font-semibold">Tên đề</th>
                    <th className="w-32 px-3.5 font-semibold">Trạng thái</th>
                    <th className="w-28 px-3.5 font-semibold">Đã nộp</th>
                    <th className="w-16 px-3.5 font-semibold">ĐTB</th>
                    <th className="px-3.5 font-semibold">Thời gian mở</th>
                    <th className="px-3.5 font-semibold">Thời gian đóng</th>
                    <th className="w-44 px-3.5 text-right font-semibold">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {archiveItems.map(({ exam: item, phase, submittedCount, pendingCount, avgScore }, index) => {
                    const isClosed = phase === "closed";
                    const isScheduled = phase === "scheduled";
                    const isCopied = copiedExamId === item.id;
                    const isCopying = copyingExamId === item.id;
                    const isMenuOpen = openMenuId === item.id;
                    const isStatusOpen = statusMenuId === item.id;
                    const totalStudents = students.length;
                    const submitPercent =
                      totalStudents > 0 ? Math.min(100, Math.round((submittedCount / totalStudents) * 100)) : 0;
                    const isFullSubmitted = totalStudents > 0 && submittedCount >= totalStudents;
                    const showClosedDivider =
                      archiveStatus !== "closed" && index === firstClosedIndex && closedCount > 0;

                    const openGrading = () => {
                      handleSelectExam(item.id);
                      setViewMode("grading");
                    };

                    return (
                      <Fragment key={item.id}>
                        {showClosedDivider ? (
                          <tr className="border-y border-[#E2E8F0] bg-[#F8FAFC]">
                            <td
                              colSpan={7}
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
                            if (e.target !== e.currentTarget) return;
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
                            <span
                              className={`font-heading text-sm leading-snug ${
                                isClosed ? "font-semibold text-[#64748B]" : "font-bold text-[#0F172A]"
                              }`}
                            >
                              {item.title}
                            </span>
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
                                  : isScheduled
                                    ? "bg-[#FFFBEB] text-[#B45309] hover:bg-[#FEF3C7]"
                                    : "bg-[#ECFDF5] text-[#15803D] hover:bg-[#D1FAE5]"
                              }`}
                            >
                              {isScheduled ? (
                                <>
                                  <Clock className="h-3 w-3" />
                                  <span>Chưa mở</span>
                                  <ChevronDown className="h-3 w-3 opacity-75" />
                                </>
                              ) : isClosed ? (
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
                              {(unseenByExam[item.id] ?? []).length > 0 ? (
                                <span className="mt-1 inline-flex rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-bold text-[#2563EB]">
                                  Mới nộp {(unseenByExam[item.id] ?? []).length}
                                </span>
                              ) : null}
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

                          <td
                            className="px-3.5 py-3"
                            title={pendingCount > 0 ? `${pendingCount} bài tự luận chờ chấm` : undefined}
                          >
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
                            <span className={`tabular-nums ${item.openAt ? "font-medium text-[#334155]" : "text-[#94A3B8]"}`}>
                              {item.openAt ? formatScheduleLabel(item.openAt) : "—"}
                            </span>
                          </td>

                          <td className="px-3.5 py-3">
                            <span className={`tabular-nums ${item.closeAt ? "font-medium text-[#334155]" : "text-[#94A3B8]"}`}>
                              {item.closeAt ? formatScheduleLabel(item.closeAt) : "—"}
                            </span>
                          </td>

                          <td className="px-3.5 py-3">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                disabled={isCopying}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void copyLinkFor(item);
                                }}
                                className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition disabled:cursor-wait disabled:opacity-70 ${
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
                                <span>{isCopying ? "Đang đưa đề lên..." : isCopied ? "Đã copy" : "Copy link"}</span>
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
            </>
          )}

          {activeStatusExam ? (
            <div
              ref={statusMenuRef}
              role="menu"
              style={{ top: statusMenuCoords.top, left: statusMenuCoords.left }}
              onClick={(e) => e.stopPropagation()}
              className="fixed z-50 w-44 rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-lg"
            >
              {([
                ["scheduled", "Chưa mở", "text-[#B45309] hover:bg-[#FFFBEB]", Clock],
                ["open", "Đang mở", "text-[#15803D] hover:bg-[#ECFDF5]", Unlock],
                ["closed", "Kết thúc", "text-[#B91C1C] hover:bg-[#FEF2F2]", Lock],
              ] as const).map(([value, label, tone, Icon]) => {
                const selected = examPhase(activeStatusExam, nowStamp || undefined) === value;
                return (
                  <button
                    key={value}
                    type="button"
                    role="menuitem"
                    onClick={() => applyExamStatus(activeStatusExam, value)}
                    className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-semibold ${tone}`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Icon className="h-3.5 w-3.5" />
                      <span>{label}</span>
                    </span>
                    {selected ? <Check className="h-3.5 w-3.5" /> : null}
                  </button>
                );
              })}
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
                <span>Sửa đề</span>
              </button>

              {onDeleteExam ? (
                <>
                  <div className="my-1 border-t border-[#F1F5F9]" />

                  {confirmDeleteId === activeMenuExam.id ? (
                    <div className="space-y-1.5 rounded-lg bg-[#FEF2F2] p-2">
                      <p className="text-[11px] font-semibold text-[#991B1B]">
                        Đề sẽ biến mất trên máy thầy cô. Link học sinh bị đóng. Bài nộp trên máy chủ vẫn giữ.
                      </p>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleDeleteExam(activeMenuExam.id)}
                          className="min-h-11 flex-1 cursor-pointer rounded-md bg-[#DC2626] px-2 text-xs font-semibold text-white hover:bg-[#B91C1C]"
                        >
                          Xóa
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-11 flex-1 cursor-pointer rounded-md border border-[#E2E8F0] bg-white px-2 text-xs font-medium text-[#64748B]"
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
                      <span>Xóa đề</span>
                    </button>
                  )}
                </>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {statusToast ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-xl border border-[#1E293B] bg-[#0F172A] px-3.5 py-2 text-xs text-white shadow-lg"
        >
          <span className="min-w-0 max-w-[220px] truncate font-medium sm:max-w-[260px]">
            {statusToast.next === "open"
              ? `Đã mở phiếu "${statusToast.title}"`
              : statusToast.next === "scheduled"
                ? `Đã chuyển phiếu "${statusToast.title}" sang chưa mở`
                : `Đã kết thúc phiếu "${statusToast.title}"`}
          </span>
          <button
            type="button"
            onClick={handleUndoStatus}
            className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-white/15 px-3 text-xs font-semibold text-white transition hover:bg-white/25 md:h-8"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Hoàn tác</span>
          </button>
          <button
            type="button"
            aria-label="Đóng thông báo"
            onClick={() => setStatusToast(null)}
            className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-lg text-[#94A3B8] hover:text-white md:h-8 md:w-8"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {errorToast ? (
        <div
          role="alert"
          aria-live="assertive"
          className={`fixed left-4 right-4 z-50 flex items-start gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2 text-xs font-semibold text-[#991B1B] shadow-lg sm:left-auto sm:max-w-[min(420px,calc(100vw-2rem))] ${
            statusToast
              ? "bottom-[calc(5.75rem+env(safe-area-inset-bottom))]"
              : "bottom-[max(1rem,env(safe-area-inset-bottom))]"
          }`}
        >
          <span className="min-w-0 flex-1 break-all py-2">{errorToast}</span>
          <button
            type="button"
            aria-label="Đóng cảnh báo"
            onClick={() => setErrorToast(null)}
            className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-lg text-[#DC2626] hover:text-[#991B1B] md:h-8 md:w-8"
          >
            <X className="h-4 w-4" />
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
              <MenuSelect
                ariaLabel="Bài kiểm tra"
                searchable
                searchPlaceholder="Tìm bài kiểm tra"
                className="w-72 max-w-[80vw]"
                value={exam.id}
                onChange={handleSelectExam}
                options={visibleExams.map((item) => ({
                  value: item.id,
                  label: item.title,
                  hint: formatViDate(item.date),
                  search: item.title,
                }))}
              />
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

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void pullSubmissions([exam.id])}
              disabled={refreshingSubs}
              className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#334155] transition hover:border-[#2563EB] hover:text-[#2563EB] disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshingSubs ? "animate-spin" : ""}`} />
              Làm mới
            </button>
            {exam.examFileUrl ? (
              <button
                type="button"
                onClick={() => setExamViewerOpen(true)}
                className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#334155] transition hover:border-[#2563EB] hover:text-[#2563EB]"
              >
                <FileText className="h-3.5 w-3.5 text-[#2563EB]" />
                Xem đề
              </button>
            ) : null}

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
        </div>
      ) : null}

      {viewMode === "grading" && exam && paper ? (
        <>
          <div className="grid gap-3 lg:grid-cols-2">
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-heading text-sm font-bold text-[#0F172A]">
                  Phổ điểm
                  {examTotalMax !== 10 ? (
                    <span className="ml-1.5 font-sans text-[11px] font-medium text-[#64748B]">
                      (quy đổi thang 10)
                    </span>
                  ) : null}
                </h3>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#64748B] tabular-nums">
                  <span>
                    {totals.length}/{students.length} HS
                  </span>
                  {pendingEssayCount > 0 ? (
                    <span className="rounded-md bg-[#FFFBEB] px-1.5 py-0.5 text-[11px] font-bold text-[#B45309]">
                      {pendingEssayCount} chờ chấm
                    </span>
                  ) : null}
                  {aiDraftCount > 0 ? (
                    <span className="rounded-md bg-[#ECFEFF] px-1.5 py-0.5 text-[11px] font-bold text-[#0E7490]">
                      {aiDraftCount} nháp AI chưa duyệt
                    </span>
                  ) : null}
                </div>
              </div>
              <ScorePieChart
                bands={counts}
                totalGraded={totals.length}
                hoveredBand={hoveredBand}
                onHoverBand={setHoveredBand}
              />
            </div>

            <QuestionErrorCard
              items={questionErrorStats.items}
              hasDetailedData={questionErrorStats.hasDetailedData}
              gradedCount={questionErrorStats.gradedCount}
            />
          </div>

          <div className="space-y-2.5 md:hidden">
            {rows.length === 0 ? (
              <div className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-6 text-sm text-[#64748B]">
                Lớp chưa có học sinh. Thêm học sinh ở Danh sách lớp.
              </div>
            ) : (
              rows.map((row) => (
                <div key={row.student.id} className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 font-semibold text-[#0F172A]">
                      <button
                        type="button"
                        onClick={() => exam && markStudentSeen(exam.id, row.student.id)}
                        className="break-words text-left"
                      >
                        {row.student.name}
                      </button>
                      {exam && isNewSubmission(exam.id, row.student.id) ? (
                        <span className="ml-1.5 rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-semibold text-[#2563EB]">
                          Mới nộp
                        </span>
                      ) : null}
                      {exam && sentMarks.sent[`grade:${exam.id}:${row.student.id}`] ? (
                        <span className="ml-1.5 rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[11px] font-semibold text-[#15803D]">
                          Đã gửi
                        </span>
                      ) : null}
                    </p>
                    {row.submitted && !row.essayPending && row.rank ? (
                      <span
                        className={`inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-md px-1.5 text-xs font-bold tabular-nums ${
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
                      <span className="text-xs text-[#94A3B8]">—</span>
                    )}
                  </div>
                  {visibleParts.length > 0 ? (
                    <div
                      className={`mt-2 grid gap-2 ${
                        visibleParts.length === 1
                          ? "grid-cols-1"
                          : visibleParts.length === 2
                            ? "grid-cols-2"
                            : "grid-cols-3"
                      }`}
                    >
                      {visibleParts.map((part) => (
                        <label key={part.key} className="min-w-0">
                          <span className="mb-1 block text-[11px] text-[#64748B]">
                            {part.key === "part1" ? "Phần I" : part.key === "part2" ? "Phần II" : "Phần III"}
                            {Number.isFinite(part.max) ? ` / ${formatScore(part.max)}` : ""}
                          </span>
                          <PartField
                            key={`${row.student.id}-${part.key}-${row.grade?.[part.key] ?? "empty"}`}
                            value={row.grade?.[part.key] ?? null}
                            max={part.max}
                            onCommit={(value) => commitPart(row, part.key, value)}
                          />
                        </label>
                      ))}
                    </div>
                  ) : null}
                  {hasEssay ? (
                    <div className="mt-2">
                      {!row.submitted ? (
                        <span className="text-xs text-[#94A3B8]">Tự luận —</span>
                      ) : row.essayPending ? (
                        <button
                          type="button"
                          onClick={() => setEssayDrawerStudentId(row.student.id)}
                          className="inline-flex h-10 cursor-pointer items-center rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-2.5 text-xs font-bold text-[#B45309] transition hover:border-[#F59E0B] hover:bg-[#FEF3C7]"
                        >
                          Chờ chấm
                        </button>
                      ) : row.essayAiDraft ? (
                        <button
                          type="button"
                          onClick={() => setEssayDrawerStudentId(row.student.id)}
                          className="inline-flex h-10 cursor-pointer items-center gap-1 rounded-xl border border-[#A5F3FC] bg-[#ECFEFF] px-2.5 text-xs font-bold text-[#0E7490] tabular-nums transition hover:border-[#06B6D4]"
                        >
                          <Sparkles className="h-3 w-3 text-[#06B6D4]" />
                          <span>{formatScore(row.essayScore ?? 0)}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setEssayDrawerStudentId(row.student.id)}
                          className="inline-flex h-10 min-w-16 cursor-pointer items-center justify-center rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/60 px-2 text-sm font-bold text-[#1D4ED8] tabular-nums transition hover:border-[#2563EB]"
                        >
                          {formatScore(row.essayScore ?? 0)}
                        </button>
                      )}
                    </div>
                  ) : null}
                  <p className="mt-2 font-heading text-base font-bold tabular-nums">
                    {row.submitted && !row.essayPending && row.totalScore !== null ? (
                      row.essayAiDraft ? (
                        <span
                          className="inline-flex items-center gap-1.5 text-[#0E7490]"
                          title="Tự luận mới là nháp AI, chưa tính vào hạng và phổ điểm"
                        >
                          {formatScore(row.totalScore)}
                          <span className="rounded-md bg-[#ECFEFF] px-1.5 py-0.5 font-sans text-[10px] font-bold">
                            Nháp
                          </span>
                        </span>
                      ) : (
                        formatScore(row.totalScore)
                      )
                    ) : row.essayPending ? (
                      <span className="font-sans text-xs font-semibold text-[#B45309]">Chờ chấm</span>
                    ) : (
                      "—"
                    )}
                  </p>
                  <button
                    type="button"
                    disabled={slipBlockReason(row) !== null}
                    title={slipBlockReason(row) ?? undefined}
                    onClick={() => {
                      if (exam) markStudentSeen(exam.id, row.student.id);
                      setSlipId(row.student.id);
                    }}
                    className="mt-3 inline-flex h-10 w-full cursor-pointer items-center justify-center gap-1 rounded-xl border border-[#2563EB] px-2.5 text-xs font-semibold text-[#2563EB] transition hover:bg-[#EFF6FF] disabled:cursor-not-allowed disabled:border-[#E2E8F0] disabled:text-[#94A3B8] disabled:hover:bg-transparent"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    Phiếu báo điểm
                  </button>
                  {row.submitted ? (
                    confirmRetryId === row.student.id ? (
                      <div className="mt-2 space-y-1.5 rounded-lg bg-[#FEF2F2] p-2">
                        <p className="text-[11px] font-semibold text-[#991B1B]">
                          Cho em này làm lại? Bài đã nộp sẽ bị xóa.
                        </p>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void handleRetryStudent(row.student.id)}
                            className="min-h-11 flex-1 cursor-pointer rounded-md bg-[#DC2626] px-2 text-xs font-semibold text-white"
                          >
                            Cho làm lại
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRetryId(null)}
                            className="min-h-11 flex-1 cursor-pointer rounded-md border border-[#E2E8F0] bg-white px-2 text-xs font-medium text-[#64748B]"
                          >
                            Hủy
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmRetryId(row.student.id)}
                        className="mt-2 inline-flex h-10 w-full cursor-pointer items-center justify-center rounded-xl border border-[#E2E8F0] px-2.5 text-xs font-semibold text-[#64748B] hover:border-[#DC2626] hover:text-[#DC2626]"
                      >
                        Cho làm lại
                      </button>
                    )
                  ) : null}
                </div>
              ))
            )}
          </div>

          <div className="hidden overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white md:block">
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
                        {row.submitted && !row.essayPending && row.rank ? (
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
                          <button
                            type="button"
                            onClick={() => exam && markStudentSeen(exam.id, row.student.id)}
                            className="text-left"
                          >
                            {row.student.name}
                          </button>
                          {exam && isNewSubmission(exam.id, row.student.id) ? (
                            <span className="rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-semibold text-[#2563EB]">
                              Mới nộp
                            </span>
                          ) : null}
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
                            onCommit={(value) => commitPart(row, part.key, value)}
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
                        {row.submitted && !row.essayPending && row.totalScore !== null ? (
                          row.essayAiDraft ? (
                            <span
                              className="inline-flex items-center gap-1.5 text-[#0E7490]"
                              title="Tự luận mới là nháp AI, chưa tính vào hạng và phổ điểm"
                            >
                              {formatScore(row.totalScore)}
                              <span className="rounded-md bg-[#ECFEFF] px-1.5 py-0.5 font-sans text-[10px] font-bold">
                                Nháp
                              </span>
                            </span>
                          ) : (
                            formatScore(row.totalScore)
                          )
                        ) : row.essayPending ? (
                          <span className="font-sans text-xs font-semibold text-[#B45309]">
                            Chờ chấm
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>

                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          disabled={slipBlockReason(row) !== null}
                          title={slipBlockReason(row) ?? undefined}
                          onClick={() => {
                            if (exam) markStudentSeen(exam.id, row.student.id);
                            setSlipId(row.student.id);
                          }}
                          className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border border-[#2563EB] px-2.5 text-xs font-semibold text-[#2563EB] transition hover:bg-[#EFF6FF] disabled:cursor-not-allowed disabled:border-[#E2E8F0] disabled:text-[#94A3B8] disabled:hover:bg-transparent"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          Phiếu báo điểm
                        </button>
                        {row.submitted ? (
                          confirmRetryId === row.student.id ? (
                            <div className="mt-1.5 space-y-1 rounded-lg bg-[#FEF2F2] p-1.5 text-left">
                              <p className="text-[11px] font-semibold text-[#991B1B]">
                                Cho em này làm lại? Bài đã nộp sẽ bị xóa.
                              </p>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => void handleRetryStudent(row.student.id)}
                                  className="h-7 flex-1 cursor-pointer rounded-md bg-[#DC2626] px-2 text-[11px] font-semibold text-white"
                                >
                                  Cho làm lại
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmRetryId(null)}
                                  className="h-7 flex-1 cursor-pointer rounded-md border border-[#E2E8F0] bg-white px-2 text-[11px] font-medium text-[#64748B]"
                                >
                                  Hủy
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmRetryId(row.student.id)}
                              className="mt-1.5 inline-flex h-8 cursor-pointer items-center rounded-xl border border-[#E2E8F0] px-2.5 text-xs font-semibold text-[#64748B] hover:border-[#DC2626] hover:text-[#DC2626]"
                            >
                              Cho làm lại
                            </button>
                          )
                        ) : null}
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
            handleSelectExam(next.id);
            setCreatorOpen(false);
            setEditingExam(null);
          }}
        />
      ) : null}

      {essayDrawerStudentId && exam ? (
        <EssayGradingDrawer
          classLabel={classLabel}
          subject={subject}
          exam={exam}
          rows={rows}
          studentId={essayDrawerStudentId}
          onClose={() => setEssayDrawerStudentId(null)}
          onSaveGrade={handleSaveEssayGrade}
        />
      ) : null}

      {examViewerOpen && exam && exam.examFileUrl ? (
        <ExamFileDrawer
          title={exam.title}
          fileUrl={exam.examFileUrl}
          fileName={exam.examFileName}
          fileType={exam.examFileType}
          onClose={() => setExamViewerOpen(false)}
        />
      ) : null}

      {slipId && exam && paper
        ? (() => {
            // Chỉ duyệt qua các bài đã nộp và đã chấm xong, tránh tạo bài nộp ảo hoặc in tổng thiếu tự luận
            const slipRows = rows.filter((item) => slipBlockReason(item) === null);
            const currentIndex = slipRows.findIndex((item) => item.student.id === slipId);
            const activeRow = currentIndex >= 0 ? slipRows[currentIndex] : null;
            if (!activeRow) return null;

            const maxes = getPartMaxScores(exam);
            const modalQuestions: ReportExam["questions"] = [];
            const modalGrades: ReportSubmission["questionGrades"] = [];

            if (exam.part1.length > 0 && maxes.part1 > 0) {
              modalQuestions.push({
                id: "part1",
                number: modalQuestions.length + 1,
                title: "Trắc nghiệm A/B/C/D",
                maxScore: maxes.part1,
                sampleSolutionText: "",
              });
              modalGrades.push({
                questionId: "part1",
                score: activeRow.grade?.part1 ?? 0,
                maxScore: maxes.part1,
                stepFeedback: "",
              });
            }
            if (exam.part2.length > 0 && maxes.part2 > 0) {
              modalQuestions.push({
                id: "part2",
                number: modalQuestions.length + 1,
                title: "Đúng / Sai",
                maxScore: maxes.part2,
                sampleSolutionText: "",
              });
              modalGrades.push({
                questionId: "part2",
                score: activeRow.grade?.part2 ?? 0,
                maxScore: maxes.part2,
                stepFeedback: "",
              });
            }
            if (exam.part3.length > 0 && maxes.part3 > 0) {
              modalQuestions.push({
                id: "part3",
                number: modalQuestions.length + 1,
                title: "Trả lời ngắn",
                maxScore: maxes.part3,
                sampleSolutionText: "",
              });
              modalGrades.push({
                questionId: "part3",
                score: activeRow.grade?.part3 ?? 0,
                maxScore: maxes.part3,
                stepFeedback: "",
              });
            }
            (exam.essay ?? []).forEach((eq, idx) => {
              const qMax = safeMaxScore(eq.maxScore, 0);
              if (qMax <= 0) return;
              const existingEssayGrades = getExistingEssayGrades(activeRow);
              const found = existingEssayGrades.find((g) => g.questionId === eq.id);
              modalQuestions.push({
                id: eq.id,
                number: modalQuestions.length + 1,
                title: `Tự luận câu ${idx + 1}`,
                maxScore: qMax,
                sampleSolutionText: eq.sampleSolutionText ?? "",
              });
              modalGrades.push({
                questionId: eq.id,
                score: found?.score ?? 0,
                maxScore: qMax,
                stepFeedback: found?.stepFeedback ?? found?.feedback ?? "",
              });
            });

            const mappedExam = {
              id: exam.id,
              classId: exam.classId,
              title: exam.title,
              date: exam.date,
              questions: modalQuestions,
              examFileUrl: exam.examFileUrl,
            } as unknown as ReportExam;

            const mappedSubmission = {
              id: activeRow.submission?.id ?? `${exam.id}:${activeRow.student.id}`,
              examId: exam.id,
              studentId: activeRow.student.id,
              studentName: activeRow.student.name,
              totalScore:
                activeRow.submitted && !activeRow.essayPending && activeRow.totalScore !== null
                  ? activeRow.totalScore
                  : 0,
              teacherComment:
                activeRow.attempt?.comment ??
                activeRow.submission?.teacherComment ??
                "",
              questionGrades: modalGrades,
            } as unknown as ReportSubmission;

            const prevStudent = currentIndex > 0 ? slipRows[currentIndex - 1]?.student : undefined;
            const nextStudent =
              currentIndex >= 0 && currentIndex < slipRows.length - 1
                ? slipRows[currentIndex + 1]?.student
                : undefined;

            return (
              <ScoreReportModal
                classNameLabel={classTitle(subject, teacher) || classLabel}
                shortClassName={classLabel}
                teacherName={teacher}
                exam={mappedExam}
                missed={(activeRow.grade?.questions ?? [])
                  .filter((item) => !item.correct)
                  .map((item) => `Phần ${item.section} câu ${item.id}`)}
                studentName={activeRow.student.name}
                submission={mappedSubmission}
                rank={activeRow.rank}
                totalRanked={totals.length}
                positionLabel={`${currentIndex + 1}/${slipRows.length}`}
                onPrev={prevStudent ? () => setSlipId(prevStudent.id) : undefined}
                onNext={nextStudent ? () => setSlipId(nextStudent.id) : undefined}
                onSaveComment={(nextComment) => {
                  // Học sinh mới có bài nộp mà chưa có attempt thì không tạo attempt trống, chỉ ghi nhận xét vào bài nộp
                  if (activeRow.attempt) {
                    onAttempt(withComment(exam, activeRow.student, activeRow.attempt, paper, nextComment));
                  }
                  syncTeacherComment(activeRow.student.id, nextComment);
                  void patchSubmissionScores(exam.id, exam.classId, activeRow.student.id, {
                    comment: nextComment,
                  }).then((ok) => {
                    if (!ok) setErrorToast("Đã lưu trên máy. Chưa ghi được nhận xét lên máy chủ.");
                  });
                }}
                onCopied={(studentId) => sentMarks.mark(`grade:${exam.id}:${studentId}`)}
                onClose={() => setSlipId(null)}
              />
            );
          })()
        : null}
    </section>
  );
}
function resolveExamFileType(
  url: string,
  fileType?: "pdf" | "image" | "",
  fileName?: string,
): "pdf" | "image" | null {
  if (fileType === "pdf" || fileType === "image") return fileType;
  if (/^data:image\//i.test(url)) return "image";
  if (/^data:application\/pdf/i.test(url)) return "pdf";
  const cleanUrl = url.split(/[?#]/)[0].toLowerCase();
  const cleanName = (fileName ?? "").trim().toLowerCase();
  if (
    /\.(jpe?g|png|webp|heic|heif)$/.test(cleanName) ||
    /\.(jpe?g|png|webp|heic|heif)$/.test(cleanUrl)
  ) {
    return "image";
  }
  if (/\.pdf$/.test(cleanName) || /\.pdf$/.test(cleanUrl)) {
    return "pdf";
  }
  return url ? "pdf" : null;
}

function ExamFileViewer({
  fileUrl,
  fileName,
  fileType,
  onZoomImage,
}: {
  fileUrl: string;
  fileName?: string;
  fileType?: "pdf" | "image" | "";
  onZoomImage?: (src: string) => void;
}) {
  const [rotation, setRotation] = useState(0);
  const [zoomScale, setZoomScale] = useState(1);

  useEffect(() => {
    setRotation(0);
    setZoomScale(1);
  }, [fileUrl]);

  if (!fileUrl) {
    return (
      <div className="flex h-full min-h-[260px] flex-1 items-center justify-center p-6 text-center">
        <div className="max-w-xs space-y-1.5 rounded-xl border border-dashed border-[#CBD5E1] bg-white px-4 py-6">
          <FileText className="mx-auto h-6 w-6 text-[#94A3B8]" />
          <p className="text-xs font-semibold text-[#334155]">Chưa đính kèm file đề</p>
          <p className="text-[11px] text-[#64748B]">
            Thầy cô vào Sửa đề để tải PDF hoặc ảnh đề bài.
          </p>
        </div>
      </div>
    );
  }

  const kind = resolveExamFileType(fileUrl, fileType, fileName);

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col bg-[#F1F5F9]">
      <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#F8FAFC] px-3">
        <div className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-[#334155]">
          <FileText className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
          <span className="truncate">{fileName || "File đề bài"}</span>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {kind === "image" ? (
            <>
              <button
                type="button"
                aria-label="Thu nhỏ ảnh đề"
                disabled={zoomScale <= 1}
                onClick={() => setZoomScale((s) => Math.max(1, Number((s - 0.25).toFixed(2))))}
                className="grid h-7 w-7 cursor-pointer place-items-center rounded-md text-[#334155] hover:bg-[#E2E8F0]/70 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-[38px] text-center text-[11px] font-bold text-[#475569] tabular-nums">
                {Math.round(zoomScale * 100)}%
              </span>
              <button
                type="button"
                aria-label="Phóng to ảnh đề"
                disabled={zoomScale >= 2.5}
                onClick={() => setZoomScale((s) => Math.min(2.5, Number((s + 0.25).toFixed(2))))}
                className="grid h-7 w-7 cursor-pointer place-items-center rounded-md text-[#334155] hover:bg-[#E2E8F0]/70 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Xoay ảnh đề"
                onClick={() => setRotation((deg) => (deg + 90) % 360)}
                className="grid h-7 w-7 cursor-pointer place-items-center rounded-md text-[#334155] hover:bg-[#E2E8F0]/70"
              >
                <RotateCw className="h-3.5 w-3.5" />
              </button>
              {onZoomImage ? (
                <button
                  type="button"
                  aria-label="Mở toàn màn hình ảnh đề"
                  onClick={() => onZoomImage(fileUrl)}
                  className="grid h-7 w-7 cursor-pointer place-items-center rounded-md text-[#2563EB] hover:bg-[#EFF6FF]"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </>
          ) : null}

          <a
            href={fileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-7 items-center gap-1 rounded-md border border-[#E2E8F0] bg-white px-2 text-[11px] font-semibold text-[#334155] hover:border-[#2563EB] hover:text-[#2563EB]"
          >
            <ExternalLink className="h-3 w-3" />
            <span className="hidden sm:inline">Mở tab mới</span>
          </a>
        </div>
      </div>

      {kind === "image" ? (
        <div className="min-h-0 flex-1 overflow-auto p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={fileUrl}
            alt={fileName || "Đề bài"}
            onClick={() => onZoomImage?.(fileUrl)}
            style={{
              transform: rotation ? `rotate(${rotation}deg)` : undefined,
              width: zoomScale > 1 ? `${zoomScale * 100}%` : undefined,
              maxWidth: zoomScale > 1 ? "none" : "100%",
            }}
            className={`mx-auto block origin-center rounded-lg bg-white object-contain shadow-xs transition-transform ${
              rotation % 180 !== 0 ? "my-10" : ""
            } ${onZoomImage ? "cursor-zoom-in" : ""}`}
          />
        </div>
      ) : (
        <iframe
          src={fileUrl}
          title={fileName || "Đề bài"}
          className="h-full min-h-[360px] w-full flex-1 border-0 bg-white"
        />
      )}
    </div>
  );
}

function ExamFileDrawer({
  title,
  fileUrl,
  fileName,
  fileType,
  onClose,
}: {
  title: string;
  fileUrl: string;
  fileName?: string;
  fileType?: "pdf" | "image" | "";
  onClose: () => void;
}) {
  const [zoomImg, setZoomImg] = useState<string | null>(null);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (zoomImg) {
        setZoomImg(null);
        return;
      }
      onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [zoomImg, onClose]);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-40 flex justify-start bg-[#0F172A]/45 backdrop-blur-[1px]"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Đề bài ${title}`}
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-2xl flex-col border-r border-[#E2E8F0] bg-white shadow-2xl"
      >
        <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[#E2E8F0] px-4 md:h-12">
          <h3 className="font-heading truncate text-sm font-extrabold text-[#0F172A]">
            Đề bài · {title}
          </h3>
          <button
            type="button"
            aria-label="Đóng đề bài"
            onClick={onClose}
            className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] md:h-8 md:w-8"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <ExamFileViewer
          fileUrl={fileUrl}
          fileName={fileName}
          fileType={fileType}
          onZoomImage={setZoomImg}
        />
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
            alt="Phóng to đề bài"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] max-w-full rounded-xl bg-white object-contain"
          />
        </div>
      ) : null}
    </div>
  );
}

type SignedEssayImage = {
  url: string;
  expiresAt: string;
};

type SignedImagesState = {
  key: string;
  status: "loading" | "ready" | "not_found" | "unauthorized" | "error";
  images: Record<string, SignedEssayImage[]>;
  expiresAtMs: number | null;
  error: string;
};

type AiGradeStep = {
  name: string;
  earned: number;
  max: number;
};

type EssayDraftState = {
  key: string;
  scores: Record<string, string>;
  feedbacks: Record<string, string>;
  needsReviewMap: Record<string, boolean>;
  stepsMap: Record<string, AiGradeStep[]>;
  comment: string;
  aiError: string;
  saveError: string;
  rotations: Record<string, number>;
};

function isDisplayableImageSrc(src: string): boolean {
  return /^(data:image\/|https?:\/\/|blob:|\/)/i.test(src.trim());
}

function normalizeSignedEssayMap(raw: unknown): Record<string, SignedEssayImage[]> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const result: Record<string, SignedEssayImage[]> = {};
  for (const [questionId, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!Array.isArray(value)) continue;
    const items = value
      .filter(
        (entry): entry is SignedEssayImage =>
          Boolean(entry) &&
          typeof entry === "object" &&
          typeof (entry as SignedEssayImage).url === "string" &&
          isDisplayableImageSrc((entry as SignedEssayImage).url),
      )
      .map((entry) => ({
        url: entry.url,
        expiresAt: typeof entry.expiresAt === "string" ? entry.expiresAt : "",
      }));
    if (items.length > 0) result[questionId] = items;
  }
  return result;
}

function earliestSignedExpiryMs(signed: Record<string, SignedEssayImage[]>): number | null {
  let earliest: number | null = null;
  for (const list of Object.values(signed)) {
    for (const item of list) {
      if (!item.expiresAt) continue;
      const ms = Date.parse(item.expiresAt);
      if (!Number.isFinite(ms)) continue;
      if (earliest === null || ms < earliest) earliest = ms;
    }
  }
  return earliest;
}

async function resolveRemoteExamStudentIds(
  localExamId: string,
  localClassId: string,
  localStudentId: string,
): Promise<
  | { ok: true; examId: string; studentId: string }
  | { ok: false; reason: "no_client" | "unauthorized" | "invalid_id" }
> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, reason: "no_client" };
  const { data } = await supabase.auth.getUser();
  const userId = data.user?.id;
  if (!userId) return { ok: false, reason: "unauthorized" };
  const remoteExamId = workspaceExamId(userId, localExamId);
  const remoteStudentId = workspaceStudentId(userId, localClassId, localStudentId);
  if (!UUID_RE.test(remoteExamId) || !UUID_RE.test(remoteStudentId)) {
    return { ok: false, reason: "invalid_id" };
  }
  return { ok: true, examId: remoteExamId, studentId: remoteStudentId };
}

function getExistingEssayGrades(row: GradedRow | null): QuestionGradeItem[] {
  // Tự luận chưa chấm thì questionGrades có sẵn (nếu có) chỉ là bản ghi chưa duyệt, không nạp làm điểm
  if (!row || row.essayPending) return [];
  if (row.attempt?.essayGrades && row.attempt.essayGrades.length > 0) {
    return row.attempt.essayGrades;
  }
  return row.submission?.questionGrades ?? [];
}

function extractEssayAnswerContent(row: GradedRow, questionId: string) {
  const attemptAns = row.attempt?.essayAnswers?.find((item) => item.questionId === questionId);
  const subAns = row.submission?.answers?.find(
    (item: StudentAnswer) => item.questionId === questionId,
  ) as (StudentAnswer & { answerImages?: string[] }) | undefined;

  const rawPhotos =
    attemptAns?.answerImages ??
    subAns?.answerImages ??
    (attemptAns?.answerImage
      ? [attemptAns.answerImage]
      : subAns?.answerImage
        ? [subAns.answerImage]
        : []);

  const photos = rawPhotos.filter(
    (src): src is string => typeof src === "string" && src.trim().length > 0,
  );
  const answerText = (attemptAns?.answerText || subAns?.answerText || "").trim();

  return { answerText, photos };
}

function buildInitialEssayDraft(
  key: string,
  row: GradedRow | null,
  essayQuestions: EssayQuestionItem[],
): EssayDraftState {
  const existingGrades = getExistingEssayGrades(row);
  const scores: Record<string, string> = {};
  const feedbacks: Record<string, string> = {};
  essayQuestions.forEach((eq) => {
    const found = existingGrades.find((g) => g.questionId === eq.id);
    scores[eq.id] = found && Number.isFinite(found.score) ? formatScore(found.score) : "";
    feedbacks[eq.id] = found?.stepFeedback ?? found?.feedback ?? "";
  });
  // Bài AI chấm mà giáo viên chưa duyệt: câu nào AI chưa có điểm thì khóa lại, buộc giáo viên chấm
  const needsReviewMap: Record<string, boolean> = {};
  if (row?.essayAiDraft) {
    essayQuestions.forEach((eq) => {
      if (scores[eq.id] === "") needsReviewMap[eq.id] = true;
    });
  }
  return {
    key,
    scores,
    feedbacks,
    needsReviewMap,
    stepsMap: {},
    comment: row?.attempt?.comment ?? row?.submission?.teacherComment ?? "",
    aiError: "",
    saveError: "",
    rotations: {},
  };
}

function EssayGradingDrawer({
  classLabel,
  subject,
  exam,
  rows,
  studentId,
  onClose,
  onSaveGrade,
}: {
  classLabel: string;
  subject: string;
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
  ) => string | null | void;
}) {
  const row = rows.find((item) => item.student.id === studentId) ?? null;
  const essayQuestions = useMemo(() => exam.essay ?? [], [exam.essay]);
  const examFileUrl = exam.examFileUrl ?? "";
  const hasExamFile = Boolean(examFileUrl);
  const hasAnySample = essayQuestions.some(
    (eq) =>
      Boolean(eq.sampleSolutionText?.trim()) || (eq.sampleSolutionImages?.length ?? 0) > 0,
  );
  const studentKey = row ? `${exam.id}:${row.student.id}` : "";
  const activeExamId = exam.id;
  const activeClassId = exam.classId;
  const activeStudentId = row?.student.id ?? "";

  const [draft, setDraft] = useState<EssayDraftState>(() =>
    buildInitialEssayDraft(studentKey, row, essayQuestions),
  );
  const [aiBusy, setAiBusy] = useState(false);
  const [zoomImg, setZoomImg] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<
    | { kind: "close" }
    | { kind: "ai"; typedCount: number }
    | { kind: "blank"; goNext: boolean; blankCount: number }
    | null
  >(null);
  const skipBlankConfirmRef = useRef(false);
  const backdropDownRef = useRef(false);

  const [leftTab, setLeftTab] = useState<"exam" | "sample">(() =>
    hasExamFile ? "exam" : "sample",
  );
  const [mobileTab, setMobileTab] = useState<"exam" | "sample" | "work">("work");
  const [activeQuestionId, setActiveQuestionId] = useState<string>(
    () => essayQuestions[0]?.id ?? "",
  );

  const [signedState, setSignedState] = useState<SignedImagesState>(() => ({
    key: studentKey,
    status: "loading",
    images: {},
    expiresAtMs: null,
    error: "",
  }));
  const [refreshingImages, setRefreshingImages] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const loadedExamRef = useRef(exam.id);
  const activeStudentKeyRef = useRef(studentKey);
  const aiAbortRef = useRef<AbortController | null>(null);
  const sampleRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const signedStateRef = useRef(signedState);
  const autoRetryRef = useRef<{ key: string; count: number }>({ key: "", count: 0 });
  const lastRefreshAtRef = useRef(0);

  activeStudentKeyRef.current = studentKey;
  signedStateRef.current = signedState;

  useEffect(() => {
    if (loadedExamRef.current === exam.id) return;
    loadedExamRef.current = exam.id;
    setLeftTab(hasExamFile ? "exam" : "sample");
    setMobileTab("work");
    setActiveQuestionId(essayQuestions[0]?.id ?? "");
  }, [exam.id, hasExamFile, essayQuestions]);

  useEffect(() => {
    if (aiAbortRef.current) {
      aiAbortRef.current.abort();
      aiAbortRef.current = null;
    }
    setAiBusy(false);
    setZoomImg(null);
    setDirty(false);
    setBrokenImages({});
    autoRetryRef.current = { key: studentKey, count: 0 };
    setDraft(buildInitialEssayDraft(studentKey, row, essayQuestions));
    // Chỉ reset khi chuyển sang học sinh hoặc đề khác
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentKey]);

  useEffect(() => {
    return () => {
      if (aiAbortRef.current) {
        aiAbortRef.current.abort();
        aiAbortRef.current = null;
      }
    };
  }, []);

  // Tải signed URL xem ảnh bài làm từ Storage (TTL 600s)
  useEffect(() => {
    if (!studentKey || !activeStudentId) return;

    const controller = new AbortController();
    let cancelled = false;
    const prev = signedStateRef.current;
    const hasExistingForStudent =
      prev.key === studentKey &&
      prev.status === "ready" &&
      Object.keys(prev.images).length > 0;

    if (hasExistingForStudent) {
      setRefreshingImages(true);
    } else {
      setSignedState({
        key: studentKey,
        status: "loading",
        images: {},
        expiresAtMs: null,
        error: "",
      });
    }

    lastRefreshAtRef.current = Date.now();

    (async () => {
      try {
        const remote = await resolveRemoteExamStudentIds(
          activeExamId,
          activeClassId,
          activeStudentId,
        );
        if (cancelled || controller.signal.aborted) return;

        if (!remote.ok) {
          if (remote.reason === "no_client") {
            setSignedState({
              key: studentKey,
              status: "not_found",
              images: {},
              expiresAtMs: null,
              error: "",
            });
            return;
          }
          if (remote.reason === "unauthorized") {
            setSignedState({
              key: studentKey,
              status: "unauthorized",
              images: {},
              expiresAtMs: null,
              error: "Phiên đăng nhập đã hết hạn, đăng nhập lại để xem ảnh bài làm.",
            });
            return;
          }
          setSignedState({
            key: studentKey,
            status: "not_found",
            images: {},
            expiresAtMs: null,
            error: "",
          });
          return;
        }

        const response = await fetch(
          `/api/exams/${remote.examId}/submissions/${remote.studentId}/essay-images`,
          {
            method: "GET",
            cache: "no-store",
            signal: controller.signal,
          },
        );
        if (cancelled || controller.signal.aborted) return;

        if (response.status === 401) {
          setSignedState({
            key: studentKey,
            status: "unauthorized",
            images: {},
            expiresAtMs: null,
            error: "Phiên đăng nhập đã hết hạn, đăng nhập lại để xem ảnh bài làm.",
          });
          return;
        }

        if (response.status === 404) {
          setSignedState({
            key: studentKey,
            status: "not_found",
            images: {},
            expiresAtMs: null,
            error: "",
          });
          return;
        }

        const data = (await response.json().catch(() => ({}))) as unknown;
        if (cancelled || controller.signal.aborted) return;

        if (!response.ok) {
          setSignedState((current) =>
            current.key === studentKey &&
            current.status === "ready" &&
            Object.keys(current.images).length > 0
              ? { ...current, error: "Chưa làm mới được ảnh bài làm." }
              : {
                  key: studentKey,
                  status: "error",
                  images: {},
                  expiresAtMs: null,
                  error: "Chưa tải được ảnh bài làm.",
                },
          );
          return;
        }

        const images = normalizeSignedEssayMap(data);
        setBrokenImages({});
        setSignedState({
          key: studentKey,
          status: "ready",
          images,
          expiresAtMs: earliestSignedExpiryMs(images),
          error: "",
        });
      } catch (err) {
        if (
          cancelled ||
          controller.signal.aborted ||
          (err instanceof DOMException && err.name === "AbortError")
        ) {
          return;
        }
        setSignedState((current) =>
          current.key === studentKey &&
          current.status === "ready" &&
          Object.keys(current.images).length > 0
            ? { ...current, error: "Chưa làm mới được ảnh bài làm." }
            : {
                key: studentKey,
                status: "error",
                images: {},
                expiresAtMs: null,
                error: "Chưa tải được ảnh bài làm.",
              },
        );
      } finally {
        if (!cancelled) {
          setRefreshingImages(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [studentKey, activeExamId, activeClassId, activeStudentId, reloadTick]);

  // Tự làm mới signed URL trước khi hết hạn 60 giây (hoặc khi quay lại tab)
  useEffect(() => {
    if (
      signedState.key !== studentKey ||
      signedState.status !== "ready" ||
      !signedState.expiresAtMs
    ) {
      return;
    }
    const expiresAtMs = signedState.expiresAtMs;
    const refreshBeforeMs = 60_000;

    function maybeRefresh() {
      if (document.visibilityState !== "visible") return;
      if (Date.now() < expiresAtMs - refreshBeforeMs) return;
      if (Date.now() - lastRefreshAtRef.current < 30_000) return;
      lastRefreshAtRef.current = Date.now();
      setReloadTick((t) => t + 1);
    }

    const delay = Math.max(30_000, expiresAtMs - refreshBeforeMs - Date.now());
    const timer = window.setTimeout(maybeRefresh, delay);
    document.addEventListener("visibilitychange", maybeRefresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", maybeRefresh);
    };
  }, [signedState.key, signedState.status, signedState.expiresAtMs, studentKey]);

  // Bản chấm chưa lưu (điểm, nhận xét, kết quả AI) chỉ nằm trong state, nên hỏi trước khi đóng
  const requestClose = useCallback(() => {
    if (dirty) {
      setPendingConfirm({ kind: "close" });
      return;
    }
    onClose();
  }, [dirty, onClose]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (zoomImg) {
        setZoomImg(null);
        return;
      }
      if (pendingConfirm) {
        setPendingConfirm(null);
        return;
      }
      requestClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pendingConfirm, zoomImg, requestClose]);

  if (!row) return null;

  const view =
    draft.key === studentKey ? draft : buildInitialEssayDraft(studentKey, row, essayQuestions);
  const existingGrades = getExistingEssayGrades(row);
  const isSignedLoading =
    signedState.key !== studentKey || signedState.status === "loading";

  function updateDraft(updater: (base: EssayDraftState) => EssayDraftState) {
    const keyAtUpdate = studentKey;
    const rowAtUpdate = row;
    setDraft((prev) => {
      const base =
        prev.key === keyAtUpdate
          ? prev
          : buildInitialEssayDraft(keyAtUpdate, rowAtUpdate, essayQuestions);
      return updater(base);
    });
  }

  function reloadSignedImages() {
    autoRetryRef.current = { key: studentKey, count: 0 };
    setBrokenImages({});
    lastRefreshAtRef.current = Date.now();
    setReloadTick((t) => t + 1);
  }

  function handleEssayImgError(slotKey: string, isSigned: boolean) {
    if (isSigned) {
      if (autoRetryRef.current.key !== studentKey) {
        autoRetryRef.current = { key: studentKey, count: 0 };
      }
      if (autoRetryRef.current.count < 1) {
        autoRetryRef.current.count += 1;
        lastRefreshAtRef.current = Date.now();
        setReloadTick((t) => t + 1);
        return;
      }
    }
    setBrokenImages((prev) => (prev[slotKey] ? prev : { ...prev, [slotKey]: true }));
  }

  const hasObj = exam.part1.length > 0 || exam.part2.length > 0 || exam.part3.length > 0;
  const objMax = hasObj ? getPartMaxScores(exam).total : 0;
  const essayMaxSum = essayQuestions.reduce((s, q) => s + safeMaxScore(q.maxScore, 0), 0);

  const liveEssayTotal = essayQuestions.reduce((sum, eq) => {
    const raw = (view.scores[eq.id] ?? "").replace(/\s/g, "").replace(",", ".");
    const num = Number(raw);
    if (raw === "" || !Number.isFinite(num) || num < 0) return sum;
    return sum + Math.min(num, safeMaxScore(eq.maxScore, 10));
  }, 0);

  const objTotal = row.grade?.total ?? 0;
  const overallMax = objMax + essayMaxSum;
  const liveOverallTotal = clamp(objTotal + liveEssayTotal, overallMax > 0 ? overallMax : 10);

  function focusSample(questionId: string) {
    setActiveQuestionId(questionId);
    setLeftTab("sample");
    setMobileTab("sample");
    window.requestAnimationFrame(() => {
      sampleRefs.current[questionId]?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  }

  async function handleSuggestWithAi() {
    if (!row || aiBusy || essayQuestions.length === 0) return;

    const typedCount = essayQuestions.filter(
      (eq) => (view.scores[eq.id] ?? "").trim() !== "",
    ).length;
    if (typedCount > 0) {
      setPendingConfirm({ kind: "ai", typedCount });
      return;
    }

    await runSuggestWithAi();
  }

  async function runSuggestWithAi() {
    if (!row || aiBusy || essayQuestions.length === 0) return;

    if (aiAbortRef.current) {
      aiAbortRef.current.abort();
    }
    const controller = new AbortController();
    aiAbortRef.current = controller;
    const requestKey = studentKey;
    const fallbackDraft = buildInitialEssayDraft(requestKey, row, essayQuestions);

    setAiBusy(true);
    updateDraft((base) => ({ ...base, aiError: "" }));

    try {
      const remote = await resolveRemoteExamStudentIds(
        activeExamId,
        activeClassId,
        row.student.id,
      );
      if (controller.signal.aborted || activeStudentKeyRef.current !== requestKey) {
        return;
      }

      if (!remote.ok) {
        const message =
          remote.reason === "invalid_id"
            ? "Không xác định được mã đề hoặc mã học sinh hợp lệ trên hệ thống."
            : "Đăng nhập lại để dùng AI gợi ý chấm bài.";
        setDraft((prev) => (prev.key === requestKey ? { ...prev, aiError: message } : prev));
        return;
      }

      const payload: { examId: string; studentId: string; subject?: string } = {
        examId: remote.examId,
        studentId: remote.studentId,
      };
      if (subject.trim()) payload.subject = subject.trim();

      const response = await fetch("/api/ai/grade-essay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify(payload),
      });

      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        overallComment?: string;
        questionGrades?: Array<{
          questionId: string;
          score: number;
          stepFeedback: string;
          needsReview?: boolean;
          steps?: AiGradeStep[];
        }>;
      };

      if (controller.signal.aborted || activeStudentKeyRef.current !== requestKey) {
        return;
      }

      if (!response.ok || !Array.isArray(data.questionGrades)) {
        const fallbackError =
          response.status === 401
            ? "Đăng nhập lại rồi thử."
            : response.status === 404
              ? "Chưa tìm thấy đề hoặc bài nộp trên hệ thống."
              : "Chưa chấm được.";
        setDraft((prev) => {
          if (prev.key !== requestKey) return prev;
          return {
            ...prev,
            aiError: data.error || fallbackError,
          };
        });
        return;
      }

      setDirty(true);
      const gradeList = data.questionGrades;
      setDraft((prev) => {
        if (activeStudentKeyRef.current !== requestKey) return prev;
        const base = prev.key === requestKey ? prev : fallbackDraft;
        const nextNeedsReview = { ...base.needsReviewMap };
        const nextScores = { ...base.scores };
        const nextFeedbacks = { ...base.feedbacks };
        const nextSteps = { ...base.stepsMap };

        gradeList.forEach((item) => {
          const matchedEq = essayQuestions.find((eq) => eq.id === item.questionId);
          if (!matchedEq) return;
          // Điểm thiếu, null, rỗng hoặc không phải số nghĩa là AI chưa chấm được câu này, không được coi là 0
          const rawScore = item.score as unknown;
          const scoreMissing =
            rawScore === null ||
            rawScore === undefined ||
            typeof rawScore === "boolean" ||
            (typeof rawScore === "string" && rawScore.trim() === "");
          const numericScore = scoreMissing ? Number.NaN : Number(rawScore);
          if (item.needsReview || !Number.isFinite(numericScore)) {
            nextNeedsReview[item.questionId] = true;
            nextScores[item.questionId] = "";
          } else {
            delete nextNeedsReview[item.questionId];
            nextScores[item.questionId] = formatScore(
              clamp(numericScore, safeMaxScore(matchedEq.maxScore, 10)),
            );
          }
          if (typeof item.stepFeedback === "string") {
            nextFeedbacks[item.questionId] = item.stepFeedback;
          }
          const validSteps = Array.isArray(item.steps)
            ? item.steps
                .filter(
                  (step) =>
                    step &&
                    typeof step.name === "string" &&
                    Number.isFinite(Number(step.earned)) &&
                    Number.isFinite(Number(step.max)),
                )
                .map((step) => ({
                  name: step.name,
                  earned: Number(step.earned),
                  max: Number(step.max),
                }))
            : [];
          if (validSteps.length > 0) {
            nextSteps[item.questionId] = validSteps;
          } else {
            delete nextSteps[item.questionId];
          }
        });

        // Câu AI không trả kết quả mà giáo viên chưa nhập điểm thì buộc giáo viên chấm
        essayQuestions.forEach((eq) => {
          if (gradeList.some((item) => item.questionId === eq.id)) return;
          if ((nextScores[eq.id] ?? "").trim() === "") nextNeedsReview[eq.id] = true;
        });

        const nextComment =
          !base.comment.trim() && typeof data.overallComment === "string"
            ? data.overallComment
            : base.comment;

        return {
          ...base,
          needsReviewMap: nextNeedsReview,
          scores: nextScores,
          feedbacks: nextFeedbacks,
          stepsMap: nextSteps,
          comment: nextComment,
          aiError: "",
        };
      });
    } catch (err) {
      if (
        controller.signal.aborted ||
        (err instanceof DOMException && err.name === "AbortError") ||
        activeStudentKeyRef.current !== requestKey
      ) {
        return;
      }
      setDraft((prev) => {
        if (prev.key !== requestKey) return prev;
        return { ...prev, aiError: "Chưa chấm được." };
      });
    } finally {
      if (aiAbortRef.current === controller) {
        aiAbortRef.current = null;
        if (activeStudentKeyRef.current === requestKey) {
          setAiBusy(false);
        }
      }
    }
  }

  function commit(goNext: boolean) {
    if (!row) return;

    const unresolved = essayQuestions
      .map((eq, index) => ({ eq, number: index + 1 }))
      .filter(({ eq }) => view.needsReviewMap[eq.id] && (view.scores[eq.id] ?? "").trim() === "");
    if (unresolved.length > 0) {
      const labels = unresolved.map(({ number }) => `câu ${number}`).join(", ");
      updateDraft((base) => ({
        ...base,
        saveError: `Còn ${labels} cần thầy cô chấm. Hãy nhập điểm cho các câu đó rồi lưu lại.`,
      }));
      return;
    }

    // Điểm gõ sai hoặc vượt tối đa phải báo để giáo viên sửa, không được lặng lẽ đổi thành 0 hay cắt bớt
    const badScores: string[] = [];
    essayQuestions.forEach((eq, index) => {
      const typed = view.scores[eq.id] ?? "";
      const cleaned = typed.replace(/\s/g, "").replace(",", ".");
      if (cleaned === "") return;
      const num = Number(cleaned);
      const qMax = safeMaxScore(eq.maxScore, 10);
      if (!Number.isFinite(num) || num < 0) {
        badScores.push(`câu ${index + 1}: "${typed.trim()}" không phải điểm hợp lệ`);
      } else if (num > qMax) {
        badScores.push(`câu ${index + 1}: ${formatScore(num)} vượt điểm tối đa ${formatScore(qMax)}`);
      }
    });
    if (badScores.length > 0) {
      updateDraft((base) => ({
        ...base,
        saveError: `Hãy kiểm tra lại điểm (${badScores.join("; ")}).`,
      }));
      return;
    }

    const blankCount = essayQuestions.filter(
      (eq) => (view.scores[eq.id] ?? "").trim() === "",
    ).length;
    if (blankCount > 0 && !skipBlankConfirmRef.current) {
      setPendingConfirm({ kind: "blank", goNext, blankCount });
      return;
    }
    skipBlankConfirmRef.current = false;

    if (aiAbortRef.current) {
      aiAbortRef.current.abort();
      aiAbortRef.current = null;
      setAiBusy(false);
    }

    const questionGrades: QuestionGradeItem[] = essayQuestions.map((eq) => {
      const qMax = safeMaxScore(eq.maxScore, 10);
      const raw = (view.scores[eq.id] ?? "").replace(/\s/g, "").replace(",", ".");
      const num = Number(raw);
      const valid = raw !== "" && Number.isFinite(num) && num >= 0 ? num : 0;
      const clamped = clamp(valid, qMax);
      const foundPrev = existingGrades.find((g) => g.questionId === eq.id);
      const prevFeedback =
        view.feedbacks[eq.id] ?? foundPrev?.stepFeedback ?? foundPrev?.feedback ?? "";
      return {
        questionId: eq.id,
        score: clamped,
        maxScore: qMax,
        stepFeedback: prevFeedback,
      };
    });

    const totalEssay =
      Math.round(questionGrades.reduce((s, item) => s + item.score, 0) * 100) / 100;
    const saveError = onSaveGrade(
      row.student,
      questionGrades,
      totalEssay,
      view.comment.trim(),
      goNext,
    );

    if (typeof saveError === "string" && saveError.trim()) {
      updateDraft((base) => ({ ...base, saveError }));
    } else {
      setDirty(false);
      updateDraft((base) => (base.saveError ? { ...base, saveError: "" } : base));
    }
  }

  return (
    <div
      onMouseDown={(event) => {
        backdropDownRef.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        // Chỉ đóng khi bấm xuống và nhả ra đều ở nền, tránh đóng nhầm khi kéo chọn chữ rồi thả ngoài khung
        if (event.target === event.currentTarget && backdropDownRef.current) requestClose();
        backdropDownRef.current = false;
      }}
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0F172A]/50 p-0 backdrop-blur-[1px] lg:p-3"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Chấm tự luận ${row.student.name}`}
        onClick={(e) => e.stopPropagation()}
        className="relative flex h-full w-full flex-col overflow-hidden bg-white shadow-2xl lg:h-[96vh] lg:max-w-[1440px] lg:rounded-2xl lg:border lg:border-[#CBD5E1]"
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#E2E8F0] px-4 py-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="font-heading truncate text-base font-extrabold text-[#0F172A]">
                {row.student.name}
              </h3>
              <span className="shrink-0 rounded-md bg-[#F1F5F9] px-1.5 py-0.5 text-[11px] font-semibold text-[#475569]">
                {classLabel}
              </span>
              <span className="hidden truncate text-xs text-[#94A3B8] sm:inline">
                · {exam.title}
              </span>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs tabular-nums">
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
            onClick={requestClose}
            className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] md:h-8 md:w-8"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Thanh chuyển tab chỉ hiện trên màn hình hẹp */}
        <div className="grid shrink-0 grid-cols-3 gap-1 border-b border-[#E2E8F0] bg-[#F8FAFC] p-1.5 lg:hidden">
          {([
            ["exam", "Đề bài"],
            ["sample", "Đáp án mẫu"],
            ["work", "Bài làm"],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setMobileTab(key);
                if (key === "exam" || key === "sample") setLeftTab(key);
              }}
              className={`h-11 cursor-pointer rounded-lg text-xs font-semibold transition ${
                mobileTab === key
                  ? "bg-[#2563EB] text-white"
                  : "bg-white text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex min-h-0 flex-1 overflow-hidden">
          {/* Cột trái: Đề bài | Đáp án mẫu (luôn giữ PDF mounted để không reload khi chuyển HS) */}
          <div
            className={`${
              mobileTab === "work" ? "hidden lg:flex" : "flex"
            } h-full min-h-0 flex-1 flex-col border-r border-[#E2E8F0] bg-[#F8FAFC] lg:w-1/2 lg:flex-none`}
          >
            <div className="hidden h-10 shrink-0 items-center justify-between gap-2 border-b border-[#E2E8F0] bg-white px-3 lg:flex">
              <div className="inline-flex rounded-lg bg-[#F1F5F9] p-0.5">
                <button
                  type="button"
                  onClick={() => setLeftTab("exam")}
                  className={`h-7 cursor-pointer rounded-md px-3 text-xs font-semibold transition ${
                    leftTab === "exam"
                      ? "bg-white text-[#2563EB] shadow-xs"
                      : "text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  Đề bài
                </button>
                <button
                  type="button"
                  onClick={() => setLeftTab("sample")}
                  className={`h-7 cursor-pointer rounded-md px-3 text-xs font-semibold transition ${
                    leftTab === "sample"
                      ? "bg-white text-[#2563EB] shadow-xs"
                      : "text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  Đáp án mẫu
                </button>
              </div>

              {leftTab === "sample" && essayQuestions.length > 1 ? (
                <div className="flex items-center gap-1 overflow-x-auto">
                  {essayQuestions.map((eq, idx) => (
                    <button
                      key={eq.id}
                      type="button"
                      onClick={() => focusSample(eq.id)}
                      className={`h-6 shrink-0 cursor-pointer rounded-md px-2 text-[11px] font-semibold transition ${
                        activeQuestionId === eq.id
                          ? "bg-[#EFF6FF] text-[#2563EB]"
                          : "text-[#64748B] hover:bg-[#F1F5F9]"
                      }`}
                    >
                      Câu {idx + 1}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            <div
              className={`${leftTab === "exam" ? "lg:flex" : "lg:hidden"} ${
                mobileTab === "exam" ? "flex" : "hidden"
              } min-h-0 flex-1 flex-col`}
            >
              <ExamFileViewer
                fileUrl={examFileUrl}
                fileName={exam.examFileName}
                fileType={exam.examFileType}
                onZoomImage={setZoomImg}
              />
            </div>

            <div
              className={`${leftTab === "sample" ? "lg:flex" : "lg:hidden"} ${
                mobileTab === "sample" ? "flex" : "hidden"
              } min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3.5`}
            >
              {!hasAnySample ? (
                <div className="flex flex-1 items-center justify-center p-6 text-center">
                  <div className="max-w-xs space-y-1 rounded-xl border border-dashed border-[#CBD5E1] bg-white px-4 py-6">
                    <p className="text-xs font-semibold text-[#334155]">
                      Chưa có lời giải mẫu cho bài này
                    </p>
                    <p className="text-[11px] text-[#64748B]">
                      Thầy cô mở Sửa đề để thêm chữ hoặc ảnh lời giải mẫu.
                    </p>
                  </div>
                </div>
              ) : (
                essayQuestions.map((eq, qIdx) => {
                  const isActive = activeQuestionId === eq.id;
                  const hasSample =
                    Boolean(eq.sampleSolutionText?.trim()) ||
                    (eq.sampleSolutionImages?.length ?? 0) > 0;
                  return (
                    <div
                      key={eq.id}
                      ref={(el) => {
                        sampleRefs.current[eq.id] = el;
                      }}
                      onClick={() => setActiveQuestionId(eq.id)}
                      className={`space-y-2 rounded-xl border bg-white p-3.5 transition ${
                        isActive
                          ? "border-[#2563EB] ring-1 ring-[#2563EB]/20"
                          : "border-[#E2E8F0] hover:border-[#CBD5E1]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-heading text-xs font-extrabold text-[#0F172A]">
                          Câu {qIdx + 1}
                        </span>
                        <span className="rounded-md bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-bold text-[#2563EB] tabular-nums">
                          {formatScore(safeMaxScore(eq.maxScore, 0))}đ
                        </span>
                      </div>

                      {!hasSample ? (
                        <p className="text-xs text-[#94A3B8]">Chưa nhập lời giải mẫu.</p>
                      ) : (
                        <>
                          {eq.sampleSolutionText?.trim() ? (
                            <p className="whitespace-pre-line text-xs leading-relaxed text-[#334155]">
                              {eq.sampleSolutionText}
                            </p>
                          ) : null}
                          {eq.sampleSolutionImages && eq.sampleSolutionImages.length > 0 ? (
                            <div className="grid grid-cols-1 gap-2">
                              {eq.sampleSolutionImages.map((src, idx) => (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                  key={idx}
                                  src={src}
                                  alt={`Đáp án mẫu Câu ${qIdx + 1} - ${idx + 1}`}
                                  onClick={() => setZoomImg(src)}
                                  className="max-h-72 w-full cursor-zoom-in rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] object-contain"
                                />
                              ))}
                            </div>
                          ) : null}
                        </>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Cột phải: Chấm bài làm học sinh */}
          <div
            className={`${
              mobileTab === "work" ? "flex" : "hidden lg:flex"
            } h-full min-h-0 flex-1 flex-col bg-white lg:w-1/2 lg:flex-none`}
          >
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={aiBusy || essayQuestions.length === 0}
                    onClick={() => void handleSuggestWithAi()}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-[#2563EB] px-3 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {aiBusy ? "Đang chấm..." : "AI gợi ý chấm bài"}
                  </button>
                  <button
                    type="button"
                    disabled={refreshingImages || isSignedLoading}
                    onClick={reloadSignedImages}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#334155] hover:border-[#2563EB] hover:text-[#2563EB] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${refreshingImages || isSignedLoading ? "animate-spin" : ""}`}
                    />
                    Tải lại ảnh
                  </button>
                </div>
                {view.aiError ? (
                  <p className="text-xs font-semibold text-[#B91C1C]">{view.aiError}</p>
                ) : null}
              </div>

              {signedState.key === studentKey &&
              signedState.status === "ready" &&
              signedState.error ? (
                <p className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-1.5 text-xs font-semibold text-[#B45309]">
                  {signedState.error}
                </p>
              ) : null}

              {essayQuestions.map((eq, qIdx) => {
                const { answerText, photos: rawPhotos } = extractEssayAnswerContent(row, eq.id);
                const localPhotos = rawPhotos.filter(isDisplayableImageSrc);
                const signedItems =
                  signedState.key === studentKey ? (signedState.images[eq.id] ?? []) : [];
                const displayPhotos: Array<{ src: string; isSigned: boolean }> =
                  signedItems.length > 0
                    ? signedItems.map((item) => ({ src: item.url, isSigned: true }))
                    : !isSignedLoading && localPhotos.length > 0
                      ? localPhotos.map((src) => ({ src, isSigned: false }))
                      : [];
                const hasUnresolvedPaths = rawPhotos.length > 0 && localPhotos.length === 0;
                const savedGrade = existingGrades.find((g) => g.questionId === eq.id);
                const savedFeedbackText = savedGrade?.stepFeedback ?? savedGrade?.feedback ?? "";
                const steps = view.stepsMap[eq.id] ?? [];
                // Cờ được giữ nguyên khi gõ; câu chỉ coi là cần chấm khi ô điểm đang trống, nên gõ rồi xóa trắng vẫn bị chặn
                const needsReview =
                  Boolean(view.needsReviewMap[eq.id]) && (view.scores[eq.id] ?? "").trim() === "";
                const qMax = safeMaxScore(eq.maxScore, 0);

                const hasSample =
                  Boolean(eq.sampleSolutionText?.trim()) ||
                  (eq.sampleSolutionImages?.length ?? 0) > 0;

                return (
                  <div
                    key={eq.id}
                    onClick={() => setActiveQuestionId(eq.id)}
                    className={`space-y-2.5 rounded-xl border bg-white p-3 transition ${
                      needsReview
                        ? "border-[#FCD34D] bg-[#FFFBEB]/25"
                        : activeQuestionId === eq.id
                          ? "border-[#BFDBFE]"
                          : "border-[#E2E8F0]"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-heading text-sm font-extrabold text-[#0F172A]">
                          Câu {qIdx + 1}
                        </span>

                        {needsReview ? (
                          <span className="inline-flex items-center rounded-md border border-[#FDE68A] bg-[#FFFBEB] px-1.5 py-0.5 text-[11px] font-bold text-[#B45309]">
                            Cần thầy cô chấm
                          </span>
                        ) : row.essayAiDraft && savedGrade ? (
                          <span className="inline-flex items-center gap-1 rounded-md border border-[#A5F3FC] bg-[#ECFEFF] px-1.5 py-0.5 text-[11px] font-bold text-[#0E7490] tabular-nums">
                            <Sparkles className="h-3 w-3 text-[#06B6D4]" />
                            AI: {formatScore(savedGrade.score)}đ
                          </span>
                        ) : savedGrade && !row.essayPending ? (
                          <span className="inline-flex items-center rounded-md border border-[#BFDBFE] bg-[#EFF6FF] px-1.5 py-0.5 text-[11px] font-bold text-[#1D4ED8] tabular-nums">
                            Đã chấm: {formatScore(savedGrade.score)}đ
                          </span>
                        ) : null}

                        {hasSample ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              focusSample(eq.id);
                            }}
                            className="cursor-pointer rounded-md border border-[#E2E8F0] px-2 py-0.5 text-[11px] font-semibold text-[#475569] hover:border-[#2563EB] hover:text-[#2563EB]"
                          >
                            Đáp án mẫu
                          </button>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDirty(true);
                            updateDraft((base) => ({
                              ...base,
                              scores: { ...base.scores, [eq.id]: formatScore(qMax) },
                            }));
                          }}
                          className="h-8 cursor-pointer rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2 text-xs font-semibold text-[#334155] tabular-nums hover:border-[#2563EB] hover:text-[#2563EB]"
                        >
                          {formatScore(qMax)}đ
                        </button>

                        <input
                          type="text"
                          inputMode="decimal"
                          aria-label={`Điểm Câu ${qIdx + 1}`}
                          value={view.scores[eq.id] ?? ""}
                          onFocus={() => setActiveQuestionId(eq.id)}
                          onChange={(e) => {
                            const nextVal = e.target.value;
                            setDirty(true);
                            updateDraft((base) => ({
                              ...base,
                              scores: { ...base.scores, [eq.id]: nextVal },
                            }));
                          }}
                          placeholder="0"
                          className={`font-heading h-10 w-16 rounded-lg border bg-white px-2 text-center text-sm font-extrabold text-[#0F172A] tabular-nums outline-none md:h-8 ${
                            needsReview ? "border-[#F59E0B] bg-[#FFFBEB]/50" : "border-[#2563EB]"
                          }`}
                        />
                        <span className="text-xs font-semibold text-[#64748B] tabular-nums">
                          / {formatScore(qMax)}
                        </span>
                      </div>
                    </div>

                    {steps.length > 0 ? (
                      <div className="space-y-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-2 text-[11px] text-[#334155]">
                        <p className="font-semibold text-[#64748B]">Gợi ý chia bước (AI)</p>
                        {steps.map((step, stepIdx) => (
                          <div key={stepIdx} className="flex items-start justify-between gap-2">
                            <span className="min-w-0 flex-1">
                              {step.name || `Bước ${stepIdx + 1}`}
                            </span>
                            <span className="shrink-0 font-bold text-[#0F172A] tabular-nums">
                              {formatScore(step.earned)}/{formatScore(step.max)}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : null}

                    <textarea
                      rows={2}
                      value={view.feedbacks[eq.id] ?? savedFeedbackText}
                      onFocus={() => setActiveQuestionId(eq.id)}
                      onChange={(event) => {
                        const nextVal = event.target.value;
                        setDirty(true);
                        updateDraft((base) => ({
                          ...base,
                          feedbacks: { ...base.feedbacks, [eq.id]: nextVal },
                        }));
                      }}
                      placeholder="Nhận xét từng bước"
                      className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-[#334155] outline-none focus:border-[#2563EB]"
                    />

                    {answerText ? (
                      <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
                        <p className="text-[11px] font-semibold text-[#64748B]">Bài gõ của học sinh</p>
                        <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-[#0F172A]">
                          {answerText}
                        </p>
                      </div>
                    ) : null}

                    {displayPhotos.length === 0 ? (
                      isSignedLoading ? (
                        <div className="flex items-center gap-2 rounded-lg bg-[#F8FAFC] px-3 py-2 text-xs text-[#64748B]">
                          <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin text-[#2563EB]" />
                          <span>Đang tải ảnh bài làm...</span>
                        </div>
                      ) : signedState.key === studentKey &&
                        (signedState.status === "error" ||
                          signedState.status === "unauthorized") ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]">
                          <span>{signedState.error || "Chưa tải được ảnh bài làm."}</span>
                          {signedState.status === "error" ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                reloadSignedImages();
                              }}
                              className="cursor-pointer font-semibold underline"
                            >
                              Thử lại
                            </button>
                          ) : null}
                        </div>
                      ) : hasUnresolvedPaths ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-xs text-[#92400E]">
                          <span>Không tải được ảnh bài làm trên hệ thống.</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              reloadSignedImages();
                            }}
                            className="cursor-pointer font-semibold underline"
                          >
                            Thử lại
                          </button>
                        </div>
                      ) : !answerText ? (
                        <div className="flex items-center gap-2 rounded-lg bg-[#F8FAFC] px-3 py-2 text-xs text-[#94A3B8]">
                          <ImageIcon className="h-3.5 w-3.5 shrink-0" />
                          <span>Chưa có ảnh bài làm</span>
                        </div>
                      ) : null
                    ) : (
                      <div
                        className={`grid gap-2 ${
                          displayPhotos.length === 1 ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2"
                        }`}
                      >
                        {displayPhotos.map((photo, imgIdx) => {
                          const rotKey = `${eq.id}-${imgIdx}`;
                          const deg = view.rotations[rotKey] ?? 0;
                          const isBroken = Boolean(brokenImages[rotKey]);
                          return (
                            <div
                              key={`${rotKey}-${photo.isSigned ? "s" : "l"}`}
                              className="group relative flex h-60 items-center justify-center overflow-hidden rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]"
                            >
                              {isBroken ? (
                                <div className="flex flex-col items-center gap-2 px-3 text-center text-xs text-[#64748B]">
                                  <ImageIcon className="h-5 w-5 text-[#94A3B8]" />
                                  <span>Không tải được ảnh bài làm.</span>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      reloadSignedImages();
                                    }}
                                    className="cursor-pointer font-semibold text-[#2563EB] hover:underline"
                                  >
                                    Thử lại
                                  </button>
                                </div>
                              ) : (
                                <>
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={photo.src}
                                    alt={`Bài làm câu ${qIdx + 1}`}
                                    onClick={() => setZoomImg(photo.src)}
                                    onError={() => handleEssayImgError(rotKey, photo.isSigned)}
                                    style={{ transform: `rotate(${deg}deg)` }}
                                    className="max-h-full max-w-full cursor-zoom-in object-contain transition-transform"
                                  />
                                  <div className="absolute top-2 right-2 flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white/95 p-0.5 shadow-xs">
                                    <button
                                      type="button"
                                      aria-label="Xoay ảnh"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        updateDraft((base) => ({
                                          ...base,
                                          rotations: {
                                            ...base.rotations,
                                            [rotKey]: ((base.rotations[rotKey] ?? 0) + 90) % 360,
                                          },
                                        }));
                                      }}
                                      className="grid h-7 w-7 cursor-pointer place-items-center rounded-md text-[#334155] hover:bg-[#F1F5F9]"
                                    >
                                      <RotateCw className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      aria-label="Phóng to ảnh"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setZoomImg(photo.src);
                                      }}
                                      className="grid h-7 w-7 cursor-pointer place-items-center rounded-md text-[#2563EB] hover:bg-[#EFF6FF]"
                                    >
                                      <ZoomIn className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </>
                              )}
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
                value={view.comment}
                onChange={(e) => {
                  const nextVal = e.target.value;
                  setDirty(true);
                  updateDraft((base) => ({ ...base, comment: nextVal }));
                }}
                placeholder="Nhận xét..."
                className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#2563EB]"
              />
            </div>

            {view.saveError ? (
              <div
                role="alert"
                className="shrink-0 border-t border-[#FECACA] bg-[#FEF2F2] px-4 py-2 text-xs font-semibold text-[#991B1B]"
              >
                {view.saveError}
              </div>
            ) : null}

            <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
              <button
                type="button"
                onClick={requestClose}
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
        </div>
      </div>

      {pendingConfirm ? (
        <InlineConfirm
          message={
            pendingConfirm.kind === "close"
              ? "Bản chấm chưa lưu sẽ bị mất. Vẫn đóng?"
              : pendingConfirm.kind === "ai"
                ? `AI sẽ ghi đè điểm và nhận xét của ${pendingConfirm.typedCount} câu đã có điểm. Vẫn tiếp tục?`
                : `Còn ${pendingConfirm.blankCount} câu chưa nhập điểm, sẽ được lưu là 0 điểm. Vẫn tiếp tục?`
          }
          confirmLabel={pendingConfirm.kind === "close" ? "Đóng" : "Tiếp tục"}
          onCancel={() => setPendingConfirm(null)}
          onConfirm={() => {
            const current = pendingConfirm;
            setPendingConfirm(null);
            if (current.kind === "close") {
              onClose();
              return;
            }
            if (current.kind === "ai") {
              void runSuggestWithAi();
              return;
            }
            skipBlankConfirmRef.current = true;
            commit(current.goNext);
          }}
        />
      ) : null}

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
  ariaLabel,
  onChange,
}: {
  hour: string;
  minute: string;
  ariaLabel: string;
  onChange: (nextHour: string, nextMinute: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const hourInputRef = useRef<HTMLInputElement | null>(null);
  const minuteInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function handleOutsideClick(event: MouseEvent) {
      const target = event.target as Node;
      if (!popoverRef.current?.contains(target) && !triggerRef.current?.contains(target)) {
        setOpen(false);
      }
    }
    function handleScroll(event: Event) {
      const target = event.target as Node | null;
      if (target && popoverRef.current?.contains(target)) return;
      setOpen(false);
    }
    function handleResize() {
      setOpen(false);
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.stopPropagation();
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", handleResize);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", handleResize);
    };
  }, [open]);

  function togglePopover() {
    if (open) {
      setOpen(false);
      return;
    }
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const width = 208;
    const height = 228;
    const left = Math.min(Math.max(12, rect.right - width), Math.max(12, window.innerWidth - width - 12));
    const spaceBelow = window.innerHeight - rect.bottom;
    const top =
      spaceBelow < height + 12 && rect.top > height + 12
        ? rect.top - height - 6
        : rect.bottom + 6;
    setCoords({ top, left });
    setOpen(true);
  }

  function handleHourChange(raw: string) {
    const digits = raw.replace(/\D/g, "");
    if (!digits) {
      onChange("", minute);
      return;
    }
    const effective =
      digits.length > 2 ? extractInsertedDigit(hour, digits) : digits;

    if (effective.length === 1) {
      const num = Number(effective);
      if (num > 2) {
        onChange(`0${effective}`, minute);
        minuteInputRef.current?.focus();
        minuteInputRef.current?.select();
      } else {
        onChange(effective, minute);
      }
      return;
    }
    const clamped = Math.min(23, Number(effective.slice(0, 2)));
    onChange(String(clamped).padStart(2, "0"), minute);
    minuteInputRef.current?.focus();
    minuteInputRef.current?.select();
  }

  function handleMinuteChange(raw: string) {
    const digits = raw.replace(/\D/g, "");
    if (!digits) {
      onChange(hour, "");
      return;
    }
    const effective =
      digits.length > 2 ? extractInsertedDigit(minute, digits) : digits;

    if (effective.length === 1) {
      const num = Number(effective);
      if (num > 5) {
        onChange(hour, `0${effective}`);
      } else {
        onChange(hour, effective);
      }
      return;
    }
    const clamped = Math.min(59, Number(effective.slice(0, 2)));
    onChange(hour, String(clamped).padStart(2, "0"));
  }

  function stepHour(delta: number) {
    const cur = hour === "" ? 0 : Number(hour);
    const next = (cur + delta + 24) % 24;
    onChange(String(next).padStart(2, "0"), minute || "00");
  }

  function stepMinute(delta: number) {
    const cur = minute === "" ? 0 : Number(minute);
    const next = (cur + delta + 60) % 60;
    onChange(hour || "00", String(next).padStart(2, "0"));
  }

  const hasValue = Boolean(hour || minute);

  return (
    <div className="inline-flex h-10 items-center rounded-xl border border-[#E2E8F0] bg-white px-2 focus-within:border-[#2563EB] md:h-9">
      <input
        ref={hourInputRef}
        type="text"
        inputMode="numeric"
        aria-label={`${ariaLabel} - giờ`}
        value={hour}
        placeholder="--"
        onChange={(e) => handleHourChange(e.target.value)}
        onBlur={() => {
          if (hour.length === 1) onChange(`0${hour}`, minute);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp") {
            e.preventDefault();
            stepHour(1);
          } else if (e.key === "ArrowDown") {
            e.preventDefault();
            stepHour(-1);
          } else if (e.key === ":") {
            e.preventDefault();
            minuteInputRef.current?.focus();
            minuteInputRef.current?.select();
          }
        }}
        className="w-8 bg-transparent text-center text-xs font-semibold text-[#0F172A] tabular-nums outline-none placeholder:text-[#94A3B8] md:w-7"
      />
      <span className="px-0.5 text-xs font-bold text-[#94A3B8]">:</span>
      <input
        ref={minuteInputRef}
        type="text"
        inputMode="numeric"
        aria-label={`${ariaLabel} - phút`}
        value={minute}
        placeholder="--"
        onChange={(e) => handleMinuteChange(e.target.value)}
        onBlur={() => {
          if (minute.length === 1) onChange(hour, `0${minute}`);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp") {
            e.preventDefault();
            stepMinute(5);
          } else if (e.key === "ArrowDown") {
            e.preventDefault();
            stepMinute(-5);
          } else if (e.key === "Backspace" && !minute) {
            e.preventDefault();
            hourInputRef.current?.focus();
          }
        }}
        className="w-8 bg-transparent text-center text-xs font-semibold text-[#0F172A] tabular-nums outline-none placeholder:text-[#94A3B8] md:w-7"
      />

      {hasValue ? (
        <button
          type="button"
          aria-label={`Xóa ${ariaLabel}`}
          onClick={() => onChange("", "")}
          className="ml-0.5 grid h-5 w-5 cursor-pointer place-items-center rounded text-[#94A3B8] hover:bg-[#F1F5F9] hover:text-[#475569]"
        >
          <X className="h-3 w-3" />
        </button>
      ) : null}

      <button
        ref={triggerRef}
        type="button"
        aria-label={`Chọn nhanh ${ariaLabel}`}
        aria-expanded={open}
        onClick={togglePopover}
        className={`ml-0.5 grid h-6 w-6 cursor-pointer place-items-center rounded-md transition ${
          open
            ? "bg-[#EFF6FF] text-[#2563EB]"
            : "text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
        }`}
      >
        <Clock className="h-3.5 w-3.5" />
      </button>

      {open ? (
        <div
          ref={popoverRef}
          style={{ top: coords.top, left: coords.left }}
          onClick={(e) => e.stopPropagation()}
          className="fixed z-50 w-52 rounded-xl border border-[#E2E8F0] bg-white p-2 shadow-xl"
        >
          <div className="grid grid-cols-2 gap-1.5">
            <div>
              <p className="mb-1 text-center text-[10px] font-bold tracking-wide text-[#64748B] uppercase">
                Giờ
              </p>
              <div className="grid max-h-36 grid-cols-3 gap-1 overflow-y-auto pr-0.5">
                {QUICK_HOURS.map((h) => {
                  const active = hour.padStart(2, "0") === h && hour !== "";
                  return (
                    <button
                      key={h}
                      type="button"
                      onClick={() => onChange(h, minute || "00")}
                      className={`h-7 cursor-pointer rounded-md text-xs font-semibold tabular-nums transition ${
                        active
                          ? "bg-[#2563EB] text-white"
                          : "bg-[#F8FAFC] text-[#334155] hover:bg-[#EFF6FF] hover:text-[#2563EB]"
                      }`}
                    >
                      {h}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="mb-1 text-center text-[10px] font-bold tracking-wide text-[#64748B] uppercase">
                Phút
              </p>
              <div className="grid max-h-36 grid-cols-2 gap-1 overflow-y-auto pr-0.5">
                {QUICK_MINUTES.map((m) => {
                  const active = minute.padStart(2, "0") === m && minute !== "";
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        onChange(hour || "08", m);
                        setOpen(false);
                      }}
                      className={`h-7 cursor-pointer rounded-md text-xs font-semibold tabular-nums transition ${
                        active
                          ? "bg-[#2563EB] text-white"
                          : "bg-[#F8FAFC] text-[#334155] hover:bg-[#EFF6FF] hover:text-[#2563EB]"
                      }`}
                    >
                      {m}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-2 flex items-center justify-between border-t border-[#F1F5F9] pt-1.5">
            <button
              type="button"
              onClick={() => {
                onChange("", "");
                setOpen(false);
              }}
              className="h-6 cursor-pointer rounded px-2 text-[11px] font-medium text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
            >
              Xóa
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="h-6 cursor-pointer rounded-md bg-[#2563EB] px-2.5 text-[11px] font-semibold text-white hover:bg-[#1D4ED8]"
            >
              Xong
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function DateViInput({
  value,
  ariaLabel,
  onChange,
}: {
  value: string;
  ariaLabel: string;
  onChange: (nextIso: string) => void;
}) {
  const [text, setText] = useState(() => (value ? isoToViDate(value) : ""));
  const focusedRef = useRef(false);
  const pickerRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!focusedRef.current) {
      setText(value ? isoToViDate(value) : "");
    }
  }, [value]);

  function handleChange(raw: string) {
    const digits = raw.replace(/\D/g, "").slice(0, 8);
    let formatted = digits;
    if (digits.length > 4) {
      formatted = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4, 8)}`;
    } else if (digits.length > 2) {
      formatted = `${digits.slice(0, 2)}/${digits.slice(2)}`;
    }
    setText(formatted);
    if (!digits) {
      onChange("");
      return;
    }
    if (digits.length === 8) {
      const iso = viDateToIso(formatted);
      if (iso) onChange(iso);
    }
  }

  return (
    <div className="relative inline-flex h-9 w-[158px] items-center rounded-xl border border-[#E2E8F0] bg-white px-2.5 focus-within:border-[#2563EB] md:w-[142px]">
      <input
        type="text"
        inputMode="numeric"
        aria-label={ariaLabel}
        value={text}
        placeholder="dd/mm/yyyy"
        onFocus={() => {
          focusedRef.current = true;
        }}
        onChange={(e) => handleChange(e.target.value)}
        onBlur={() => {
          focusedRef.current = false;
          if (!text.trim()) {
            onChange("");
            return;
          }
          const iso = viDateToIso(text);
          if (iso) {
            setText(isoToViDate(iso));
            onChange(iso);
          } else {
            setText(value ? isoToViDate(value) : "");
          }
        }}
        className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-[#0F172A] tabular-nums outline-none placeholder:font-normal placeholder:text-[#94A3B8]"
      />

      <div className="relative ml-1 grid h-6 w-6 shrink-0 place-items-center rounded-md text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#2563EB]">
        <Calendar className="pointer-events-none h-3.5 w-3.5" />
        <input
          ref={pickerRef}
          type="date"
          aria-label={`Chọn lịch ${ariaLabel}`}
          value={value || ""}
          onChange={(e) => {
            const nextIso = e.target.value;
            onChange(nextIso);
            setText(nextIso ? isoToViDate(nextIso) : "");
          }}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </div>
    </div>
  );
}

function QuestionPointInput({
  value,
  ariaLabel,
  defaultValue,
  onChange,
}: {
  value: number;
  ariaLabel: string;
  defaultValue: number;
  onChange: (next: number) => void;
}) {
  const [text, setText] = useState(() => formatScore(value));
  const focusedRef = useRef(false);

  useEffect(() => {
    if (!focusedRef.current) {
      setText(formatScore(value));
    }
  }, [value]);

  return (
    <input
      type="text"
      inputMode="decimal"
      aria-label={ariaLabel}
      value={text}
      onFocus={() => {
        focusedRef.current = true;
      }}
      onChange={(e) => {
        const raw = e.target.value;
        if (!/^[0-9.,\s]*$/.test(raw)) return;
        setText(raw);
        const cleaned = raw.replace(/\s/g, "").replace(",", ".");
        const parsed = Number(cleaned);
        if (cleaned && Number.isFinite(parsed) && parsed >= 0) {
          onChange(Math.round(parsed * 100) / 100);
        }
      }}
      onBlur={() => {
        focusedRef.current = false;
        const cleaned = text.replace(/\s/g, "").replace(",", ".");
        const parsed = Number(cleaned);
        if (!cleaned || !Number.isFinite(parsed) || parsed < 0) {
          const fallback = Number.isFinite(defaultValue) && defaultValue >= 0 ? defaultValue : value;
          setText(formatScore(fallback));
          onChange(fallback);
          return;
        }
        const rounded = Math.round(parsed * 100) / 100;
        setText(formatScore(rounded));
        onChange(rounded);
      }}
      className="h-10 w-16 rounded-lg border border-[#E2E8F0] bg-white px-2 text-center text-xs font-bold text-[#0F172A] tabular-nums outline-none focus:border-[#2563EB] md:h-8"
    />
  );
}

function ShortAnswerKeyCard({
  index,
  label,
  value,
  invalid,
  onChange,
  onRemove,
}: {
  index: number;
  label?: string;
  value: string;
  invalid?: boolean;
  onChange: (next: string) => void;
  onRemove?: () => void;
}) {
  const displayLabel = label ?? `Câu ${index + 1}`;
  return (
    <div
      className={`flex items-center gap-2 rounded-xl border bg-white px-2.5 py-2 transition ${
        invalid ? "border-[#FCA5A5] bg-[#FEF2F2]/50" : "border-[#E2E8F0] focus-within:border-[#2563EB]"
      }`}
    >
      <span className="shrink-0 text-xs font-bold text-[#475569]">{displayLabel}</span>
      <input
        type="text"
        aria-label={`Đáp án trả lời ngắn ${displayLabel}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="vd: -2,5"
        className="min-w-0 flex-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1 text-center font-heading text-xs font-bold text-[#0F172A] tabular-nums outline-none focus:border-[#2563EB] focus:bg-white"
      />
      {onRemove ? (
        <button
          type="button"
          aria-label={`Xóa ${displayLabel}`}
          onClick={onRemove}
          className="grid h-6 w-6 shrink-0 cursor-pointer place-items-center rounded-md text-[#94A3B8] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      ) : null}
    </div>
  );
}

function newEssayQuestionId() {
  return `eq_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function normalizeTuple(row: unknown): [boolean, boolean, boolean, boolean] {
  const arr = Array.isArray(row) ? row : [];
  return [Boolean(arr[0]), Boolean(arr[1]), Boolean(arr[2]), Boolean(arr[3])];
}

function composeSchedule(date: string, hour: string, minute: string): {
  value: string;
  error?: string;
} {
  const h = hour.trim();
  const m = minute.trim();
  if (!h && !m) {
    return { value: "" };
  }
  if (!date.trim()) {
    return { value: "", error: "Chưa chọn ngày cho mốc thời gian." };
  }
  if (!h) {
    return { value: "", error: "Hãy nhập đủ giờ khi đặt lịch." };
  }
  const hNum = Number(h);
  const mNum = m === "" ? 0 : Number(m);
  if (!Number.isInteger(hNum) || hNum < 0 || hNum > 23) {
    return { value: "", error: "Giờ phải nằm trong khoảng 00 đến 23." };
  }
  if (!Number.isInteger(mNum) || mNum < 0 || mNum > 59) {
    return { value: "", error: "Phút phải nằm trong khoảng 00 đến 59." };
  }
  return {
    value: `${date}T${String(hNum).padStart(2, "0")}:${String(mNum).padStart(2, "0")}`,
  };
}

// Ô nhập số câu: chỉ đổi số câu khi rời ô hoặc nhấn Enter, để gõ dở hay xóa bớt chữ số không làm mất đáp án đã nhập
function CountInput({
  value,
  max,
  ariaLabel,
  onCommit,
}: {
  value: number;
  max: number;
  ariaLabel: string;
  onCommit: (next: number) => void;
}) {
  const [text, setText] = useState(String(value));

  useEffect(() => {
    setText(String(value));
  }, [value]);

  function commit() {
    const trimmed = text.trim();
    if (trimmed === "") {
      setText(String(value));
      return;
    }
    const next = Math.max(0, Math.min(max, Math.floor(Number(trimmed))));
    setText(String(next));
    if (next !== value) onCommit(next);
  }

  return (
    <input
      type="text"
      inputMode="numeric"
      aria-label={ariaLabel}
      value={text}
      onChange={(event) => setText(event.target.value.replace(/\D/g, "").slice(0, 3))}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          commit();
        }
      }}
      className="h-10 w-14 rounded-lg border border-[#E2E8F0] px-2 text-center font-bold text-[#0F172A] tabular-nums outline-none focus:border-[#2563EB] md:h-8"
    />
  );
}

function ExamModal({
  classId,
  initialExam,
  onClose,
  onSave,
}: {
  classId: string;
  initialExam: ExamExtended | null;
  onClose: () => void;
  onSave: (exam: StoredExam) => void;
}) {
  const defaultDate = initialExam?.date || localISODate();
  const initOpen = splitSchedule(initialExam?.openAt, defaultDate);
  const initClose = splitSchedule(initialExam?.closeAt, defaultDate);
  const initialOpenAt = initialExam?.openAt ?? "";
  const initialCloseAt = initialExam?.closeAt ?? "";

  const [draftId] = useState(
    () =>
      initialExam?.id ??
      `exam_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
  );
  const [draftSlug] = useState<string>(() => {
    if (initialExam?.slug) return initialExam.slug;
    return `de-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  });

  const [title, setTitle] = useState(initialExam?.title ?? "");
  const [examDate, setExamDate] = useState(defaultDate);

  const [openDate, setOpenDate] = useState(initOpen.date);
  const [openHour, setOpenHour] = useState(initOpen.hour);
  const [openMinute, setOpenMinute] = useState(initOpen.minute);

  const [closeDate, setCloseDate] = useState(initClose.date);
  const [closeHour, setCloseHour] = useState(initClose.hour);
  const [closeMinute, setCloseMinute] = useState(initClose.minute);

  const [examFileUrl, setExamFileUrl] = useState(initialExam?.examFileUrl ?? "");
  const [examFileName, setExamFileName] = useState(initialExam?.examFileName ?? "");
  const [examFileType, setExamFileType] = useState<"pdf" | "image" | "">(
    initialExam?.examFileType ?? "",
  );
  const [fileBusy, setFileBusy] = useState(false);
  const [fileError, setFileError] = useState("");

  const [part1, setPart1] = useState<Choice[]>(() =>
    initialExam ? [...initialExam.part1] : Array.from({ length: 12 }, () => "A" as Choice),
  );
  const [part2, setPart2] = useState<[boolean, boolean, boolean, boolean][]>(() =>
    initialExam
      ? initialExam.part2.map(normalizeTuple)
      : Array.from(
          { length: 4 },
          () => [true, true, false, false] as [boolean, boolean, boolean, boolean],
        ),
  );
  const [part3, setPart3] = useState<string[]>(() =>
    initialExam ? [...initialExam.part3] : [],
  );

  const [part1Point, setPart1Point] = useState<number>(
    initialExam?.part1Point ?? DEFAULT_QUESTION_POINTS.I,
  );
  const [part2Point, setPart2Point] = useState<number>(
    initialExam?.part2Point ?? DEFAULT_QUESTION_POINTS.II,
  );
  const [part3Point, setPart3Point] = useState<number>(
    initialExam?.part3Point ?? DEFAULT_QUESTION_POINTS.III,
  );

  const [part1QuickText, setPart1QuickText] = useState("");
  const [showPart1Quick, setShowPart1Quick] = useState(false);

  // Sinh id đúng một lần để essay và essayMaxTexts luôn dùng chung khóa, kể cả khi đề cũ thiếu id
  const [initialEssayItems] = useState<EssayQuestionItem[]>(() =>
    (initialExam?.essay ?? []).map((eq) => ({
      id: eq.id || newEssayQuestionId(),
      maxScore: safeMaxScore(eq.maxScore, 1),
      sampleSolutionText: eq.sampleSolutionText ?? "",
      sampleSolutionImages: [...(eq.sampleSolutionImages ?? [])],
    })),
  );
  const [essay, setEssay] = useState<EssayQuestionItem[]>(initialEssayItems);
  const [essayMaxTexts, setEssayMaxTexts] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    initialEssayItems.forEach((eq) => {
      map[eq.id] = formatScore(eq.maxScore);
    });
    return map;
  });

  const [essayImageBusyCount, setEssayImageBusyCount] = useState(0);
  const [zoomImg, setZoomImg] = useState<string | null>(null);
  const [formError, setFormError] = useState("");
  const [invalidEssayIds, setInvalidEssayIds] = useState<string[]>([]);
  const [invalidPart3Idx, setInvalidPart3Idx] = useState<number[]>([]);
  const [isDirty, setIsDirty] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [confirmSuspicious, setConfirmSuspicious] = useState<string | null>(null);
  const skipSuspiciousRef = useRef(false);

  const mountedRef = useRef(true);
  const uploadSeqRef = useRef(0);
  const backdropDownRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Không đóng ExamModal khi bấm Escape để tránh mất dữ liệu đang nhập; chỉ đóng ảnh phóng to
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (zoomImg) {
        event.stopPropagation();
        setZoomImg(null);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [zoomImg]);

  const markDirty = () => {
    if (!isDirty) setIsDirty(true);
    if (confirmDiscard) setConfirmDiscard(false);
  };

  function requestClose() {
    if (isDirty) {
      setConfirmDiscard(true);
      return;
    }
    onClose();
  }

  const objMaxes = useMemo(
    () =>
      getPartMaxScores({
        part1,
        part2,
        part3,
        part1Point,
        part2Point,
        part3Point,
      }),
    [part1, part2, part3, part1Point, part2Point, part3Point],
  );

  const essayMaxTotal = useMemo(() => {
    return essay.reduce((sum, eq) => {
      const raw = (essayMaxTexts[eq.id] ?? "").trim().replace(/\s/g, "").replace(",", ".");
      const num = Number(raw);
      return sum + (raw && Number.isFinite(num) && num > 0 ? num : 0);
    }, 0);
  }, [essay, essayMaxTexts]);

  const grandTotalMax = Math.round((objMaxes.total + essayMaxTotal) * 100) / 100;

  function resizePart1(nextCount: number) {
    const count = Math.max(0, Math.min(50, nextCount));
    markDirty();
    setPart1((prev) => {
      if (count <= prev.length) return prev.slice(0, count);
      return [...prev, ...Array.from({ length: count - prev.length }, () => "A" as Choice)];
    });
  }

  function applyPart1Quick() {
    const parsed = (part1QuickText.toUpperCase().match(/[ABCD]/g) ?? []) as Choice[];
    if (parsed.length === 0) return;
    markDirty();
    setPart1(parsed.slice(0, 50));
    setPart1QuickText("");
    setShowPart1Quick(false);
  }

  function resizePart2(nextCount: number) {
    const count = Math.max(0, Math.min(20, nextCount));
    markDirty();
    setPart2((prev) => {
      if (count <= prev.length) return prev.slice(0, count);
      return [
        ...prev,
        ...Array.from(
          { length: count - prev.length },
          () => [true, true, false, false] as [boolean, boolean, boolean, boolean],
        ),
      ];
    });
  }

  function resizePart3(nextCount: number) {
    const count = Math.max(0, Math.min(20, nextCount));
    markDirty();
    setInvalidPart3Idx([]);
    setPart3((prev) => {
      if (count <= prev.length) return prev.slice(0, count);
      return [...prev, ...Array.from({ length: count - prev.length }, () => "")];
    });
  }

  function addEssayQuestion() {
    const id = newEssayQuestionId();
    markDirty();
    setEssay((prev) => [
      ...prev,
      { id, maxScore: 1, sampleSolutionText: "", sampleSolutionImages: [] },
    ]);
    setEssayMaxTexts((prev) => ({ ...prev, [id]: "1" }));
  }

  function removeEssayQuestion(id: string) {
    markDirty();
    setInvalidEssayIds((prev) => prev.filter((item) => item !== id));
    setEssay((prev) => prev.filter((eq) => eq.id !== id));
    setEssayMaxTexts((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }

  async function handleExamFilePick(file: File | null) {
    if (!file) return;
    const detected = examFileKind(file);
    if (!detected) {
      setFileError("Chỉ hỗ trợ file PDF hoặc ảnh (JPG, PNG, WEBP).");
      return;
    }

    const seq = ++uploadSeqRef.current;
    setFileBusy(true);
    setFileError("");
    try {
      const uploaded = (await uploadExamFile(file, draftSlug)) as unknown;
      if (!mountedRef.current || seq !== uploadSeqRef.current) return;

      let nextUrl = "";
      let nextName = file.name;
      let nextType: "pdf" | "image" | "" = detected;

      if (typeof uploaded === "string") {
        nextUrl = uploaded;
      } else if (uploaded && typeof uploaded === "object") {
        const obj = uploaded as Record<string, unknown>;
        if (typeof obj.url === "string") nextUrl = obj.url;
        if (typeof obj.name === "string" && obj.name) nextName = obj.name;
        if (typeof obj.fileName === "string" && obj.fileName) nextName = obj.fileName;
        if (obj.type === "pdf" || obj.type === "image") nextType = obj.type;
        if (obj.fileType === "pdf" || obj.fileType === "image") nextType = obj.fileType;
      }

      if (!nextUrl) {
        throw new Error("Không nhận được đường dẫn file đề.");
      }
      markDirty();
      setExamFileUrl(nextUrl);
      setExamFileName(nextName);
      setExamFileType(resolveExamFileType(nextUrl, nextType, nextName) ?? detected);
    } catch (err) {
      if (!mountedRef.current || seq !== uploadSeqRef.current) return;
      setFileError(err instanceof Error ? err.message : "Chưa tải được file đề lên.");
    } finally {
      if (mountedRef.current && seq === uploadSeqRef.current) {
        setFileBusy(false);
      }
    }
  }

  async function appendEssayImages(questionId: string, files: File[]) {
    const imageFiles = files.filter((file) => file.type.startsWith("image/"));
    if (imageFiles.length === 0) return;

    const currentCount = essay.find((eq) => eq.id === questionId)?.sampleSolutionImages.length ?? 0;
    const room = Math.max(0, 6 - currentCount);
    if (room === 0) {
      setFormError("Mỗi câu tự luận đính kèm tối đa 6 ảnh lời giải mẫu.");
      return;
    }

    const batch = imageFiles.slice(0, room);
    setEssayImageBusyCount((c) => c + 1);
    try {
      const results = await Promise.allSettled(batch.map((file) => compressSolutionImage(file)));
      if (!mountedRef.current) return;
      const compressed = results.flatMap((result) =>
        result.status === "fulfilled" ? [result.value] : [],
      );
      const failed = results.length - compressed.length;
      if (compressed.length > 0) {
        markDirty();
        setEssay((prev) =>
          prev.map((eq) =>
            eq.id === questionId
              ? {
                  ...eq,
                  sampleSolutionImages: [...eq.sampleSolutionImages, ...compressed].slice(0, 6),
                }
              : eq,
          ),
        );
      }
      if (failed > 0) {
        setFormError(
          `${failed} ảnh không đọc được (HEIC hoặc file lỗi). Hãy dùng ảnh JPG hoặc PNG.`,
        );
      }
    } catch {
      if (mountedRef.current) {
        setFormError("Chưa đọc được ảnh lời giải mẫu.");
      }
    } finally {
      if (mountedRef.current) {
        setEssayImageBusyCount((c) => Math.max(0, c - 1));
      }
    }
  }

  function handleSolutionPaste(questionId: string, event: ClipboardEvent<HTMLTextAreaElement>) {
    const items = Array.from(event.clipboardData?.items ?? []);
    const pastedImages: File[] = [];
    for (const item of items) {
      if (item.kind === "file" && item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) pastedImages.push(file);
      }
    }
    if (pastedImages.length > 0) {
      event.preventDefault();
      void appendEssayImages(questionId, pastedImages);
    }
  }

  function handleSubmit() {
    if (fileBusy || essayImageBusyCount > 0) return;

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setFormError("Hãy nhập tên đề kiểm tra.");
      return;
    }

    if (part1.length === 0 && part2.length === 0 && part3.length === 0 && essay.length === 0) {
      setFormError("Đề kiểm tra cần ít nhất 1 câu trắc nghiệm hoặc 1 câu tự luận.");
      return;
    }

    const openSchedule = composeSchedule(openDate, openHour, openMinute);
    if (openSchedule.error) {
      setFormError(`Thời gian mở: ${openSchedule.error}`);
      return;
    }
    const closeSchedule = composeSchedule(closeDate, closeHour, closeMinute);
    if (closeSchedule.error) {
      setFormError(`Thời gian đóng: ${closeSchedule.error}`);
      return;
    }
    if (openSchedule.value && closeSchedule.value && closeSchedule.value <= openSchedule.value) {
      setFormError("Thời gian đóng phải sau thời gian mở.");
      return;
    }

    const emptyPart3: number[] = [];
    part3.forEach((ans, idx) => {
      if (!ans.trim()) emptyPart3.push(idx);
    });
    if (emptyPart3.length > 0) {
      setInvalidPart3Idx(emptyPart3);
      setFormError(
        `Chưa nhập đáp án trả lời ngắn cho câu ${emptyPart3.map((i) => i + 1).join(", ")}.`,
      );
      return;
    }
    setInvalidPart3Idx([]);

    const badEssayIds: string[] = [];
    const normalizedEssay: EssayQuestionItem[] = essay.map((eq) => {
      const raw = (essayMaxTexts[eq.id] ?? "").trim().replace(/\s/g, "").replace(",", ".");
      const num = Number(raw);
      if (!raw || !Number.isFinite(num) || num <= 0) {
        badEssayIds.push(eq.id);
      }
      const maxScore = Number.isFinite(num) && num > 0 ? Math.round(num * 100) / 100 : 0;
      return {
        id: eq.id,
        maxScore,
        sampleSolutionText: sanitizePastedSolution(eq.sampleSolutionText ?? "").trim(),
        sampleSolutionImages: [...eq.sampleSolutionImages],
      };
    });

    if (badEssayIds.length > 0) {
      setInvalidEssayIds(badEssayIds);
      setFormError("Điểm tối đa của mỗi câu tự luận phải lớn hơn 0.");
      return;
    }
    setInvalidEssayIds([]);
    setFormError("");

    const suspicious: string[] = [];
    if (part1.length >= 4 && new Set(part1).size === 1) {
      suspicious.push(`Phần I đang cùng một đáp án (${part1[0]})`);
    }
    if (part2.length > 0 && part2.every((row) => row[0] && row[1] && !row[2] && !row[3])) {
      suspicious.push("Phần II đang là đáp án mặc định Đ - Đ - S - S");
    }
    if (suspicious.length > 0 && !skipSuspiciousRef.current) {
      setConfirmSuspicious(
        `${suspicious.join("; ")}. Thầy cô đã nhập đúng đáp án chưa? Vẫn lưu đề này?`,
      );
      return;
    }
    skipSuspiciousRef.current = false;
    setConfirmSuspicious(null);

    const targetId = draftId;
    const nextOpenAt = openSchedule.value;
    const nextCloseAt = closeSchedule.value;
    const scheduleChanged = nextOpenAt !== initialOpenAt || nextCloseAt !== initialCloseAt;

    let nextAccepting: boolean | undefined;
    let nextStatusChoice: ExamStatus | undefined;

    if (initialExam && !scheduleChanged) {
      // Giữ nguyên trạng thái đóng/mở hiện có khi chỉ sửa nội dung hoặc đáp án
      nextAccepting = initialExam.accepting;
      nextStatusChoice = initialExam.statusChoice;
    } else {
      const now = localStamp();
      const isScheduled = Boolean(nextOpenAt && nextOpenAt > now);
      const isExpired = Boolean(nextCloseAt && nextCloseAt <= now);
      nextAccepting = !isScheduled && !isExpired;
      nextStatusChoice = undefined;
      if (initialExam) {
        rememberManualClose(targetId, false);
      }
    }

    const nextExam: ExamExtended = {
      ...(initialExam ?? {}),
      id: targetId,
      slug: initialExam?.slug ? examSlug(initialExam) : newExamSlug(trimmedTitle),
      classId,
      title: trimmedTitle,
      date: examDate || localISODate(),
      part1: part1.slice(),
      part2: part2.map((row): [boolean, boolean, boolean, boolean] => [
        Boolean(row[0]),
        Boolean(row[1]),
        Boolean(row[2]),
        Boolean(row[3]),
      ]),
      part3: part3.map((ans) => ans.trim()),
      part1Point: part1.length > 0 ? part1Point : initialExam?.part1Point,
      part2Point: part2.length > 0 ? part2Point : initialExam?.part2Point,
      part3Point: part3.length > 0 ? part3Point : initialExam?.part3Point,
      essay: normalizedEssay,
      examFileUrl: examFileUrl || undefined,
      examFileName: examFileUrl ? examFileName || undefined : undefined,
      examFileType: examFileUrl ? examFileType || undefined : undefined,
      openAt: nextOpenAt || undefined,
      closeAt: nextCloseAt || undefined,
      accepting: nextAccepting,
      statusChoice: nextStatusChoice,
      reveal: initialExam?.reveal,
    };

    try {
      onSave(nextExam as StoredExam);
    } catch {
      setFormError(
        "Chưa lưu được đề, có thể bộ nhớ trình duyệt đã đầy. Hãy bớt ảnh lời giải mẫu rồi lưu lại.",
      );
    }
  }

  return (
    <div
      onMouseDown={(event) => {
        backdropDownRef.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        // Chỉ xử lý khi bấm xuống và nhả ra đều ở nền; đang có thay đổi thì hiện thanh xác nhận thay vì im lặng
        if (event.target === event.currentTarget && backdropDownRef.current) requestClose();
        backdropDownRef.current = false;
      }}
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0F172A]/50 p-0 backdrop-blur-[1px] sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={initialExam ? "Sửa đề kiểm tra" : "Tạo đề kiểm tra"}
        onClick={(e) => e.stopPropagation()}
        className="relative flex h-full w-full max-w-4xl flex-col overflow-hidden bg-white shadow-2xl sm:h-auto sm:max-h-[92vh] sm:rounded-2xl sm:border sm:border-[#CBD5E1]"
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#E2E8F0] px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <h3 className="font-heading text-base font-extrabold text-[#0F172A]">
              {initialExam ? "Sửa đề kiểm tra" : "Tạo đề kiểm tra"}
            </h3>
            <p className="mt-0.5 text-xs text-[#64748B] tabular-nums">
              Tổng thang điểm:{" "}
              <strong className="text-[#2563EB]">{formatScore(grandTotalMax)}đ</strong>
              {objMaxes.total > 0 ? ` · Trắc nghiệm ${formatScore(objMaxes.total)}đ` : ""}
              {essayMaxTotal > 0 ? ` · Tự luận ${formatScore(essayMaxTotal)}đ` : ""}
            </p>
          </div>
          <button
            type="button"
            aria-label="Đóng cửa sổ"
            onClick={requestClose}
            className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] md:h-8 md:w-8"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5">
          {/* Thông tin cơ bản */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
            <div className="space-y-1">
              <label
                htmlFor="exam-modal-title"
                className="block text-xs font-semibold text-[#334155]"
              >
                Tên bài kiểm tra
              </label>
              <input
                id="exam-modal-title"
                type="text"
                value={title}
                onChange={(e) => {
                  markDirty();
                  setTitle(e.target.value);
                  if (formError) setFormError("");
                }}
                placeholder="vd: Kiểm tra chương Hàm số - Lớp 12A1"
                className="h-9 w-full rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm font-medium text-[#0F172A] outline-none focus:border-[#2563EB]"
              />
            </div>

            <div className="space-y-1">
              <span className="block text-xs font-semibold text-[#334155]">Ngày kiểm tra</span>
              <DateViInput
                ariaLabel="Ngày kiểm tra"
                value={examDate}
                onChange={(nextIso) => {
                  markDirty();
                  setExamDate(nextIso);
                }}
              />
            </div>
          </div>

          {/* Lịch mở/đóng và đính kèm file đề */}
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 lg:grid-cols-2">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="w-28 shrink-0 text-xs font-semibold text-[#334155]">
                  Thời gian mở
                </span>
                <DateViInput
                  ariaLabel="Ngày mở đề"
                  value={openDate}
                  onChange={(iso) => {
                    markDirty();
                    setOpenDate(iso);
                  }}
                />
                <Time24Input
                  ariaLabel="Giờ mở đề"
                  hour={openHour}
                  minute={openMinute}
                  onChange={(h, m) => {
                    markDirty();
                    setOpenHour(h);
                    setOpenMinute(m);
                  }}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="w-28 shrink-0 text-xs font-semibold text-[#334155]">
                  Thời gian đóng
                </span>
                <DateViInput
                  ariaLabel="Ngày đóng đề"
                  value={closeDate}
                  onChange={(iso) => {
                    markDirty();
                    setCloseDate(iso);
                  }}
                />
                <Time24Input
                  ariaLabel="Giờ đóng đề"
                  hour={closeHour}
                  minute={closeMinute}
                  onChange={(h, m) => {
                    markDirty();
                    setCloseHour(h);
                    setCloseMinute(m);
                  }}
                />
              </div>
            </div>

            <div className="flex flex-col justify-center gap-2 border-t border-[#E2E8F0] pt-2.5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#334155]">
                  <Paperclip className="h-3.5 w-3.5 text-[#2563EB]" />
                  <span>File đề bài (tùy chọn)</span>
                </span>

                <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs font-semibold text-[#334155] transition hover:border-[#2563EB] hover:text-[#2563EB]">
                  <FileText className="h-3.5 w-3.5" />
                  <span>{fileBusy ? "Đang tải..." : examFileUrl ? "Đổi file" : "Tải PDF / ảnh"}</span>
                  <input
                    type="file"
                    accept="application/pdf,image/*"
                    disabled={fileBusy}
                    onChange={(e) => {
                      const picked = e.target.files?.[0] ?? null;
                      e.target.value = "";
                      void handleExamFilePick(picked);
                    }}
                    className="hidden"
                  />
                </label>
              </div>

              {examFileUrl ? (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (examFileType === "image") {
                        setZoomImg(examFileUrl);
                      } else {
                        window.open(examFileUrl, "_blank", "noopener,noreferrer");
                      }
                    }}
                    className="flex min-w-0 cursor-pointer items-center gap-1.5 text-left text-xs font-medium text-[#2563EB] hover:underline"
                  >
                    <FileText className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{examFileName || "File đề bài"}</span>
                  </button>
                  <button
                    type="button"
                    aria-label="Gỡ file đề"
                    onClick={() => {
                      uploadSeqRef.current += 1;
                      setFileBusy(false);
                      markDirty();
                      setExamFileUrl("");
                      setExamFileName("");
                      setExamFileType("");
                    }}
                    className="grid h-6 w-6 shrink-0 cursor-pointer place-items-center rounded text-[#94A3B8] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <p className="text-[11px] text-[#64748B]">
                  Hỗ trợ PDF hoặc ảnh để xem đối chiếu ngay khi chấm tự luận.
                </p>
              )}

              {fileError ? (
                <p className="text-[11px] font-semibold text-[#B91C1C]">{fileError}</p>
              ) : null}
            </div>
          </div>

          {/* Phần I: Trắc nghiệm A/B/C/D */}
          <div className="space-y-2.5 rounded-xl border border-[#E2E8F0] bg-white p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-heading text-sm font-extrabold text-[#0F172A]">
                  Phần I · Trắc nghiệm A/B/C/D
                </span>
                <span className="rounded-md bg-[#F1F5F9] px-1.5 py-0.5 text-[11px] font-semibold text-[#475569] tabular-nums">
                  {formatScore(objMaxes.part1)}đ
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setShowPart1Quick((prev) => !prev)}
                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 font-semibold text-[#475569] hover:border-[#2563EB] hover:text-[#2563EB]"
                >
                  <ListChecks className="h-3.5 w-3.5" />
                  <span>Dán nhanh</span>
                </button>
                <label className="inline-flex items-center gap-1.5 text-[#64748B]">
                  <span>Số câu</span>
                  <CountInput
                    ariaLabel="Số câu Phần I"
                    value={part1.length}
                    max={50}
                    onCommit={resizePart1}
                  />
                </label>
                <label className="inline-flex items-center gap-1.5 text-[#64748B]">
                  <span>Điểm/câu</span>
                  <QuestionPointInput
                    ariaLabel="Điểm mỗi câu Phần I"
                    value={part1Point}
                    defaultValue={DEFAULT_QUESTION_POINTS.I}
                    onChange={(next) => {
                      markDirty();
                      setPart1Point(next);
                    }}
                  />
                </label>
              </div>
            </div>

            {showPart1Quick ? (
              <div className="flex flex-wrap items-center gap-2 rounded-lg bg-[#F8FAFC] p-2">
                <input
                  type="text"
                  value={part1QuickText}
                  onChange={(e) => setPart1QuickText(e.target.value)}
                  placeholder="Dán chuỗi đáp án, vd: ABCDABDC"
                  className="h-10 min-w-[200px] flex-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs font-semibold tracking-wider text-[#0F172A] uppercase outline-none focus:border-[#2563EB] md:h-8"
                />
                <button
                  type="button"
                  onClick={applyPart1Quick}
                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg bg-[#2563EB] px-3 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Áp dụng</span>
                </button>
              </div>
            ) : null}

            {part1.length > 0 ? (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {part1.map((answer, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]/70 px-2.5 py-1.5"
                  >
                    <span className="text-xs font-bold text-[#475569] tabular-nums">
                      {idx + 1}.
                    </span>
                    <div className="flex items-center gap-1">
                      {choices.map((choice) => {
                        const active = answer === choice;
                        return (
                          <button
                            key={choice}
                            type="button"
                            onClick={() => {
                              markDirty();
                              setPart1((prev) => prev.map((c, i) => (i === idx ? choice : c)));
                            }}
                            className={`h-6 w-6 cursor-pointer rounded-md text-xs font-bold transition ${
                              active
                                ? "bg-[#2563EB] text-white"
                                : "bg-white text-[#475569] ring-1 ring-[#E2E8F0] hover:text-[#2563EB] hover:ring-[#2563EB]"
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
            ) : (
              <p className="text-xs text-[#94A3B8]">Không có câu hỏi Phần I.</p>
            )}
          </div>

          {/* Phần II: Đúng / Sai */}
          <div className="space-y-2.5 rounded-xl border border-[#E2E8F0] bg-white p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-heading text-sm font-extrabold text-[#0F172A]">
                  Phần II · Đúng / Sai
                </span>
                <span className="rounded-md bg-[#F1F5F9] px-1.5 py-0.5 text-[11px] font-semibold text-[#475569] tabular-nums">
                  {formatScore(objMaxes.part2)}đ
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <label className="inline-flex items-center gap-1.5 text-[#64748B]">
                  <span>Số câu</span>
                  <CountInput
                    ariaLabel="Số câu Phần II"
                    value={part2.length}
                    max={20}
                    onCommit={resizePart2}
                  />
                </label>
                <label className="inline-flex items-center gap-1.5 text-[#64748B]">
                  <span>Điểm/câu</span>
                  <QuestionPointInput
                    ariaLabel="Điểm tối đa mỗi câu Phần II"
                    value={part2Point}
                    defaultValue={DEFAULT_QUESTION_POINTS.II}
                    onChange={(next) => {
                      markDirty();
                      setPart2Point(next);
                    }}
                  />
                </label>
              </div>
            </div>

            {part2.length > 0 ? (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {part2.map((flags, qIdx) => (
                  <div
                    key={qIdx}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]/70 px-3 py-2"
                  >
                    <span className="text-xs font-bold text-[#0F172A]">
                      Câu {part1.length + qIdx + 1}
                    </span>
                    <div className="flex items-center gap-2">
                      {(["a", "b", "c", "d"] as const).map((sub, subIdx) => {
                        const isTrue = flags[subIdx];
                        return (
                          <button
                            key={sub}
                            type="button"
                            onClick={() => {
                              markDirty();
                              setPart2((prev) =>
                                prev.map((row, i) => {
                                  if (i !== qIdx) return row;
                                  const next: [boolean, boolean, boolean, boolean] = [...row];
                                  next[subIdx] = !next[subIdx];
                                  return next;
                                }),
                              );
                            }}
                            className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-md px-2 text-xs font-bold transition ${
                              isTrue
                                ? "bg-[#ECFDF5] text-[#15803D] ring-1 ring-[#86EFAC]"
                                : "bg-[#FEF2F2] text-[#B91C1C] ring-1 ring-[#FECACA]"
                            }`}
                          >
                            <span className="font-semibold opacity-75">{sub}:</span>
                            <span>{isTrue ? "Đ" : "S"}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#94A3B8]">Không có câu hỏi Phần II.</p>
            )}
          </div>

          {/* Phần III: Trả lời ngắn */}
          <div className="space-y-2.5 rounded-xl border border-[#E2E8F0] bg-white p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-heading text-sm font-extrabold text-[#0F172A]">
                  Phần III · Trả lời ngắn
                </span>
                <span className="rounded-md bg-[#F1F5F9] px-1.5 py-0.5 text-[11px] font-semibold text-[#475569] tabular-nums">
                  {formatScore(objMaxes.part3)}đ
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <label className="inline-flex items-center gap-1.5 text-[#64748B]">
                  <span>Số câu</span>
                  <CountInput
                    ariaLabel="Số câu Phần III"
                    value={part3.length}
                    max={20}
                    onCommit={resizePart3}
                  />
                </label>
                <label className="inline-flex items-center gap-1.5 text-[#64748B]">
                  <span>Điểm/câu</span>
                  <QuestionPointInput
                    ariaLabel="Điểm mỗi câu Phần III"
                    value={part3Point}
                    defaultValue={DEFAULT_QUESTION_POINTS.III}
                    onChange={(next) => {
                      markDirty();
                      setPart3Point(next);
                    }}
                  />
                </label>
              </div>
            </div>

            {part3.length > 0 ? (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {part3.map((ans, idx) => (
                  <ShortAnswerKeyCard
                    key={idx}
                    index={idx}
                    label={`Câu ${part1.length + part2.length + idx + 1}`}
                    value={ans}
                    invalid={invalidPart3Idx.includes(idx)}
                    onChange={(next) => {
                      markDirty();
                      setInvalidPart3Idx((prev) => prev.filter((i) => i !== idx));
                      setPart3((prev) => prev.map((v, i) => (i === idx ? next : v)));
                    }}
                    onRemove={() => {
                      markDirty();
                      setInvalidPart3Idx([]);
                      setPart3((prev) => prev.filter((_, i) => i !== idx));
                    }}
                  />
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#94A3B8]">Không có câu hỏi Phần III.</p>
            )}
          </div>

          {/* Phần Tự luận */}
          <div className="space-y-2.5 rounded-xl border border-[#E2E8F0] bg-white p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-heading text-sm font-extrabold text-[#0F172A]">
                  Tự luận ({essay.length})
                </span>
                <span className="rounded-md bg-[#F1F5F9] px-1.5 py-0.5 text-[11px] font-semibold text-[#475569] tabular-nums">
                  {formatScore(essayMaxTotal)}đ
                </span>
              </div>

              <button
                type="button"
                onClick={addEssayQuestion}
                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[#2563EB] bg-white px-2.5 text-xs font-semibold text-[#2563EB] hover:bg-[#EFF6FF]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Thêm câu tự luận</span>
              </button>
            </div>

            {essay.length === 0 ? (
              <p className="text-xs text-[#94A3B8]">
                Chưa có câu tự luận. Bấm &quot;Thêm câu tự luận&quot; nếu bài có phần tự luận.
              </p>
            ) : (
              <div className="space-y-3">
                {essay.map((eq, idx) => {
                  const isBadScore = invalidEssayIds.includes(eq.id);
                  return (
                    <div
                      key={eq.id}
                      className={`space-y-2.5 rounded-xl border p-3 ${
                        isBadScore
                          ? "border-[#FCA5A5] bg-[#FEF2F2]/30"
                          : "border-[#E2E8F0] bg-[#F8FAFC]/60"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-heading text-xs font-extrabold text-[#0F172A]">
                          Tự luận · Câu {idx + 1}
                        </span>

                        <div className="flex items-center gap-2">
                          <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569]">
                            <span>Điểm tối đa</span>
                            <input
                              type="text"
                              inputMode="decimal"
                              aria-label={`Điểm tối đa câu tự luận ${idx + 1}`}
                              value={essayMaxTexts[eq.id] ?? ""}
                              onChange={(e) => {
                                const raw = e.target.value;
                                if (!/^[0-9.,\s]*$/.test(raw)) return;
                                markDirty();
                                setInvalidEssayIds((prev) => prev.filter((id) => id !== eq.id));
                                setEssayMaxTexts((prev) => ({ ...prev, [eq.id]: raw }));
                              }}
                              onBlur={() => {
                                const raw = (essayMaxTexts[eq.id] ?? "")
                                  .trim()
                                  .replace(/\s/g, "")
                                  .replace(",", ".");
                                const num = Number(raw);
                                if (raw && Number.isFinite(num) && num > 0) {
                                  const rounded = Math.round(num * 100) / 100;
                                  setEssayMaxTexts((prev) => ({
                                    ...prev,
                                    [eq.id]: formatScore(rounded),
                                  }));
                                  setEssay((prev) =>
                                    prev.map((item) =>
                                      item.id === eq.id ? { ...item, maxScore: rounded } : item,
                                    ),
                                  );
                                }
                              }}
                              placeholder="vd: 1,5"
                              className={`h-10 w-16 rounded-lg border bg-white px-2 text-center text-xs font-bold text-[#0F172A] tabular-nums outline-none md:h-8 ${
                                isBadScore
                                  ? "border-[#DC2626]"
                                  : "border-[#E2E8F0] focus:border-[#2563EB]"
                              }`}
                            />
                          </label>

                          <button
                            type="button"
                            aria-label={`Xóa câu tự luận ${idx + 1}`}
                            onClick={() => removeEssayQuestion(eq.id)}
                            className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-[#94A3B8] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <textarea
                        rows={3}
                        value={eq.sampleSolutionText}
                        onPaste={(e) => handleSolutionPaste(eq.id, e)}
                        onChange={(e) => {
                          const nextVal = e.target.value;
                          markDirty();
                          setEssay((prev) =>
                            prev.map((item) =>
                              item.id === eq.id ? { ...item, sampleSolutionText: nextVal } : item,
                            ),
                          );
                        }}
                        onBlur={(e) => {
                          const cleaned = sanitizePastedSolution(e.currentTarget.value);
                          if (cleaned !== eq.sampleSolutionText) {
                            setEssay((prev) =>
                              prev.map((item) =>
                                item.id === eq.id ? { ...item, sampleSolutionText: cleaned } : item,
                              ),
                            );
                          }
                        }}
                        placeholder="Nhập hoặc dán lời giải mẫu, barem chấm từng ý (có thể dán ảnh trực tiếp bằng Ctrl+V)..."
                        className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs leading-relaxed text-[#0F172A] outline-none focus:border-[#2563EB]"
                      />

                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs font-semibold text-[#334155] hover:border-[#2563EB] hover:text-[#2563EB]">
                          <ImagePlus className="h-3.5 w-3.5" />
                          <span>Thêm ảnh lời giải ({eq.sampleSolutionImages.length}/6)</span>
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            onChange={(e) => {
                              const list = Array.from(e.target.files ?? []);
                              e.target.value = "";
                              void appendEssayImages(eq.id, list);
                            }}
                            className="hidden"
                          />
                        </label>
                        {essayImageBusyCount > 0 ? (
                          <span className="text-[11px] font-medium text-[#64748B]">
                            Đang nén ảnh...
                          </span>
                        ) : null}
                      </div>

                      {eq.sampleSolutionImages.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {eq.sampleSolutionImages.map((src, imgIdx) => (
                            <div
                              key={imgIdx}
                              className="group relative h-20 w-20 overflow-hidden rounded-lg border border-[#E2E8F0] bg-white"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={src}
                                alt={`Ảnh lời giải Câu ${idx + 1} - ${imgIdx + 1}`}
                                onClick={() => setZoomImg(src)}
                                className="h-full w-full cursor-zoom-in object-cover"
                              />
                              <button
                                type="button"
                                aria-label="Phóng to ảnh lời giải"
                                onClick={() => setZoomImg(src)}
                                className="absolute bottom-1 left-1 grid h-5 w-5 cursor-pointer place-items-center rounded bg-[#0F172A]/70 text-white opacity-0 transition group-hover:opacity-100"
                              >
                                <ZoomIn className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                aria-label="Xóa ảnh lời giải"
                                onClick={() => {
                                  markDirty();
                                  setEssay((prev) =>
                                    prev.map((item) =>
                                      item.id === eq.id
                                        ? {
                                            ...item,
                                            sampleSolutionImages: item.sampleSolutionImages.filter(
                                              (_, i) => i !== imgIdx,
                                            ),
                                          }
                                        : item,
                                    ),
                                  );
                                }}
                                className="absolute top-1 right-1 grid h-5 w-5 cursor-pointer place-items-center rounded bg-[#DC2626] text-white"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Cảnh báo lỗi hoặc xác nhận bỏ thay đổi */}
        {formError ? (
          <div
            role="alert"
            className="flex shrink-0 items-center gap-2 border-t border-[#FECACA] bg-[#FEF2F2] px-4 py-2 text-xs font-semibold text-[#991B1B] sm:px-5"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{formError}</span>
          </div>
        ) : null}

        {confirmDiscard ? (
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#FDE68A] bg-[#FFFBEB] px-4 py-2.5 text-xs sm:px-5">
            <span className="font-semibold text-[#92400E]">
              Bạn có thay đổi chưa lưu. Đóng và bỏ các thay đổi này?
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmDiscard(false)}
                className="h-11 cursor-pointer rounded-lg border border-[#E2E8F0] bg-white px-2.5 font-semibold text-[#334155] md:h-8"
              >
                Tiếp tục sửa
              </button>
              <button
                type="button"
                onClick={onClose}
                className="h-11 cursor-pointer rounded-lg bg-[#DC2626] px-2.5 font-semibold text-white hover:bg-[#B91C1C] md:h-8"
              >
                Đóng &amp; bỏ
              </button>
            </div>
          </div>
        ) : null}

        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 sm:px-5">
          <button
            type="button"
            onClick={requestClose}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-xs font-semibold text-[#475569] hover:bg-[#F1F5F9]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Hủy</span>
          </button>

          <button
            type="button"
            disabled={fileBusy || essayImageBusyCount > 0}
            onClick={handleSubmit}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Check className="h-3.5 w-3.5" />
            <span>{initialExam ? "Lưu thay đổi" : "Lưu đề kiểm tra"}</span>
          </button>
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
            alt="Phóng to ảnh"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] max-w-full rounded-xl bg-white object-contain"
          />
        </div>
      ) : null}

      {confirmSuspicious ? (
        <InlineConfirm
          message={confirmSuspicious}
          confirmLabel="Vẫn lưu"
          onCancel={() => setConfirmSuspicious(null)}
          onConfirm={() => {
            skipSuspiciousRef.current = true;
            setConfirmSuspicious(null);
            handleSubmit();
          }}
        />
      ) : null}
    </div>
  );
}
