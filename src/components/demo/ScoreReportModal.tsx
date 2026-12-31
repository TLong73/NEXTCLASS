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
  stepFeedback?: string;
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
  const editVersionRef = useRef<number>(0);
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

  useEffect(() => {
    activeKeyRef.current = studentKey;
    editVersionRef.current += 1;
    setAiBusy(false);
    setAiError("");
    const next = sanitizeComment(submission.teacherComment);
    commentRef.current = next;
    lastSavedRef.current = next;
    setCommentDraft({ key: studentKey, value: next });

    return () => {
      flushComment();
      if (aiAbortRef.current) {
        aiAbortRef.current.abort();
        aiAbortRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentKey, flushComment]);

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

  const { detailItems, aiParts } = useMemo(() => {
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

    const assignedGradeMap = new Map<string, ExtendedQuestionGrade>();
    for (const g of grades) {
      if (g.assigned === false || g.isAssigned === false) continue;
      assignedGradeMap.set(g.questionId, g);
    }

    const assignedQuestions = allQuestions.filter((q) => {
      if (q.assigned === false || q.isAssigned === false || q.enabled === false) {
        return false;
      }
      if (explicitAssignedIds) {
        return explicitAssignedIds.has(q.id);
      }
      if (assignedGradeMap.size > 0) {
        return assignedGradeMap.has(q.id);
      }
      return Number(q.maxScore) > 0;
    });

    interface RawEntry {
      id: string;
      label: string;
      pending: boolean;
      hasCount: boolean;
      correctCount: number;
      totalCount: number;
      earnedScore: number;
      maxScore: number;
    }

    const rawEntries: RawEntry[] = [];
    const nextAiParts: {
      title: string;
      score: number;
      maxScore?: number;
      note?: string;
    }[] = [];

    assignedQuestions.forEach((q, idx) => {
      const matched = assignedGradeMap.get(q.id);
      const isPending = matched
        ? matched.graded === false
        : explicitAssignedIds !== null && assignedGradeMap.size > 0;

      const label = normalizeSectionLabel(q.title, idx);
      const earnedScore =
        !isPending && typeof matched?.score === "number" && Number.isFinite(matched.score)
          ? matched.score
          : 0;
      const maxScore = Number(matched?.maxScore ?? q.maxScore) || 0;

      const countDen =
        typeof matched?.assignedCount === "number" && Number.isFinite(matched.assignedCount)
          ? matched.assignedCount
          : typeof matched?.totalQuestions === "number" && Number.isFinite(matched.totalQuestions)
            ? matched.totalQuestions
            : typeof q.assignedCount === "number" && Number.isFinite(q.assignedCount)
              ? q.assignedCount
              : typeof q.totalQuestions === "number" && Number.isFinite(q.totalQuestions)
                ? q.totalQuestions
                : 0;

      const hasCount =
        !isPending &&
        typeof matched?.correctCount === "number" &&
        Number.isFinite(matched.correctCount) &&
        countDen > 0;

      if (!isPending && (maxScore > 0 || hasCount)) {
        nextAiParts.push({
          title: q.title || label,
          score: earnedScore,
          maxScore: matched?.maxScore ?? q.maxScore,
          note: matched?.stepFeedback,
        });
      }

      if (!isPending && !hasCount && maxScore <= 0) return;

      rawEntries.push({
        id: q.id,
        label,
        pending: isPending,
        hasCount,
        correctCount: hasCount ? matched!.correctCount! : 0,
        totalCount: hasCount ? countDen : 0,
        earnedScore,
        maxScore: maxScore > 0 ? maxScore : 0,
      });
    });

    const groupedMap = new Map<string, RawEntry[]>();
    for (const entry of rawEntries) {
      const bucket = groupedMap.get(entry.label);
      if (bucket) {
        bucket.push(entry);
      } else {
        groupedMap.set(entry.label, [entry]);
      }
    }

    const round2 = (n: number) => Math.round(n * 100) / 100;
    const items: { id: string; label: string; value: string; isPendingOnly: boolean }[] = [];

    for (const [label, entries] of groupedMap.entries()) {
      const gradedEntries = entries.filter((e) => !e.pending);
      const hasPending = entries.some((e) => e.pending);

      if (gradedEntries.length === 0) {
        items.push({
          id: entries[0].id,
          label,
          value: "Chờ chấm",
          isPendingOnly: true,
        });
        continue;
      }

      const allGradedHaveCount = gradedEntries.every((e) => e.hasCount);
      const allGradedHaveScoreMax = gradedEntries.every((e) => e.maxScore > 0);
      const pendingSuffix = hasPending ? " · chờ chấm" : "";

      if (allGradedHaveCount) {
        const num = round2(gradedEntries.reduce((s, e) => s + e.correctCount, 0));
        const den = round2(gradedEntries.reduce((s, e) => s + e.totalCount, 0));
        items.push({
          id: entries[0].id,
          label,
          value: `${formatScore(num)}/${formatScore(den)} câu${pendingSuffix}`,
          isPendingOnly: false,
        });
      } else if (allGradedHaveScoreMax) {
        const num = round2(gradedEntries.reduce((s, e) => s + e.earnedScore, 0));
        const den = round2(gradedEntries.reduce((s, e) => s + e.maxScore, 0));
        items.push({
          id: entries[0].id,
          label,
          value: `${formatScore(num)}/${formatScore(den)} đ${pendingSuffix}`,
          isPendingOnly: false,
        });
      } else {
        const countEntries = gradedEntries.filter((e) => e.hasCount);
        const scoreEntries = gradedEntries.filter((e) => !e.hasCount && e.maxScore > 0);
        if (countEntries.length > 0) {
          const num = round2(countEntries.reduce((s, e) => s + e.correctCount, 0));
          const den = round2(countEntries.reduce((s, e) => s + e.totalCount, 0));
          items.push({
            id: `${entries[0].id}-count`,
            label,
            value: `${formatScore(num)}/${formatScore(den)} câu`,
            isPendingOnly: false,
          });
        }
        if (scoreEntries.length > 0) {
          const num = round2(scoreEntries.reduce((s, e) => s + e.earnedScore, 0));
          const den = round2(scoreEntries.reduce((s, e) => s + e.maxScore, 0));
          items.push({
            id: `${entries[0].id}-score`,
            label: countEntries.length > 0 ? `${label} (điểm)` : label,
            value: `${formatScore(num)}/${formatScore(den)} đ`,
            isPendingOnly: false,
          });
        }
        if (hasPending) {
          items.push({
            id: `${entries[0].id}-pending`,
            label:
              countEntries.length > 0 || scoreEntries.length > 0
                ? `${label} (chưa chấm)`
                : label,
            value: "Chờ chấm",
            isPendingOnly: true,
          });
        }
      }
    }

    return { detailItems: items, aiParts: nextAiParts };
  }, [exam, submission]);

  const earnedTotalScore = useMemo(() => {
    if (typeof submission.totalScore === "number" && Number.isFinite(submission.totalScore)) {
      return Math.max(0, Math.round(submission.totalScore * 100) / 100);
    }
    const gradedSum = aiParts.reduce((acc, part) => acc + (Number(part.score) || 0), 0);
    return Math.max(0, Math.round(gradedSum * 100) / 100);
  }, [submission.totalScore, aiParts]);

  async function writeComment(rewrite: boolean) {
    if (aiBusy) return;
    if (aiAbortRef.current) {
      aiAbortRef.current.abort();
    }
    const controller = new AbortController();
    aiAbortRef.current = controller;
    const requestKey = studentKey;
    const versionAtStart = editVersionRef.current;

    setAiBusy(true);
    setAiError("");
    try {
      const response = await fetch("/api/ai/generate-comment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          examTitle: exam.title,
          totalScore: earnedTotalScore,
          rank,
          totalRanked,
          rewrite,
          examFileUrl: exam.examFileUrl,
          missed,
          essayComment: commentRef.current.trim(),
          parts: aiParts,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        comment?: string;
        error?: string;
      };
      if (
        controller.signal.aborted ||
        activeKeyRef.current !== requestKey ||
        editVersionRef.current !== versionAtStart
      ) {
        return;
      }
      if (!response.ok || !data.comment?.trim()) {
        setAiError(data.error || "Chưa viết được nhận xét.");
        return;
      }
      clearPendingSave();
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
      if (containsWholePhrase(cleanRoomName, displayTeacher)) {
        return roomPart;
      }
      return `${roomPart} - ${displayTeacher}`;
    }
    return roomPart || displayTeacher || "Phiếu báo điểm";
  }, [cleanRoomName, displayTeacher]);

  const footerOwnerLabel =
    displayTeacher || (cleanRoomName ? `lớp ${cleanRoomName}` : "giáo viên");
  const issueDate = formatTodayVi();
  const trimmedComment = comment.trim();

  const estimatedBaseHeight = useMemo(() => {
    const breakdownCount = showBreakdown ? detailItems.length : 0;
    const breakdownHeight = breakdownCount > 0 ? 50 + breakdownCount * 29 : 0;
    const titleWrapExtra = exam.title.length > 36 ? 22 : 0;
    const nameWrapExtra = studentName.length > 22 ? 26 : 0;
    const commentLines = trimmedComment
      ? Math.max(
          2,
          trimmedComment
            .split(/\r?\n/)
            .reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / 44)), 0),
        )
      : 0;
    const commentHeight = trimmedComment ? 96 + commentLines * 20 : 34;
    return Math.max(400, Math.round(320 + titleWrapExtra + nameWrapExtra + breakdownHeight + commentHeight));
  }, [showBreakdown, detailItems.length, exam.title.length, studentName.length, trimmedComment]);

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
        className="grid h-full w-full grid-cols-1 grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden bg-[#F1F5F9] md:w-auto md:grid-cols-[minmax(0,auto)_18rem] md:grid-rows-[auto_minmax(0,1fr)_auto]"
      >
        {/* Thanh tiêu đề & nút đóng luôn nằm ở đầu (mobile & desktop) */}
        <div className="flex shrink-0 items-start justify-between gap-2 border-b border-[#E2E8F0] bg-white px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 md:col-start-2 md:row-start-1 md:border-l md:pt-4">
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
            className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mobile: cuộn chung xem trước + tùy chỉnh; Desktop: tách thành 2 cột riêng */}
        <div className="min-h-0 overflow-y-auto md:contents">
          {/* Cột xem trước bên trái */}
          <div className="flex shrink-0 flex-col items-center p-3 sm:p-4 md:col-start-1 md:row-span-3 md:row-start-1 md:h-full md:max-w-[calc(100vw-18rem)] md:overflow-auto md:p-4">
            <div className="my-auto flex w-full justify-center">
              <PortraitStage
                cardRef={cardRef}
                frameRef={frameRef}
                scale={scale}
                baseWidth={440}
                baseHeight={estimatedBaseHeight}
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
                                value={item.value}
                                muted={item.isPendingOnly}
                                isLast={idx === detailItems.length - 1}
                              />
                            ))}
                          </dl>
                        </div>
                      </>
                    ) : null}

                    {/* Khối Điểm tổng kết */}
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
          </div>

          {/* Điều khiển */}
          <aside className="w-full shrink-0 border-t border-[#E2E8F0] bg-white p-4 md:col-start-2 md:row-start-2 md:min-h-0 md:overflow-y-auto md:border-t-0 md:border-l">
            {/* Điều hướng học sinh trước / tiếp theo */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!onPrev}
                onClick={() => {
                  flushComment();
                  onPrev?.();
                }}
                className="inline-flex h-10 cursor-pointer items-center justify-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-2.5 text-xs font-semibold text-[#0F172A] transition hover:border-[#2563EB] hover:text-[#2563EB] disabled:cursor-not-allowed disabled:opacity-40"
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
                className="inline-flex h-10 cursor-pointer items-center justify-center gap-1 rounded-xl border border-[#2563EB] bg-[#EFF6FF] px-2.5 text-xs font-semibold text-[#1D4ED8] transition hover:bg-[#DBEAFE] disabled:cursor-not-allowed disabled:opacity-40"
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
                      className={`grid h-10 w-10 cursor-pointer items-center justify-center rounded-full border-2 transition ${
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
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    disabled={aiBusy}
                    onClick={() => void writeComment(false)}
                    className="h-10 cursor-pointer rounded-lg bg-[#2563EB] px-3 text-xs font-semibold text-white disabled:opacity-60 md:h-8 md:px-2.5"
                  >
                    {aiBusy ? "Đang viết..." : "AI viết nhận xét"}
                  </button>
                  <button
                    type="button"
                    disabled={aiBusy || !comment.trim()}
                    onClick={() => void writeComment(true)}
                    className="h-10 cursor-pointer rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#334155] disabled:opacity-60 md:h-8 md:px-2.5"
                  >
                    Viết lại
                  </button>
                </div>
              </div>
              <textarea
                rows={3}
                aria-label="Nhận xét của giáo viên"
                disabled={aiBusy}
                value={comment}
                onChange={(event) => {
                  editVersionRef.current += 1;
                  const nextVal = event.target.value;
                  commentRef.current = nextVal;
                  setCommentDraft({ key: studentKey, value: nextVal });
                }}
                onBlur={flushComment}
                className="mt-1.5 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-base text-[#0F172A] outline-none focus:border-[#2563EB] disabled:cursor-not-allowed disabled:bg-[#F8FAFC] disabled:text-[#64748B] md:text-sm"
              />
              {aiError ? <p className="mt-1 text-xs font-semibold text-[#B91C1C]">{aiError}</p> : null}
            </div>

            {/* Tùy chọn hiển thị */}
            <label className="mt-3 flex min-h-11 cursor-pointer items-center justify-between rounded-xl border border-[#E2E8F0] px-3 py-2.5 text-xs font-semibold text-[#334155]">
              <span>Hiện thứ hạng lớp</span>
              <input
                type="checkbox"
                checked={showRank}
                onChange={(event) => setShowRank(event.target.checked)}
                className="h-4 w-4 cursor-pointer accent-[#2563EB]"
              />
            </label>

            <label className="mt-2 flex min-h-11 cursor-pointer items-center justify-between rounded-xl border border-[#E2E8F0] px-3 py-2.5 text-xs font-semibold text-[#334155]">
              <span>Hiện chi tiết điểm từng phần</span>
              <input
                type="checkbox"
                checked={showBreakdown}
                onChange={(event) => setShowBreakdown(event.target.checked)}
                className="h-4 w-4 cursor-pointer accent-[#2563EB]"
              />
            </label>
          </aside>
        </div>

        {/* Thanh Copy/Tải ảnh cố định ở đáy (mobile) / cuối cột phải (desktop) */}
        <div className="shrink-0 border-t border-[#E2E8F0] bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-4px_12px_rgba(15,23,42,0.06)] md:col-start-2 md:row-start-3 md:border-l md:pb-4 md:shadow-none [&_button]:cursor-pointer">
          <CardExportActions
            key={studentKey}
            cardRef={cardRef}
            fileName={`Phieu-diem-${fileSlug(studentName)}.png`}
            onCopied={() => {
              flushComment();
              onCopied?.(submission.studentId);
            }}
          />
        </div>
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
  muted = false,
  isLast = false,
}: {
  label: string;
  value: string;
  muted?: boolean;
  isLast?: boolean;
}) {
  return (
    <div
      className={`flex items-center justify-between gap-3 py-1 ${
        isLast ? "" : "border-b border-[#F1F5F9]"
      }`}
    >
      <dt className="min-w-0 truncate font-semibold text-[#1E293B]">{label}</dt>
      <dd
        className={`shrink-0 text-right font-heading tabular-nums ${
          muted ? "text-[12px] font-semibold text-[#64748B]" : "font-extrabold text-[#0F172A]"
        }`}
      >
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
  const cleaned = (teacherName ?? "").replace(/\s+/g, " ").trim();
  if (!cleaned || /^lớp\b/i.test(cleaned)) return "";

  const honorificMatch = cleaned.match(/^(thầy|cô)\s+(.+)$/i);
  if (honorificMatch) {
    const role =
      honorificMatch[1].charAt(0).toLocaleUpperCase("vi-VN") +
      honorificMatch[1].slice(1).toLocaleLowerCase("vi-VN");
    const nameParts = honorificMatch[2].split(/\s+/).filter(Boolean);
    const givenName = nameParts.pop() ?? "";
    if (!givenName) return role;
    return `${role} ${givenName.charAt(0).toLocaleUpperCase("vi-VN")}${givenName.slice(1).toLocaleLowerCase("vi-VN")}`;
  }

  return cleaned.length <= 32 ? cleaned : (cleaned.split(/\s+/).pop() ?? "");
}


function containsWholePhrase(text: string, phrase: string): boolean {
  const escaped = phrase.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (!escaped) return false;
  const pattern = new RegExp(`(?:^|[^\\p{L}\\p{N}])(${escaped})(?:$|[^\\p{L}\\p{N}])`, "iu");
  return pattern.test(text);
}

function toRoman(num: number): string {
  if (!Number.isInteger(num) || num <= 0) return String(num);
  const map: [number, string][] = [
    [10, "X"],
    [9, "IX"],
    [5, "V"],
    [4, "IV"],
    [1, "I"],
  ];
  let remaining = num;
  let result = "";
  for (const [value, symbol] of map) {
    while (remaining >= value) {
      result += symbol;
      remaining -= value;
    }
  }
  return result;
}

function normalizeSectionLabel(rawTitle: string, index: number): string {
  const clean = rawTitle
    .replace(/^câu\s*\d+\s*[·:\-–.]\s*/i, "")
    .replace(/\s+/g, " ")
    .trim();

  const sectionMatch = clean.match(/^phần\s+([ivx]+|\d+)\s*([·:\-–.]\s*(.*))?$/i);
  if (sectionMatch) {
    const rawNum = sectionMatch[1].toUpperCase();
    const num = /^\d+$/.test(rawNum) ? toRoman(Number(rawNum)) : rawNum;
    const rest = (sectionMatch[3] ?? "").trim();
    if (!rest) return `Phần ${num}`;
    const normalizedRest = rest.replace(/đúng\s*\/\s*sai/gi, "Đúng / Sai");
    return `Phần ${num} · ${normalizedRest}`;
  }

  const lower = clean.toLowerCase();
  if (lower.includes("đúng") && lower.includes("sai")) return "Phần II · Đúng / Sai";
  if (lower.includes("trả lời ngắn")) return "Phần III · Trả lời ngắn";
  if (lower.includes("tự luận")) return "Phần IV · Tự luận";
  if (lower.includes("trắc nghiệm")) return "Phần I · Trắc nghiệm";

  return `Phần ${toRoman(index + 1)} · ${clean}`;
}

function formatScore(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  if (!Number.isFinite(rounded) || Object.is(rounded, -0) || rounded === 0) return "0";
  if (Number.isInteger(rounded)) return String(rounded);
  return rounded.toFixed(2).replace(/\.?0+$/, "").replace(".", ",");
}

function formatDateInVietnam(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(date);
  const day = parts.find((part) => part.type === "day")?.value ?? "";
  const month = parts.find((part) => part.type === "month")?.value ?? "";
  const year = parts.find((part) => part.type === "year")?.value ?? "";
  return `${day}/${month}/${year}`;
}

function formatTodayVi(): string {
  return formatDateInVietnam(new Date());
}
