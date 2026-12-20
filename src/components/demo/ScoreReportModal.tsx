"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, X } from "lucide-react";
import { NextClassLogo } from "@/components/NextClassLogo";
import { CardExportActions } from "@/components/demo/CardExportActions";
import { PortraitStage, usePreviewScale } from "@/components/demo/PortraitCard";
import { DEFAULT_COMMENT } from "@/data/mockDemoData";
import type { Exam, ExamSubmission } from "@/lib/examStore";
import { fileSlug } from "@/lib/format";

const SLIP_THEMES = [
  {
    id: "blue",
    name: "Xanh NextClass",
    swatch: "#2563EB",
    surface: "#F2F6FF",
    border: "#DBEAFE",
    dividerLine: "#93C5FD",
    dashedBorder: "#93C5FD",
    chipBg: "#EFF6FF",
    chipBorder: "#BFDBFE",
    chipText: "#1D4ED8",
    accentText: "#1D4ED8",
    subText: "rgba(255, 255, 255, 0.92)",
    pillBg: "rgba(15, 23, 42, 0.22)",
    headerGrad: "linear-gradient(135deg, #1E3A8A 0%, #1D4ED8 55%, #2563EB 100%)",
    totalGrad: "linear-gradient(90deg, #1E3A8A 0%, #1D4ED8 100%)",
  },
  {
    id: "teal",
    name: "Xanh ngọc",
    swatch: "#0D9488",
    surface: "#F0FDFA",
    border: "#CCFBF1",
    dividerLine: "#5EEAD4",
    dashedBorder: "#5EEAD4",
    chipBg: "#F0FDFA",
    chipBorder: "#99F6E4",
    chipText: "#0F766E",
    accentText: "#0F766E",
    subText: "rgba(255, 255, 255, 0.92)",
    pillBg: "rgba(15, 23, 42, 0.22)",
    headerGrad: "linear-gradient(135deg, #115E59 0%, #0F766E 55%, #0D9488 100%)",
    totalGrad: "linear-gradient(90deg, #115E59 0%, #0F766E 100%)",
  },
  {
    id: "indigo",
    name: "Tím indigo",
    swatch: "#4F46E5",
    surface: "#EEF2FF",
    border: "#E0E7FF",
    dividerLine: "#A5B4FC",
    dashedBorder: "#A5B4FC",
    chipBg: "#EEF2FF",
    chipBorder: "#C7D2FE",
    chipText: "#3730A3",
    accentText: "#3730A3",
    subText: "rgba(255, 255, 255, 0.92)",
    pillBg: "rgba(15, 23, 42, 0.22)",
    headerGrad: "linear-gradient(135deg, #312E81 0%, #3730A3 55%, #4F46E5 100%)",
    totalGrad: "linear-gradient(90deg, #312E81 0%, #3730A3 100%)",
  },
  {
    id: "emerald",
    name: "Xanh rêu",
    swatch: "#15803D",
    surface: "#F0FDF4",
    border: "#DCFCE7",
    dividerLine: "#86EFAC",
    dashedBorder: "#86EFAC",
    chipBg: "#F0FDF4",
    chipBorder: "#BBF7D0",
    chipText: "#166534",
    accentText: "#166534",
    subText: "rgba(255, 255, 255, 0.92)",
    pillBg: "rgba(15, 23, 42, 0.22)",
    headerGrad: "linear-gradient(135deg, #14532D 0%, #166534 55%, #15803D 100%)",
    totalGrad: "linear-gradient(90deg, #14532D 0%, #166534 100%)",
  },
  {
    id: "crimson",
    name: "Đỏ đô",
    swatch: "#BE123C",
    surface: "#FFF1F2",
    border: "#FFE4E6",
    dividerLine: "#FDA4AF",
    dashedBorder: "#FDA4AF",
    chipBg: "#FFF1F2",
    chipBorder: "#FECDD3",
    chipText: "#9F1239",
    accentText: "#9F1239",
    subText: "rgba(255, 255, 255, 0.92)",
    pillBg: "rgba(15, 23, 42, 0.22)",
    headerGrad: "linear-gradient(135deg, #881337 0%, #9F1239 55%, #BE123C 100%)",
    totalGrad: "linear-gradient(90deg, #881337 0%, #9F1239 100%)",
  },
] as const;

type SlipTheme = (typeof SLIP_THEMES)[number];

interface ExtendedQuestion {
  id: string;
  title: string;
  maxScore: number;
  assigned?: boolean;
  isAssigned?: boolean;
  enabled?: boolean;
  correctCount?: number;
  assignedCount?: number;
  totalQuestions?: number;
}

interface ExtendedQuestionGrade {
  questionId: string;
  score: number;
  maxScore?: number;
  assigned?: boolean;
  isAssigned?: boolean;
  graded?: boolean;
  correctCount?: number;
  assignedCount?: number;
  totalQuestions?: number;
}

type ExtendedExam = Exam & {
  date?: string;
  assignedQuestionIds?: string[];
};

type ExtendedSubmission = ExamSubmission & {
  assignedQuestionIds?: string[];
};

const LEGACY_DEFAULT_COMMENTS = new Set([
  DEFAULT_COMMENT.trim(),
  "Bài làm chắc chắn, trình bày sạch đẹp.",
  "Bài làm chắc chắn, trình bày sạch sẽ, cần giữ vững phong độ.",
]);

function sanitizeComment(raw?: string): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed || LEGACY_DEFAULT_COMMENTS.has(trimmed)) return "";
  return trimmed;
}

export interface ScoreReportModalProps {
  classNameLabel: string;
  shortClassName?: string;
  teacherName?: string;
  exam: Exam & { date?: string; examFileUrl?: string };
  missed?: string[];
  studentName: string;
  submission: ExamSubmission;
  rank: number | null;
  totalRanked: number;
  positionLabel?: string;
  onPrev?: () => void;
  onNext?: () => void;
  onSaveComment?: (comment: string) => void;
  onCopied?: (studentId: string) => void;
  onClose: () => void;
}

export function ScoreReportModal({
  classNameLabel,
  shortClassName,
  teacherName,
  exam,
  missed = [],
  studentName,
  submission,
  rank,
  totalRanked,
  positionLabel,
  onPrev,
  onNext,
  onSaveComment,
  onCopied,
  onClose,
}: ScoreReportModalProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const { frameRef, scale } = usePreviewScale(440);
  const studentKey = `${submission.examId}:${submission.studentId}`;

  const [themeId, setThemeId] = useState<string>("blue");
  const [showRank, setShowRank] = useState<boolean>(true);
  const [showBreakdown, setShowBreakdown] = useState<boolean>(true);
  const [commentDraft, setCommentDraft] = useState<{ key: string; value: string }>(() => ({
    key: studentKey,
    value: sanitizeComment(submission.teacherComment),
  }));
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState("");

  const comment =
    commentDraft.key === studentKey
      ? commentDraft.value
      : sanitizeComment(submission.teacherComment);

  const activeKeyRef = useRef<string>(studentKey);
  const commentRef = useRef<string>(comment);
  const lastSavedRef = useRef<string>(sanitizeComment(submission.teacherComment));
  const onSaveCommentRef = useRef(onSaveComment);
  const onCloseRef = useRef(onClose);
  const saveTimerRef = useRef<number | null>(null);
  const aiAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    onSaveCommentRef.current = onSaveComment;
  }, [onSaveComment]);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const clearPendingSave = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
  }, []);

  const flushComment = useCallback(() => {
    clearPendingSave();
    const trimmed = commentRef.current.trim();
    if (trimmed !== lastSavedRef.current) {
      onSaveCommentRef.current?.(trimmed);
      lastSavedRef.current = trimmed;
    }
  }, [clearPendingSave]);

  // Chỉ reset khi chuyển sang học sinh hoặc đề khác — tránh nuốt ký tự khi parent re-render
  useEffect(() => {
    clearPendingSave();
    if (aiAbortRef.current) {
      aiAbortRef.current.abort();
      aiAbortRef.current = null;
    }
    activeKeyRef.current = studentKey;
    setAiBusy(false);
    setAiError("");
    const next = sanitizeComment(submission.teacherComment);
    commentRef.current = next;
    lastSavedRef.current = next;
    setCommentDraft({ key: studentKey, value: next });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentKey]);

  useEffect(() => {
    return () => {
      clearPendingSave();
      if (aiAbortRef.current) {
        aiAbortRef.current.abort();
        aiAbortRef.current = null;
      }
    };
  }, [clearPendingSave]);

  // Không phụ thuộc onSaveComment để tránh parent re-render làm reset timer debounce
  useEffect(() => {
    if (commentDraft.key !== studentKey) return;
    const trimmed = commentDraft.value.trim();
    if (trimmed === lastSavedRef.current) {
      clearPendingSave();
      return;
    }
    clearPendingSave();
    const keyAtSchedule = studentKey;
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      if (activeKeyRef.current !== keyAtSchedule) return;
      const latest = commentRef.current.trim();
      if (latest !== lastSavedRef.current) {
        onSaveCommentRef.current?.(latest);
        lastSavedRef.current = latest;
      }
    }, 350);
    return clearPendingSave;
  }, [commentDraft, studentKey, clearPendingSave]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        flushComment();
        onCloseRef.current();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [flushComment]);

  const theme = useMemo(
    () => SLIP_THEMES.find((item) => item.id === themeId) ?? SLIP_THEMES[0],
    [themeId],
  );

  // Chỉ lấy các câu/mục thuộc danh sách được giao bài và gộp gọn các câu cùng phần thành 1 dòng
  const detailItems = useMemo(() => {
    const extExam = exam as ExtendedExam;
    const extSub = submission as ExtendedSubmission;
    const allQuestions = (extExam.questions ?? []) as ExtendedQuestion[];
    const grades = (extSub.questionGrades ?? []) as ExtendedQuestionGrade[];

    const explicitAssignedIds =
      extSub.assignedQuestionIds && extSub.assignedQuestionIds.length > 0
        ? new Set(extSub.assignedQuestionIds)
        : extExam.assignedQuestionIds && extExam.assignedQuestionIds.length > 0
          ? new Set(extExam.assignedQuestionIds)
          : null;

    const validGrades = grades.filter(
      (g) => g.assigned !== false && g.isAssigned !== false && g.graded !== false,
    );
    const gradedMap = new Map(validGrades.map((g) => [g.questionId, g]));

    const assignedQuestions = allQuestions.filter((q) => {
      if (q.assigned === false || q.isAssigned === false || q.enabled === false) {
        return false;
      }
      if (explicitAssignedIds) {
        return explicitAssignedIds.has(q.id);
      }
      if (gradedMap.size > 0) {
        return gradedMap.has(q.id);
      }
      return Number(q.maxScore) > 0;
    });

    const grouped = new Map<
      string,
      { id: string; label: string; numerator: number; denominator: number; earnedScore: number }
    >();

    assignedQuestions.forEach((q, idx) => {
      const matched = gradedMap.get(q.id);
      const label = normalizeSectionLabel(q.title, idx);
      const earnedScore = Number(matched?.score) || 0;

      const numerator =
        typeof matched?.correctCount === "number"
          ? matched.correctCount
          : typeof q.correctCount === "number"
            ? q.correctCount
            : earnedScore;

      const denominator =
        typeof matched?.assignedCount === "number"
          ? matched.assignedCount
          : typeof matched?.totalQuestions === "number"
            ? matched.totalQuestions
            : typeof q.assignedCount === "number"
              ? q.assignedCount
              : typeof q.totalQuestions === "number"
                ? q.totalQuestions
                : Number(matched?.maxScore ?? q.maxScore) || 0;

      if (denominator <= 0) return;

      const existing = grouped.get(label);
      if (existing) {
        existing.numerator = Math.round((existing.numerator + numerator) * 100) / 100;
        existing.denominator = Math.round((existing.denominator + denominator) * 100) / 100;
        existing.earnedScore = Math.round((existing.earnedScore + earnedScore) * 100) / 100;
      } else {
        grouped.set(label, {
          id: q.id,
          label,
          numerator,
          denominator,
          earnedScore,
        });
      }
    });

    return Array.from(grouped.values());
  }, [exam, submission]);

  const earnedTotalScore = useMemo(() => {
    if (detailItems.length > 0) {
      const sum = detailItems.reduce((acc, item) => acc + (Number(item.earnedScore) || 0), 0);
      return Math.max(0, Math.round(sum * 100) / 100);
    }
    return Math.max(0, Math.round((Number(submission.totalScore) || 0) * 100) / 100);
  }, [detailItems, submission.totalScore]);

  async function writeComment(rewrite: boolean) {
    if (aiBusy) return;
    if (aiAbortRef.current) {
      aiAbortRef.current.abort();
    }
    const controller = new AbortController();
    aiAbortRef.current = controller;
    const requestKey = studentKey;

    setAiBusy(true);
    setAiError("");
    try {
      const response = await fetch("/api/ai/generate-comment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          studentName,
          className: classNameLabel,
          examTitle: exam.title,
          totalScore: earnedTotalScore,
          rank,
          totalRanked,
          rewrite,
          examFileUrl: exam.examFileUrl,
          missed,
          essayComment: commentRef.current.trim(),
          parts: submission.questionGrades.map((grade) => ({
            title: exam.questions.find((item) => item.id === grade.questionId)?.title ?? "Phần",
            score: grade.score,
            maxScore: grade.maxScore,
            note: grade.stepFeedback,
          })),
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        comment?: string;
        error?: string;
      };
      if (controller.signal.aborted || activeKeyRef.current !== requestKey) return;
      if (!response.ok || !data.comment?.trim()) {
        setAiError(data.error || "Chưa viết được nhận xét.");
        return;
      }
      const nextComment = data.comment.trim();
      commentRef.current = nextComment;
      setCommentDraft({ key: requestKey, value: nextComment });
    } catch (err) {
      if (
        controller.signal.aborted ||
        (err instanceof DOMException && err.name === "AbortError") ||
        activeKeyRef.current !== requestKey
      ) {
        return;
      }
      setAiError("Chưa viết được nhận xét.");
    } finally {
      if (aiAbortRef.current === controller) {
        aiAbortRef.current = null;
        if (activeKeyRef.current === requestKey) {
          setAiBusy(false);
        }
      }
    }
  }

  const displayTeacher = useMemo(
    () => resolveTeacherShortLabel(teacherName),
    [teacherName],
  );

  const cleanRoomName = useMemo(
    () => resolveActiveRoomCode(shortClassName, classNameLabel),
    [shortClassName, classNameLabel],
  );

  const headerTopLabel = useMemo(() => {
    const roomPart = cleanRoomName ? `Lớp ${cleanRoomName}` : "";
    if (roomPart && displayTeacher) {
      if (cleanRoomName.toLowerCase().includes(displayTeacher.toLowerCase())) {
        return roomPart;
      }
      return `${roomPart} - ${displayTeacher}`;
    }
    return roomPart || displayTeacher || "Phiếu báo điểm";
  }, [cleanRoomName, displayTeacher]);

  const footerOwnerLabel =
    displayTeacher || (cleanRoomName ? `lớp ${cleanRoomName}` : "giáo viên");
  const issueDate = exam.date ? formatViDate(exam.date) : formatTodayVi();
  const trimmedComment = comment.trim();

  return (
    <div
      onClick={() => {
        flushComment();
        onClose();
      }}
      className="fixed inset-0 z-40 flex justify-end bg-[#0F172A]/40"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Phiếu báo điểm ${studentName}`}
        onClick={(event) => event.stopPropagation()}
        className="flex h-full w-full flex-col overflow-y-auto bg-[#F1F5F9] md:w-auto md:flex-row md:overflow-hidden"
      >
        {/* Cột xem trước bên trái */}
        <div className="flex shrink-0 items-center justify-center p-4 md:h-full">
          <PortraitStage
            cardRef={cardRef}
            frameRef={frameRef}
            scale={scale}
            baseWidth={440}
            baseHeight={680}
          >
            <div
              className="flex w-full flex-1 flex-col justify-between"
              style={{ backgroundColor: theme.surface }}
            >
              <div>
                {/* Header bo sóng đồng bộ TuitionPanel */}
                <div className="relative overflow-hidden pt-4" style={{ background: theme.headerGrad }}>
                  <span className="pointer-events-none absolute -top-6 -left-6 h-24 w-24 rounded-full bg-white/10" />
                  <span className="pointer-events-none absolute top-4 -right-5 h-20 w-20 rounded-full bg-white/10" />
                  <DotGrid className="top-3 right-4" />
                  <DotGrid className="bottom-4 left-4" />

                  <div className="relative z-10 px-6 text-center">
                    <p
                      className="truncate text-[11px] font-bold tracking-[0.08em] uppercase"
                      style={{ color: theme.subText }}
                    >
                      {headerTopLabel}
                    </p>
                    <h3
                      className="font-heading mt-0.5 text-[20px] font-extrabold leading-tight tracking-tight text-white uppercase"
                      style={{ textShadow: "0 1px 2px rgba(15, 23, 42, 0.25)" }}
                    >
                      PHIẾU BÁO KẾT QUẢ
                    </h3>
                    <span
                      className="mt-1.5 inline-flex max-w-full items-center rounded-full border border-white/25 px-3.5 py-0.5 text-[11.5px] font-semibold text-white whitespace-normal break-words"
                      style={{ backgroundColor: theme.pillBg }}
                    >
                      {exam.title}
                    </span>
                  </div>

                  <svg
                    viewBox="0 0 440 16"
                    preserveAspectRatio="none"
                    className="relative z-10 mt-2 block h-[12px] w-full"
                  >
                    <path d="M0,5 C120,16 320,-4 440,9 L440,16 L0,16 Z" fill={theme.surface} />
                  </svg>
                </div>

                {/* Khối thông tin học sinh */}
                <div
                  className="mx-4 mt-2 flex items-center justify-between gap-3 rounded-2xl border bg-white px-4 py-2.5"
                  style={{ borderColor: theme.border }}
                >
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold tracking-wider text-[#334155] uppercase">
                      Học sinh
                    </p>
                    <p className="font-heading mt-0.5 line-clamp-2 break-words text-[20px] font-extrabold leading-snug text-[#0F172A]">
                      {studentName}
                    </p>
                  </div>

                  {showRank && rank && totalRanked > 0 ? (
                    <span
                      style={{
                        backgroundColor: theme.chipBg,
                        borderColor: theme.chipBorder,
                        color: theme.chipText,
                      }}
                      className="shrink-0 rounded-full border px-3 py-1 text-xs font-bold tabular-nums"
                    >
                      Hạng {rank}/{totalRanked}
                    </span>
                  ) : null}
                </div>

                {/* Chi tiết điểm từng phần */}
                {showBreakdown && detailItems.length > 0 ? (
                  <>
                    <SectionDivider title="Chi tiết điểm từng phần" theme={theme} />

                    <div
                      className="mx-4 mt-1.5 rounded-2xl border bg-white px-4 py-2.5"
                      style={{ borderColor: theme.border }}
                    >
                      <dl className="text-[13px]">
                        {detailItems.map((item, idx) => (
                          <Line
                            key={item.id}
                            label={item.label}
                            value={`${formatScore(item.numerator)}/${formatScore(item.denominator)}`}
                            isLast={idx === detailItems.length - 1}
                          />
                        ))}
                      </dl>
                    </div>
                  </>
                ) : null}

                {/* Khối Điểm tổng kết — chỉ hiển thị điểm làm được, số nguyên không kèm ,00 */}
                <div
                  className="mx-4 mt-2.5 rounded-2xl px-4 py-2.5 text-center text-white"
                  style={{ background: theme.totalGrad }}
                >
                  <p
                    className="text-[11px] font-bold tracking-[0.08em] uppercase"
                    style={{ color: theme.subText }}
                  >
                    Điểm tổng kết
                  </p>
                  <p
                    className="font-heading mt-0.5 text-[28px] font-extrabold leading-none tracking-tight tabular-nums"
                    style={{ textShadow: "0 1px 2px rgba(15, 23, 42, 0.25)" }}
                  >
                    {formatScore(earnedTotalScore)}
                  </p>
                </div>

                {/* Khối nhận xét & lời cảm ơn */}
                {trimmedComment ? (
                  <div
                    className="mx-4 mt-2.5 rounded-2xl border-[1.5px] border-dashed bg-white p-3"
                    style={{ borderColor: theme.dashedBorder }}
                  >
                    <p
                      className="text-[10.5px] font-extrabold tracking-wider uppercase"
                      style={{ color: theme.accentText }}
                    >
                      Nhận xét của giáo viên
                    </p>
                    <p className="mt-1 text-[12.5px] font-medium leading-relaxed text-[#0F172A] whitespace-pre-line break-words">
                      {trimmedComment}
                    </p>
                    <p className="mt-2.5 border-t border-[#E2E8F0] pt-1.5 text-center text-[11px] font-semibold text-[#1E293B]">
                      Cảm ơn quý phụ huynh đã tin tưởng và đồng hành cùng lớp
                    </p>
                  </div>
                ) : (
                  <p className="mt-3 px-4 text-center text-[11px] font-semibold text-[#1E293B]">
                    Cảm ơn quý phụ huynh đã tin tưởng và đồng hành cùng lớp
                  </p>
                )}
              </div>

              {/* Chân phiếu watermark đơn sắc 2 dòng + ngày lập phiếu */}
              <footer
                className="mt-2.5 flex shrink-0 items-center justify-between gap-2 border-t px-4 py-2.5"
                style={{ borderColor: theme.border }}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <NextClassLogo variant="mono" size="sm" showText={false} />
                  <div className="min-w-0 leading-snug">
                    <p className="truncate text-[11px] font-bold text-[#0F172A]">
                      Hệ thống quản lý lớp học của {footerOwnerLabel}
                    </p>
                    <p className="text-[10.5px] font-semibold text-[#334155]">
                      Vận hành bởi NextClass
                    </p>
                  </div>
                </div>
                <div className="shrink-0 text-right leading-snug">
                  <p className="text-[10.5px] font-semibold text-[#334155]">Ngày lập phiếu</p>
                  <p className="text-[11px] font-bold text-[#0F172A] tabular-nums">{issueDate}</p>
                </div>
              </footer>
            </div>
          </PortraitStage>
        </div>

        {/* Cột điều khiển bên phải */}
        <aside className="w-full shrink-0 border-t border-[#E2E8F0] bg-white p-4 md:h-full md:w-72 md:overflow-y-auto md:border-t-0 md:border-l">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-heading truncate text-base font-bold text-[#0F172A]">
                {studentName}
              </p>
              <p className="truncate text-xs text-[#64748B]">
                {exam.title}
                {positionLabel ? ` · ${positionLabel}` : ""}
              </p>
            </div>
            <button
              type="button"
              aria-label="Đóng"
              onClick={() => {
                flushComment();
                onClose();
              }}
              className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Điều hướng học sinh trước / tiếp theo */}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!onPrev}
              onClick={() => {
                flushComment();
                onPrev?.();
              }}
              className="inline-flex h-9 cursor-pointer items-center justify-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-2.5 text-xs font-semibold text-[#0F172A] transition hover:border-[#2563EB] hover:text-[#2563EB] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>HS trước</span>
            </button>
            <button
              type="button"
              disabled={!onNext}
              onClick={() => {
                flushComment();
                onNext?.();
              }}
              className="inline-flex h-9 cursor-pointer items-center justify-center gap-1 rounded-xl border border-[#2563EB] bg-[#EFF6FF] px-2.5 text-xs font-semibold text-[#1D4ED8] transition hover:bg-[#DBEAFE] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <span>HS tiếp theo</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Bảng màu tùy chọn phiếu */}
          <div className="mt-4">
            <p className="text-xs font-medium text-[#475569]">Màu sắc phiếu</p>
            <div className="mt-1.5 flex items-center gap-2">
              {SLIP_THEMES.map((item) => {
                const selected = item.id === theme.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={item.name}
                    aria-label={item.name}
                    onClick={() => setThemeId(item.id)}
                    className={`grid h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 transition ${
                      selected ? "scale-105 border-[#0F172A]" : "border-white hover:scale-105"
                    }`}
                    style={{ backgroundColor: item.swatch }}
                  >
                    {selected ? <Check className="h-3.5 w-3.5 text-white" /> : null}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#475569]">Nhận xét của giáo viên</span>
              <div className="flex gap-1">
                <button
                  type="button"
                  disabled={aiBusy}
                  onClick={() => void writeComment(false)}
                  className="h-8 cursor-pointer rounded-lg bg-[#2563EB] px-2.5 text-xs font-semibold text-white disabled:opacity-60"
                >
                  {aiBusy ? "Đang viết..." : "AI viết nhận xét"}
                </button>
                <button
                  type="button"
                  disabled={aiBusy || !comment.trim()}
                  onClick={() => void writeComment(true)}
                  className="h-8 cursor-pointer rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs font-semibold text-[#334155] disabled:opacity-60"
                >
                  Viết lại
                </button>
              </div>
            </div>
            <textarea
              rows={3}
              aria-label="Nhận xét của giáo viên"
              value={comment}
              onChange={(event) => {
                const nextVal = event.target.value;
                commentRef.current = nextVal;
                setCommentDraft({ key: studentKey, value: nextVal });
              }}
              onBlur={flushComment}
              className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#2563EB]"
            />
            {aiError ? <p className="mt-1 text-xs font-semibold text-[#B91C1C]">{aiError}</p> : null}
          </div>

          {/* Tùy chọn hiển thị */}
          <label className="mt-3 flex cursor-pointer items-center justify-between rounded-xl border border-[#E2E8F0] px-3 py-2.5 text-xs font-semibold text-[#334155]">
            <span>Hiện thứ hạng lớp</span>
            <input
              type="checkbox"
              checked={showRank}
              onChange={(event) => setShowRank(event.target.checked)}
              className="h-4 w-4 cursor-pointer accent-[#2563EB]"
            />
          </label>

          <label className="mt-2 flex cursor-pointer items-center justify-between rounded-xl border border-[#E2E8F0] px-3 py-2.5 text-xs font-semibold text-[#334155]">
            <span>Hiện chi tiết điểm từng phần</span>
            <input
              type="checkbox"
              checked={showBreakdown}
              onChange={(event) => setShowBreakdown(event.target.checked)}
              className="h-4 w-4 cursor-pointer accent-[#2563EB]"
            />
          </label>

          {/* Nút Copy ảnh & Tải ảnh */}
          <div className="mt-4 [&_button]:cursor-pointer">
            <CardExportActions
              cardRef={cardRef}
              fileName={`Phieu-diem-${fileSlug(studentName)}.png`}
              onCopied={() => {
                flushComment();
                onCopied?.(submission.studentId);
              }}
            />
          </div>
        </aside>
      </div>
    </div>
  );
}

function SectionDivider({ title, theme }: { title: string; theme: SlipTheme }) {
  return (
    <div className="mx-4 mt-2 flex items-center justify-center gap-2">
      <span className="h-px w-6" style={{ backgroundColor: theme.dividerLine }} />
      <span
        className="text-[10.5px] font-extrabold tracking-[0.14em] uppercase"
        style={{ color: theme.accentText }}
      >
        {title}
      </span>
      <span className="h-px w-6" style={{ backgroundColor: theme.dividerLine }} />
    </div>
  );
}

function DotGrid({ className }: { className: string }) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute grid grid-cols-3 gap-[3px] opacity-35 ${className}`}
    >
      {Array.from({ length: 9 }).map((_, idx) => (
        <span key={idx} className="h-[3px] w-[3px] rounded-full bg-white" />
      ))}
    </div>
  );
}

function Line({
  label,
  value,
  isLast = false,
}: {
  label: string;
  value: string;
  isLast?: boolean;
}) {
  return (
    <div
      className={`flex items-center justify-between gap-3 py-1 ${
        isLast ? "" : "border-b border-[#F1F5F9]"
      }`}
    >
      <dt className="min-w-0 truncate font-semibold text-[#1E293B]">{label}</dt>
      <dd className="shrink-0 text-right font-heading font-extrabold text-[#0F172A] tabular-nums">
        {value}
      </dd>
    </div>
  );
}

function resolveActiveRoomCode(
  shortClassName?: string,
  classNameLabel?: string,
): string {
  const direct = (shortClassName ?? "").replace(/^lớp\s+/i, "").trim();
  if (direct) return direct;
  return (classNameLabel ?? "").replace(/^lớp\s+/i, "").trim();
}

function resolveTeacherShortLabel(teacherName?: string): string {
  return (teacherName ?? "").trim();
}

function normalizeSectionLabel(rawTitle: string, index: number): string {
  const clean = rawTitle.replace(/^câu\s*\d+\s*·\s*/i, "").trim();
  if (/^phần\s+/i.test(clean)) return clean;

  const lower = clean.toLowerCase();
  if (lower.includes("trắc nghiệm")) return "Phần I · Trắc nghiệm";
  if (lower.includes("đúng") && lower.includes("sai")) return "Phần II · Đúng / Sai";
  if (lower.includes("trả lời ngắn")) return "Phần III · Trả lời ngắn";
  if (lower.includes("tự luận")) return "Phần IV · Tự luận";

  const numerals = ["I", "II", "III", "IV", "V"];
  return `Phần ${numerals[index] ?? index + 1} · ${clean}`;
}

function formatScore(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  if (!Number.isFinite(rounded) || Object.is(rounded, -0) || rounded === 0) return "0";
  if (Number.isInteger(rounded)) return String(rounded);
  return rounded.toFixed(2).replace(/\.?0+$/, "").replace(".", ",");
}

function formatViDate(iso: string): string {
  const [year, month, day] = iso.split("-");
  if (!year || !month || !day) return iso;
  return `${day}/${month}/${year}`;
}

function formatTodayVi(): string {
  const date = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}
