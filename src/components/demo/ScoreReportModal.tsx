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
  exam: Exam;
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

  const [themeId, setThemeId] = useState<string>("blue");
  const [showRank, setShowRank] = useState<boolean>(true);
  const [showBreakdown, setShowBreakdown] = useState<boolean>(true);
  const [comment, setComment] = useState<string>(() =>
    sanitizeComment(submission.teacherComment),
  );

  const lastSavedRef = useRef<string>(sanitizeComment(submission.teacherComment));

  useEffect(() => {
    const next = sanitizeComment(submission.teacherComment);
    setComment(next);
    lastSavedRef.current = next;
  }, [submission.studentId, submission.examId, submission.teacherComment]);

  useEffect(() => {
    const trimmed = comment.trim();
    if (trimmed === lastSavedRef.current) return;
    const timer = window.setTimeout(() => {
      onSaveComment?.(trimmed);
      lastSavedRef.current = trimmed;
    }, 300);
    return () => window.clearTimeout(timer);
  }, [comment, onSaveComment]);

  const flushComment = useCallback(() => {
    const trimmed = comment.trim();
    if (trimmed !== lastSavedRef.current) {
      onSaveComment?.(trimmed);
      lastSavedRef.current = trimmed;
    }
  }, [comment, onSaveComment]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        flushComment();
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [flushComment, onClose]);

  const theme = useMemo(
    () => SLIP_THEMES.find((item) => item.id === themeId) ?? SLIP_THEMES[0],
    [themeId],
  );

  const detailItems = useMemo(() => {
    const questions = exam.questions ?? [];
    const grades = submission.questionGrades ?? [];
    return questions.map((q, idx) => {
      const matched = grades.find((g) => g.questionId === q.id);
      return {
        id: q.id,
        label: normalizeSectionLabel(q.title, idx),
        score: matched?.score ?? 0,
        maxScore: q.maxScore,
      };
    });
  }, [exam.questions, submission.questionGrades]);

  const rawMaxTotal = useMemo(
    () => detailItems.reduce((sum, item) => sum + (Number(item.maxScore) || 0), 0),
    [detailItems],
  );

  const rawScoreTotal = useMemo(() => {
    if (detailItems.length > 0) {
      return detailItems.reduce((sum, item) => sum + (Number(item.score) || 0), 0);
    }
    return Number(submission.totalScore) || 0;
  }, [detailItems, submission.totalScore]);

  const scoreOn10 = useMemo(() => {
    if (rawMaxTotal <= 0) return Math.min(10, Math.max(0, rawScoreTotal));
    return Math.round((rawScoreTotal / rawMaxTotal) * 10 * 100) / 100;
  }, [rawScoreTotal, rawMaxTotal]);

  const hasNonTenRawScale = rawMaxTotal > 0 && Math.abs(rawMaxTotal - 10) > 0.01;

  const displayTeacher = useMemo(
    () => resolveTeacherShortLabel(teacherName || classNameLabel),
    [teacherName, classNameLabel],
  );

  const cleanRoomName = useMemo(
    () => resolveActiveRoomCode(shortClassName, classNameLabel, displayTeacher),
    [shortClassName, classNameLabel, displayTeacher],
  );

  const headerTopLabel = displayTeacher
    ? `Lớp ${cleanRoomName} - ${displayTeacher}`
    : `Lớp ${cleanRoomName}`;
  const footerOwnerLabel = displayTeacher || cleanRoomName;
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
                            value={`${formatScore(item.score)}/${formatScore(item.maxScore)}`}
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
                    className="font-heading mt-0.5 text-[26px] font-extrabold leading-none tracking-tight tabular-nums"
                    style={{ textShadow: "0 1px 2px rgba(15, 23, 42, 0.25)" }}
                  >
                    {formatScoreTwoDecimals(scoreOn10)}{" "}
                    <span className="text-[18px] font-bold text-white/90">/ 10,00</span>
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

          {/* Nhận xét của giáo viên */}
          <label className="mt-4 block text-xs font-medium text-[#475569]">
            Nhận xét của giáo viên
            <textarea
              rows={3}
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              onBlur={flushComment}
              className="mt-1 w-full rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#2563EB]"
            />
          </label>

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
  displayTeacher?: string,
): string {
  const teacherGivenName = displayTeacher
    ? displayTeacher.replace(/^(thầy|cô)\s+/i, "").trim().toLowerCase()
    : "";

  const isWorkspaceTitle = (val: string) => {
    const clean = val.trim();
    if (!clean) return true;
    if (/^lớp\s+(toán|lý|hóa|anh|văn|sinh|sử|địa|tin)\b/i.test(clean)) return true;
    if (teacherGivenName && clean.toLowerCase().includes(teacherGivenName)) return true;
    if (clean.split(/\s+/).length >= 3) return true;
    return false;
  };

  const direct = (shortClassName || "").replace(/^lớp\s+/i, "").trim();
  if (direct && !isWorkspaceTitle(direct)) {
    return direct;
  }

  if (typeof document !== "undefined") {
    // Đọc đúng nút chọn lớp đang mở trên thanh điều hướng (vd: "12A11")
    const allButtons = document.querySelectorAll("button");
    for (const btn of allButtons) {
      if (btn.closest("[role='dialog']") || btn.closest(".fixed")) continue;
      const text = (btn.textContent || "").trim();
      if (/^(10|11|12|[6-9])[A-Za-z0-9_-]{1,12}$/i.test(text)) {
        return text;
      }
    }
  }

  const fallback = (classNameLabel || "").replace(/^lớp\s+/i, "").trim();
  if (fallback && !isWorkspaceTitle(fallback)) return fallback;
  return "12A11";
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

function resolveTeacherShortLabel(teacher: string): string {
  const extractFromText = (source: string): string => {
    const match = source.match(/\b(thầy|cô)\s+([a-zA-ZÀ-ỹĐđ]+)/i);
    if (!match) return "";
    const role = match[1].charAt(0).toUpperCase() + match[1].slice(1).toLowerCase();
    const name = match[2].charAt(0).toUpperCase() + match[2].slice(1).toLowerCase();
    return `${role} ${name}`;
  };

  if (typeof document !== "undefined") {
    const bodyText = document.body?.innerText ?? "";
    const greetingMatch = bodyText.match(/xin\s+chào[^\n\r,]*,\s*([^\n\r]+)/i);
    if (greetingMatch?.[1]) {
      const fromGreeting = extractFromText(greetingMatch[1]);
      if (fromGreeting) return fromGreeting;
    }
    const fromBody = extractFromText(bodyText);
    if (fromBody) return fromBody;
  }

  const fromProp = extractFromText(teacher);
  if (fromProp) return fromProp;

  if (typeof window !== "undefined") {
    try {
      let role = "";
      let name = "";
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const key = window.localStorage.key(i);
        const raw = key ? window.localStorage.getItem(key) : null;
        if (!key || !raw) continue;
        const val = raw.replace(/^"|"$/g, "").trim();
        const combined = extractFromText(val);
        if (combined) return combined;
        if (!role && /^(thầy|cô)$/i.test(val)) {
          role = val.charAt(0).toUpperCase() + val.slice(1).toLowerCase();
        }
        if (
          !name &&
          /name|teacher|user|profile|account/i.test(key) &&
          val.length > 0 &&
          val.length <= 60 &&
          !val.startsWith("{") &&
          !val.startsWith("[")
        ) {
          const parts = val.replace(/\b(thầy|cô)\b/gi, "").trim().split(/\s+/).filter(Boolean);
          const last = parts.pop() ?? "";
          if (last) {
            name = last.charAt(0).toUpperCase() + last.slice(1).toLowerCase();
          }
        }
      }
      if (name) return role ? `${role} ${name}` : name;
    } catch {
      // Bỏ qua lỗi truy cập localStorage
    }
  }

  const fallbackParts = teacher
    .replace(/^lớp\s+/i, "")
    .replace(/\b(thầy|cô)\b/gi, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const fallbackLast = fallbackParts.pop() ?? "";
  return fallbackLast
    ? fallbackLast.charAt(0).toUpperCase() + fallbackLast.slice(1).toLowerCase()
    : "";
}

function formatScore(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  if (!Number.isFinite(rounded) || Object.is(rounded, -0) || rounded === 0) return "0";
  if (Number.isInteger(rounded)) return String(rounded);
  return rounded.toFixed(2).replace(/\.?0+$/, "").replace(".", ",");
}

function formatScoreTwoDecimals(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  if (!Number.isFinite(rounded) || rounded <= 0) return "0,00";
  return rounded.toFixed(2).replace(".", ",");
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
