"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Clock,
  ImagePlus,
  Lock,
  Send,
  UserCheck,
  X,
  ZoomIn,
} from "lucide-react";
import { ExamFileViewer } from "@/components/exam/ExamFileViewer";
import { NextClassLogo } from "@/components/NextClassLogo";
import { examSlug, useClassRoom, type StoredExam } from "@/lib/classStore";
import { formatScore } from "@/lib/format";
import { gradeSheet, type Choice, type Exam, type SheetAnswers } from "@/lib/grading";
import {
  EXAM_SYNC_EVENT,
  compressImageFile,
  loadExams,
  loadSubmissions,
  saveSubmissions,
  type Exam as EssayExam,
  type StudentAnswer,
} from "@/lib/examStore";

const choices: Choice[] = ["A", "B", "C", "D"];

type EssayQuestionItem = {
  id: string;
  maxScore: number;
  sampleSolutionText?: string;
  sampleSolutionImages?: string[];
};

type StoredExamExtended = StoredExam & {
  openAt?: string;
  closeAt?: string;
  essay?: EssayQuestionItem[];
  examFileUrl?: string;
  examFileName?: string;
  examFileType?: "pdf" | "image";
  part1Point?: number;
  part2Point?: number;
  part3Point?: number;
};

type EssayDraftEntry = {
  answerImages: string[];
};

type ProgressNode = {
  key: string;
  label: string;
  done: boolean;
};

type ProgressGroup = {
  title: string;
  nodes: ProgressNode[];
};

function paperOf(exam: StoredExamExtended): Exam {
  return {
    title: exam.title,
    part1: exam.part1.map((answer, index) => ({ id: index + 1, answer, solution: "" })),
    part2: exam.part2.map((answers, index) => ({ id: index + 1, answers, solution: "" })),
    part3: exam.part3.map((answer, index) => ({ id: index + 1, answer, solution: "" })),
    part1Point: exam.part1Point,
    part2Point: exam.part2Point,
    part3Point: exam.part3Point,
  };
}

function formatDateTimeVi(iso?: string): string {
  if (!iso) return "";
  const [datePart, timePart] = iso.split("T");
  if (!datePart || !timePart) return iso;
  const [y, m, d] = datePart.split("-");
  return `${timePart.slice(0, 5)} · ${d}/${m}/${y}`;
}

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hours > 0) {
    return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function hasPart3Answer(raw?: string): boolean {
  if (!raw) return false;
  return raw.replace(/-/g, "").trim().length > 0;
}

function localStampToMs(stamp: string) {
  const [datePart, timePart = "00:00"] = stamp.split("T");
  const [year, month, day] = datePart.split("-").map(Number);
  const [hour, minute] = timePart.split(":").map(Number);
  if (!year || !month || !day) return Number.NaN;
  return new Date(year, month - 1, day, hour || 0, minute || 0, 0, 0).getTime();
}

function formatOpenLabel(stamp?: string) {
  if (!stamp) return "";
  const [datePart, timePart = ""] = stamp.split("T");
  const [year, month, day] = datePart.split("-");
  return `${timePart.slice(0, 5)} ngày ${day}/${month}/${year}`;
}

function normalizePart3Value(raw?: string): string {
  const trimmed = (raw ?? "").trim();
  return trimmed === "-" ? "" : trimmed;
}

export function TakeExam({ slug }: { slug: string }) {
  const room = useClassRoom();

  const [essayExams, setEssayExams] = useState<EssayExam[]>([]);
  const [essayReady, setEssayReady] = useState(false);

  useEffect(() => {
    function sync() {
      setEssayExams(loadExams());
      setEssayReady(true);
    }
    sync();
    window.addEventListener("storage", sync);
    window.addEventListener(EXAM_SYNC_EVENT, sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener(EXAM_SYNC_EVENT, sync);
    };
  }, []);

  const legacyEssayExam = useMemo(
    () => essayExams.find((item) => item.slug === slug) ?? null,
    [essayExams, slug],
  );

  const classExam = useMemo(
    () => (room.state.exams.find((item) => examSlug(item) === slug) ?? null) as StoredExamExtended | null,
    [room.state.exams, slug],
  );

  const [studentId, setStudentId] = useState("");
  const [nameLocked, setNameLocked] = useState(false);
  const [nameError, setNameError] = useState(false);
  const [essayDrafts, setEssayDrafts] = useState<Record<string, EssayDraftEntry>>({});
  const [sheet, setSheet] = useState<SheetAnswers | null>(null);
  const [done, setDone] = useState(false);
  const [submittedTime, setSubmittedTime] = useState("");
  const [confirmUnanswered, setConfirmUnanswered] = useState<number | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [draftRestored, setDraftRestored] = useState(false);

  const mobileStudentRef = useRef<HTMLDivElement | null>(null);
  const desktopStudentRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!room.ready || !essayReady || draftRestored) return;
    const targetId = classExam?.id ?? legacyEssayExam?.id;
    if (!targetId) return;
    try {
      const raw = window.localStorage.getItem(`nextclass:draft:${targetId}`);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          studentId?: string;
          essayDrafts?: Record<string, { answerImages?: string[] }>;
          sheet?: SheetAnswers;
        };
        if (parsed.studentId) {
          setStudentId(parsed.studentId);
          setNameLocked(true);
        }
        if (parsed.essayDrafts) {
          const normalized: Record<string, EssayDraftEntry> = {};
          for (const [qId, entry] of Object.entries(parsed.essayDrafts)) {
            normalized[qId] = {
              answerImages: Array.isArray(entry?.answerImages) ? entry.answerImages : [],
            };
          }
          setEssayDrafts(normalized);
        }
        if (parsed.sheet) setSheet(parsed.sheet);
      }
    } catch {
      // Bỏ qua lỗi đọc bộ nhớ trình duyệt
    }
    setDraftRestored(true);
  }, [room.ready, essayReady, classExam, legacyEssayExam, draftRestored]);

  const activeSheet = useMemo(
    () => (classExam ? alignSheet(classExam, sheet) : null),
    [sheet, classExam],
  );

  useEffect(() => {
    if (!draftRestored || done || !sheet) return;
    const targetId = classExam?.id ?? legacyEssayExam?.id;
    if (!targetId) return;
    try {
      window.localStorage.setItem(
        `nextclass:draft:${targetId}`,
        JSON.stringify({
          studentId,
          essayDrafts,
          sheet: activeSheet,
        }),
      );
    } catch {
      // Bỏ qua nếu ảnh vượt dung lượng localStorage
    }
  }, [draftRestored, done, sheet, classExam, legacyEssayExam, studentId, essayDrafts, activeSheet]);

  function clearDraft(targetId: string) {
    try {
      window.localStorage.removeItem(`nextclass:draft:${targetId}`);
    } catch {
      // Bỏ qua
    }
  }

  useEffect(() => {
    if (!draftRestored || done || !studentId) return;
    const examId = classExam?.id ?? legacyEssayExam?.id;
    if (!examId) return;
    const taken =
      room.state.attempts.some((item) => item.examId === examId && item.studentId === studentId) ||
      loadSubmissions().some((item) => item.examId === examId && item.studentId === studentId);
    if (!taken) return;
    setStudentId("");
    setNameLocked(false);
    clearDraft(examId);
  }, [draftRestored, done, classExam, legacyEssayExam, studentId, room.state.attempts]);

  function jumpToQuestion(anchorId: string) {
    const el = document.getElementById(anchorId);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function warnMissingName() {
    setNameError(true);
    setNameLocked(false);
    const targetEl =
      window.innerWidth >= 1024 ? desktopStudentRef.current : mobileStudentRef.current;
    targetEl?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  async function appendEssayPhotos(questionId: string, fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList).filter((f) => f.type.startsWith("image/"));
    if (files.length === 0) return;
    const compressedList = await Promise.all(
      files.map((file) => compressImageFile(file, 1280, 0.82)),
    );
    setEssayDrafts((prev) => {
      const current = prev[questionId] ?? { answerImages: [] };
      return {
        ...prev,
        [questionId]: {
          answerImages: [...current.answerImages, ...compressedList],
        },
      };
    });
  }

  function removeEssayPhoto(questionId: string, photoIndex: number) {
    setEssayDrafts((prev) => {
      const current = prev[questionId];
      if (!current) return prev;
      return {
        ...prev,
        [questionId]: {
          answerImages: current.answerImages.filter((_, idx) => idx !== photoIndex),
        },
      };
    });
  }

  if (!room.ready || !essayReady) {
    return <div className="min-h-screen bg-[#F8FAFC]" />;
  }

  // =========================================================================
  // LUỒNG CHÍNH: ĐỀ TỪ CLASSSTORE
  // =========================================================================
  if (classExam && activeSheet) {
    const exam = classExam;
    const withFile = Boolean(exam.examFileUrl);
    const students = room.studentsFor(exam.classId);
    const student = students.find((item) => item.id === studentId) ?? null;
    const className = room.state.classes.find((item) => item.id === exam.classId)?.name ?? "Lớp";
    const part3Items = exam.part3;
    const essayQuestions = exam.essay ?? [];

    const hasPart1 = exam.part1.length > 0;
    const hasPart2 = exam.part2.length > 0;
    const hasPart3 = part3Items.length > 0;
    const hasObjective = hasPart1 || hasPart2 || hasPart3;
    const hasEssay = essayQuestions.length > 0;

    const partSections: string[] = [];
    if (hasPart1) partSections.push("Trắc nghiệm");
    if (hasPart2) partSections.push("Đúng / Sai");
    if (hasPart3) partSections.push("Trả lời ngắn");
    if (hasEssay) partSections.push("Tự luận");
    const romanNumerals = ["I", "II", "III", "IV"];
    const getSectionHeading = (label: string) => {
      const idx = partSections.indexOf(label);
      return idx >= 0 ? `Phần ${romanNumerals[idx]} · ${label}` : label;
    };

    const openTimestamp = exam.openAt ? localStampToMs(exam.openAt) : null;
    const closeTimestamp = exam.closeAt ? localStampToMs(exam.closeAt) : null;
    const notYetOpen = openTimestamp !== null && openTimestamp > nowMs;
    const remainingMs = closeTimestamp !== null ? closeTimestamp - nowMs : null;
    const isTimeExpired = remainingMs !== null && remainingMs <= 0;

    const heldClosed = exam.statusChoice === "closed";
    const heldScheduled = exam.statusChoice === "scheduled";
    const heldOpen = exam.statusChoice === "open";
    const blocked = heldOpen ? false : heldScheduled || heldClosed || notYetOpen || exam.accepting === false || isTimeExpired;

    if (blocked && !done) {
      return (
        <main className="min-h-screen bg-[#F8FAFC] px-4 py-8 text-[#0F172A]">
          <div className="mx-auto max-w-md">
            <NextClassLogo size="sm" />
            <div className="mt-5 rounded-2xl border border-[#CBD5E1] bg-white p-6 text-center">
              <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[#FEF2F2] text-[#B91C1C]">
                <Lock className="h-6 w-6" />
              </div>
              <h1 className="font-heading mt-3 text-xl font-extrabold">Đã khóa nộp bài</h1>
              <p className="mt-2 text-sm leading-6 text-[#475569]">
                {heldScheduled || (!heldClosed && notYetOpen)
                  ? `${exam.title} chưa mở${exam.openAt ? `. Mở lúc ${formatOpenLabel(exam.openAt)}` : ""}.`
                  : isTimeExpired && !heldClosed
                    ? `Đã hết thời gian làm bài cho ${exam.title}.`
                    : `Thầy cô đã khóa ${exam.title}.`}
              </p>
            </div>
          </div>
        </main>
      );
    }

    const progressGroups: ProgressGroup[] = [];
    if (hasPart1) {
      progressGroups.push({
        title: getSectionHeading("Trắc nghiệm"),
        nodes: exam.part1.map((_, index) => ({
          key: `p1-${index}`,
          label: `${index + 1}`,
          done: isChoice(activeSheet.part1[index]),
        })),
      });
    }
    if (hasPart2) {
      progressGroups.push({
        title: getSectionHeading("Đúng / Sai"),
        nodes: exam.part2.map((_, index) => {
          const row = activeSheet.part2[index] ?? [];
          const filledAll = [0, 1, 2, 3].every((idx) => row[idx] === true || row[idx] === false);
          return {
            key: `p2-${index}`,
            label: `${index + 1}`,
            done: filledAll,
          };
        }),
      });
    }
    if (hasPart3) {
      progressGroups.push({
        title: getSectionHeading("Trả lời ngắn"),
        nodes: part3Items.map((_, index) => ({
          key: `p3-${index}`,
          label: `${index + 1}`,
          done: hasPart3Answer(activeSheet.part3[index]),
        })),
      });
    }
    if (hasEssay) {
      progressGroups.push({
        title: getSectionHeading("Tự luận"),
        nodes: essayQuestions.map((eq, index) => {
          const draft = essayDrafts[eq.id];
          return {
            key: `eq-${eq.id}`,
            label: `${index + 1}`,
            done: Boolean(draft?.answerImages && draft.answerImages.length > 0),
          };
        }),
      });
    }

    const allNodes = progressGroups.flatMap((group) => group.nodes);
    const completedCount = allNodes.filter((n) => n.done).length;
    const missingCount = allNodes.length - completedCount;
    const progressPercent =
      allNodes.length > 0 ? Math.round((completedCount / allNodes.length) * 100) : 0;

    const submittedStudentIds = new Set(
      room.state.attempts.filter((item) => item.examId === exam.id).map((item) => item.studentId),
    );

    function pickStudent(nextId: string) {
      if (!nextId || submittedStudentIds.has(nextId)) {
        setStudentId("");
        setNameLocked(false);
        return;
      }
      setStudentId(nextId);
      setNameLocked(true);
      setNameError(false);
    }

    function executeSubmit() {
      if (!student || !activeSheet || submittedStudentIds.has(student.id)) return;
      const previous = room.state.attempts.find(
        (item) => item.examId === exam.id && item.studentId === student.id,
      );

      const formattedEssayAnswers: (StudentAnswer & { answerImages?: string[] })[] =
        essayQuestions.map((eq) => {
          const imgs = essayDrafts[eq.id]?.answerImages ?? [];
          return {
            questionId: eq.id,
            answerText: "",
            ...(imgs[0] ? { answerImage: imgs[0] } : {}),
            ...(imgs.length > 0 ? { answerImages: imgs } : {}),
          };
        });

      const trimmedPart3 = activeSheet.part3.map((v) => normalizePart3Value(v));

      const attemptPayload = {
        id: previous?.id ?? `${exam.id}:${student.id}`,
        classId: exam.classId,
        examId: exam.id,
        studentId: student.id,
        studentName: student.name,
        source: "live" as const,
        comment: previous?.comment,
        manual: null,
        part1: activeSheet.part1,
        part2: activeSheet.part2,
        part3: trimmedPart3,
        ...(hasEssay ? { essayAnswers: formattedEssayAnswers } : {}),
      };

      room.addAttempt(attemptPayload);

      if (hasEssay) {
        const existingSubs = loadSubmissions().filter(
          (item) => !(item.examId === exam.id && item.studentId === student.id),
        );
        saveSubmissions([
          ...existingSubs,
          {
            id: `sub_${Date.now().toString(36)}`,
            examId: exam.id,
            studentId: student.id,
            submittedAt: new Date().toISOString(),
            status: "submitted",
            answers: formattedEssayAnswers,
            questionGrades: [],
            totalScore: 0,
            teacherComment: "",
          },
        ]);
      }

      clearDraft(exam.id);
      const now = new Date();
      setSubmittedTime(
        `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`,
      );
      setConfirmUnanswered(null);
      setDone(true);
    }

    function trySubmit() {
      if (!student) {
        warnMissingName();
        return;
      }
      if (missingCount > 0) {
        setConfirmUnanswered(missingCount);
        return;
      }
      executeSubmit();
    }

    if (done && student) {
      const normalizedSheet: SheetAnswers = {
        ...activeSheet,
        part3: activeSheet.part3.map((v) => normalizePart3Value(v)),
      };
      const grade = hasObjective ? gradeSheet(normalizedSheet, paperOf(exam)) : null;
      return (
        <main className="min-h-screen bg-[#F8FAFC] px-4 py-8 text-[#0F172A]">
          <div className="mx-auto max-w-lg">
            <NextClassLogo size="sm" />
            <div className="mt-5 rounded-2xl border border-[#BBF7D0] bg-white p-5 sm:p-6">
              <div className="flex items-center gap-2 text-xs font-bold text-[#15803D]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Đã nộp bài thành công{submittedTime ? ` lúc ${submittedTime}` : ""}</span>
              </div>
              <h1 className="font-heading mt-2 text-xl font-extrabold text-[#0F172A] sm:text-2xl">
                {student.name} · {className}
              </h1>
              <p className="mt-0.5 text-sm text-[#64748B]">{exam.title}</p>

              {grade ? (
                <div className="mt-5 rounded-2xl border border-[#DBEAFE] bg-[#EFF6FF]/60 p-4">
                  <p className="text-xs font-bold text-[#2563EB] uppercase">Điểm trắc nghiệm</p>
                  <div className="mt-1 flex items-baseline gap-1.5">
                    <span className="font-heading text-4xl font-extrabold text-[#0F172A] tabular-nums">
                      {formatScore(grade.total)}
                    </span>
                    <span className="text-sm font-semibold text-[#64748B]">
                      / {formatScore(grade.maxTotal ?? 10)}
                    </span>
                  </div>
                  <p className="mt-2 text-xs font-medium text-[#475569]">
                    {[
                      hasPart1 ? `Phần I: ${formatScore(grade.part1)}/${formatScore(grade.part1Max ?? 0)}` : "",
                      hasPart2 ? `Phần II: ${formatScore(grade.part2)}/${formatScore(grade.part2Max ?? 0)}` : "",
                      hasPart3 ? `Phần III: ${formatScore(grade.part3)}/${formatScore(grade.part3Max ?? 0)}` : "",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
              ) : null}

              {hasEssay ? (
                <div className="mt-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs leading-5 text-[#334155]">
                  Bài tự luận đã được gửi. Thầy cô sẽ chấm và gửi phiếu báo điểm qua Zalo.
                </div>
              ) : null}

              {hasObjective && (exam.reveal || exam.accepting === false) ? (
                <div className="mt-4 space-y-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm leading-6 text-[#334155]">
                  <p className="font-heading text-xs font-bold tracking-wide text-[#0F172A] uppercase">
                    Đáp án chính thức
                  </p>
                  {hasPart1 ? <p>Phần I: {exam.part1.join(", ")}</p> : null}
                  {hasPart2 ? (
                    <p>
                      Phần II:{" "}
                      {exam.part2
                        .map((row) => row.map((v) => (v ? "Đ" : "S")).join(""))
                        .join(" · ")}
                    </p>
                  ) : null}
                  {hasPart3 ? <p>Phần III: {part3Items.join(", ")}</p> : null}
                </div>
              ) : null}
            </div>
          </div>
        </main>
      );
    }

    return (
      <main
        className={
          withFile
            ? "min-h-screen bg-[#F8FAFC] pb-28 text-[#0F172A] lg:flex lg:h-dvh lg:flex-col lg:overflow-hidden lg:pb-0"
            : "min-h-screen bg-[#F8FAFC] pb-28 text-[#0F172A] lg:pb-12"
        }
      >
        <header className="shrink-0 border-b border-[#E2E8F0] bg-white">
          <div className={`mx-auto flex items-center justify-between gap-2 px-3.5 py-3 sm:px-5 ${withFile ? "max-w-none" : "max-w-5xl"}`}>
            <div className="flex items-center gap-2.5">
              <NextClassLogo size="sm" />
              <span className="h-4 w-px bg-[#E2E8F0]" />
              <span className="rounded-md bg-[#EFF6FF] px-2 py-0.5 text-xs font-bold text-[#2563EB]">
                {className}
              </span>
            </div>

            {exam.closeAt ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-1 text-xs font-semibold text-[#B45309]">
                <Clock className="h-3.5 w-3.5 shrink-0" />
                <span>{formatDateTimeVi(exam.closeAt)}</span>
              </span>
            ) : null}
          </div>
        </header>

        <div className={withFile ? "lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-12" : ""}>
          {withFile && exam.examFileUrl ? (
            <div className="lg:col-span-7 lg:h-full lg:overflow-hidden lg:border-r lg:border-[#E2E8F0]">
              <ExamFileViewer
                url={exam.examFileUrl}
                name={exam.examFileName}
                type={exam.examFileType === "pdf" ? "pdf" : "image"}
              />
            </div>
          ) : null}
          <div className={withFile ? "flex flex-col lg:col-span-5 lg:h-full lg:min-h-0" : "mx-auto max-w-5xl px-3.5 pt-4 sm:px-5 sm:pt-5"}>
          {withFile ? (
            <div className="hidden shrink-0 border-b border-[#E2E8F0] bg-white px-3.5 py-3 lg:block">
              <div className="flex items-start justify-between gap-3">
                <h1 className="min-w-0 font-heading text-sm font-extrabold leading-snug text-[#0F172A]">
                  {exam.title}
                </h1>
                {remainingMs !== null && remainingMs > 0 ? (
                  <span className="shrink-0 font-heading text-sm font-extrabold text-[#B45309] tabular-nums">
                    {formatCountdown(remainingMs)}
                  </span>
                ) : null}
              </div>
              <div ref={desktopStudentRef} className="mt-2.5">
                {student && nameLocked ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex min-w-0 items-center gap-2 text-sm font-bold text-[#0F172A]">
                      <UserCheck className="h-4 w-4 shrink-0 text-[#2563EB]" />
                      <span className="truncate">{student.name}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setNameLocked(false)}
                      className="shrink-0 text-xs font-semibold text-[#2563EB]"
                    >
                      Đổi tên
                    </button>
                  </div>
                ) : (
                  <select
                    value={student?.id ?? ""}
                    onChange={(event) => pickStudent(event.target.value)}
                    className={`h-10 w-full rounded-xl border bg-white px-3 text-sm font-semibold text-[#0F172A] outline-none focus:border-[#2563EB] ${
                      nameError ? "border-[#DC2626]" : "border-[#CBD5E1]"
                    }`}
                  >
                    <NameOptions students={students} taken={submittedStudentIds} />
                  </select>
                )}
                {nameError ? (
                  <p className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-[#DC2626]">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    <span>Chọn tên trước khi nộp bài.</span>
                  </p>
                ) : null}
              </div>
              <div className="mt-2.5 flex items-center gap-2">
                <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-[#F1F5F9]">
                  <div
                    className="h-full rounded-full bg-[#2563EB] transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                <span className="shrink-0 text-xs font-bold text-[#2563EB] tabular-nums">
                  {completedCount}/{allNodes.length}
                </span>
              </div>
              {allNodes.length > 1 ? (
                <div className="mt-2 flex gap-1 overflow-x-auto pb-0.5">
                  {progressGroups.map((group, gIdx) =>
                    group.nodes.map((node) => (
                      <button
                        key={node.key}
                        type="button"
                        onClick={() => jumpToQuestion(node.key)}
                        className={`h-7 shrink-0 cursor-pointer rounded-md border px-2 text-[11px] font-bold tabular-nums ${
                          node.done
                            ? "border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]"
                            : "border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]"
                        }`}
                      >
                        {progressGroups.length > 1 ? `${romanNumerals[gIdx]}.${node.label}` : node.label}
                      </button>
                    )),
                  )}
                </div>
              ) : null}
            </div>
          ) : null}
          {/* THẺ CHỌN TÊN + ĐIỀU HƯỚNG NHANH CHO ĐIỆN THOẠI (< 1024px) */}
          <div className="mb-4 space-y-3 lg:hidden">
            <div
              ref={mobileStudentRef}
              className={`rounded-2xl border bg-white p-3.5 transition ${
                nameError ? "border-[#DC2626] ring-2 ring-[#DC2626]/15" : "border-[#E2E8F0]"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#334155]">Tên học sinh</span>
                {student && nameLocked ? (
                  <button
                    type="button"
                    onClick={() => setNameLocked(false)}
                    className="py-0.5 text-xs font-semibold text-[#2563EB]"
                  >
                    Đổi tên
                  </button>
                ) : null}
              </div>

              {student && nameLocked ? (
                <div className="mt-2 flex items-center gap-2 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/60 px-3 py-2.5">
                  <UserCheck className="h-4 w-4 shrink-0 text-[#2563EB]" />
                  <span className="truncate text-base font-bold text-[#0F172A]">{student.name}</span>
                </div>
              ) : (
                <select
                  value={student?.id ?? ""}
                  onChange={(event) => pickStudent(event.target.value)}
                  className="mt-2 h-12 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-base font-semibold text-[#0F172A] outline-none focus:border-[#2563EB]"
                >
                  <NameOptions students={students} taken={submittedStudentIds} />
                </select>
              )}

              {nameError ? (
                <p className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-[#DC2626]">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>Vui lòng chọn tên trước khi nộp bài.</span>
                </p>
              ) : null}
            </div>

            {allNodes.length > 1 ? (
              <div className="rounded-2xl border border-[#E2E8F0] bg-white px-3.5 py-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#334155]">Phiếu trả lời</span>
                  <span className="font-extrabold text-[#2563EB] tabular-nums">
                    {completedCount}/{allNodes.length}
                  </span>
                </div>
                <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1">
                  {progressGroups.map((group, gIdx) =>
                    group.nodes.map((node) => (
                      <button
                        key={node.key}
                        type="button"
                        onClick={() => jumpToQuestion(node.key)}
                        className={`h-8 shrink-0 rounded-lg border px-2.5 text-xs font-bold tabular-nums transition ${
                          node.done
                            ? "border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]"
                            : "border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]"
                        }`}
                      >
                        {progressGroups.length > 1
                          ? `${romanNumerals[gIdx]}.${node.label}`
                          : node.label}
                      </button>
                    )),
                  )}
                </div>
              </div>
            ) : null}
          </div>

          {/* Có file đề: phiếu một cột. Không file: câu hỏi bên trái, bảng câu bên phải. */}
          <div
            className={
              withFile
                ? "space-y-4 px-3.5 py-3 sm:px-4 lg:min-h-0 lg:flex-1 lg:overflow-y-auto"
                : "grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_316px] lg:gap-6"
            }
          >
            <div className="space-y-4">
              {withFile ? null : (
              <div className="rounded-2xl border border-[#E2E8F0] bg-white px-4 py-3.5 sm:px-5 sm:py-4">
                <h1 className="font-heading text-lg font-extrabold leading-snug text-[#0F172A] sm:text-xl">
                  {exam.title}
                </h1>
              </div>
              )}

{/* PHẦN TRẮC NGHIỆM */}
{hasPart1 ? (
                <Section title={getSectionHeading("Trắc nghiệm")}>
                  <div
                    className={
                      withFile
                        ? "grid grid-cols-1 gap-3"
                        : exam.part1.length <= 10
                          ? "grid max-w-md grid-cols-1 gap-3"
                          : "grid grid-cols-1 gap-3 sm:grid-cols-2"
                    }
                  >
                    {Array.from(
                      { length: Math.ceil(exam.part1.length / 10) },
                      (_, groupIndex) => {
                        const start = groupIndex * 10;
                        const items = exam.part1.slice(start, start + 10);
                        const gridCols = `44px repeat(${choices.length}, minmax(0, 1fr))`;

                        return (
                          <div
                            key={`p1-group-${groupIndex}`}
                            className="overflow-hidden rounded-xl border border-[#CBD5E1] bg-white"
                          >
                            <div
                              className="grid items-center border-b border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2"
                              style={{ gridTemplateColumns: gridCols }}
                            >
                              <span className="text-center text-[11px] font-bold text-[#64748B]">
                                Câu
                              </span>
                              {choices.map((choice) => (
                                <span
                                  key={choice}
                                  className="text-center text-xs font-extrabold text-[#0F172A]"
                                >
                                  {choice}
                                </span>
                              ))}
                            </div>

                            <div className="divide-y divide-[#F1F5F9]">
                              {items.map((_, offset) => {
                                const index = start + offset;
                                const picked = activeSheet.part1[index];

                                return (
                                  <div
                                    id={`p1-${index}`}
                                    key={`p1-${index}`}
                                    className={`grid items-center px-3 py-1.5 transition ${
                                      picked
                                        ? "bg-[#EFF6FF]/35"
                                        : "bg-white hover:bg-[#F8FAFC]/70"
                                    }`}
                                    style={{ gridTemplateColumns: gridCols }}
                                  >
                                    <span
                                      className={`text-center text-sm font-bold tabular-nums ${
                                        picked ? "text-[#2563EB]" : "text-[#0F172A]"
                                      }`}
                                    >
                                      {index + 1}
                                    </span>

                                    {choices.map((choice) => {
                                      const on = picked === choice;
                                      return (
                                        <div key={choice} className="flex justify-center">
                                          <button
                                            type="button"
                                            aria-label={`Câu ${index + 1} đáp án ${choice}`}
                                            aria-pressed={on}
                                            onClick={() =>
                                              setSheet((current) => {
                                                const aligned = alignSheet(exam, current);
                                                return {
                                                  ...aligned,
                                                  part1: aligned.part1.map((item, itemIndex) =>
                                                    itemIndex === index
                                                      ? item === choice
                                                        ? null
                                                        : choice
                                                      : item,
                                                  ),
                                                };
                                              })
                                            }
                                            className={`block h-8 w-8 cursor-pointer rounded-full border-[1.5px] transition active:scale-95 ${
                                              on
                                                ? "border-[#2563EB] bg-[#2563EB]"
                                                : "border-[#94A3B8] bg-white hover:border-[#2563EB] hover:bg-[#EFF6FF]"
                                            }`}
                                          />
                                        </div>
                                      );
                                    })}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      },
                    )}
                  </div>
                </Section>
              ) : null}

{/* PHẦN ĐÚNG / SAI */}
{hasPart2 ? (
                <Section title={getSectionHeading("Đúng / Sai")}>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {exam.part2.map((_, index) => {
                      const row = activeSheet.part2[index] ?? [null, null, null, null];
                      const doneSub = row.filter((v) => v === true || v === false).length;
                      return (
                        <div
                          id={`p2-${index}`}
                          key={`p2-${index}`}
                          className={`overflow-hidden rounded-xl border transition ${
                            doneSub === 4
                              ? "border-[#BFDBFE] bg-[#EFF6FF]/25"
                              : "border-[#CBD5E1] bg-white"
                          }`}
                        >
                          <div className="grid grid-cols-[44px_1fr_1fr] items-center border-b border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
                            <span className="text-xs font-extrabold text-[#0F172A] whitespace-nowrap">
                              Câu {index + 1}
                            </span>
                            <span className="text-center text-xs font-bold text-[#334155]">
                              Đúng
                            </span>
                            <span className="text-center text-xs font-bold text-[#334155]">
                              Sai
                            </span>
                          </div>

                          <div className="divide-y divide-[#F1F5F9]">
                            {["a", "b", "c", "d"].map((letter, statement) => {
                              const value = row[statement];
                              const setStatement = (nextVal: boolean) => {
                                setSheet((current) => {
                                  const aligned = alignSheet(exam, current);
                                  const part2 = aligned.part2.map((r) => [...r]);
                                  const targetRow = [...(part2[index] ?? [null, null, null, null])];
                                  targetRow[statement] = targetRow[statement] === nextVal ? null : nextVal;
                                  part2[index] = targetRow;
                                  return { ...aligned, part2 };
                                });
                              };

                              return (
                                <div
                                  key={letter}
                                  className="grid grid-cols-[44px_1fr_1fr] items-center px-3 py-2"
                                >
                                  <span className="text-sm font-bold text-[#0F172A]">
                                    {letter})
                                  </span>

                                  <div className="flex justify-center">
                                    <button
                                      type="button"
                                      aria-label={`Câu ${index + 1}${letter} Đúng`}
                                      aria-pressed={value === true}
                                      onClick={() => setStatement(true)}
                                      className={`block h-8 w-8 cursor-pointer rounded-full border-[1.5px] transition ${
                                        value === true
                                          ? "border-[#2563EB] bg-[#2563EB]"
                                          : "border-[#94A3B8] bg-white hover:border-[#2563EB] hover:bg-[#EFF6FF]"
                                      }`}
                                    />
                                  </div>

                                  <div className="flex justify-center">
                                    <button
                                      type="button"
                                      aria-label={`Câu ${index + 1}${letter} Sai`}
                                      aria-pressed={value === false}
                                      onClick={() => setStatement(false)}
                                      className={`block h-8 w-8 cursor-pointer rounded-full border-[1.5px] transition ${
                                        value === false
                                          ? "border-[#2563EB] bg-[#2563EB]"
                                          : "border-[#94A3B8] bg-white hover:border-[#2563EB] hover:bg-[#EFF6FF]"
                                      }`}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </Section>
              ) : null}

              {/* PHẦN TRẢ LỜI NGẮN: 4 Ô VUÔNG LIỀN NHAU, Ô ĐẦU TIÊN NHẬP ĐƯỢC DẤU ÂM */}
              {hasPart3 ? (
                <Section title={getSectionHeading("Trả lời ngắn")}>
                 <div className={withFile ? "grid grid-cols-2 gap-2.5" : "grid grid-cols-2 gap-2.5 sm:grid-cols-4"}>
                    {part3Items.map((_, index) => (
                      <ShortAnswerCard
                        key={`p3-${index}`}
                        anchorId={`p3-${index}`}
                        questionNumber={index + 1}
                        value={activeSheet.part3[index] ?? ""}
                        onChange={(nextValue) =>
                          setSheet((current) => {
                            const aligned = alignSheet(exam, current);
                            return {
                              ...aligned,
                              part3: aligned.part3.map((item, itemIndex) =>
                                itemIndex === index ? nextValue : item,
                              ),
                            };
                          })
                        }
                      />
                    ))}
                  </div>
                </Section>
              ) : null}

              {/* PHẦN TỰ LUẬN */}
              {hasEssay ? (
                <Section title={getSectionHeading("Tự luận")}>
                  <div className="space-y-3">
                    {essayQuestions.map((eq, index) => {
                      const draft = essayDrafts[eq.id] ?? { answerImages: [] };
                      const hasPhoto = draft.answerImages.length > 0;
                      return (
                        <div
                          id={`eq-${eq.id}`}
                          key={eq.id}
                          className={`space-y-3 rounded-xl border p-3.5 transition ${
                            hasPhoto
                              ? "border-[#BFDBFE] bg-[#EFF6FF]/25"
                              : "border-[#E2E8F0] bg-[#F8FAFC]/50"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-heading text-sm font-extrabold text-[#0F172A]">
                              Câu {index + 1}
                            </span>
                            <span className="rounded-lg border border-[#DBEAFE] bg-[#EFF6FF] px-2.5 py-0.5 text-xs font-bold text-[#2563EB]">
                              {formatScore(eq.maxScore)} điểm
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <label className="flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#2563EB] px-3 text-xs font-bold text-white transition active:scale-[0.98] hover:bg-[#1D4ED8]">
                              <Camera className="h-4 w-4 shrink-0" />
                              <span>Chụp ảnh bài</span>
                              <input
                                type="file"
                                accept="image/*"
                                capture="environment"
                                className="hidden"
                                onChange={(e) => {
                                  void appendEssayPhotos(eq.id, e.target.files);
                                  e.target.value = "";
                                }}
                              />
                            </label>

                            <label className="flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-bold text-[#334155] transition active:scale-[0.98] hover:border-[#2563EB] hover:text-[#2563EB]">
                              <ImagePlus className="h-4 w-4 shrink-0 text-[#2563EB]" />
                              <span>Chọn từ thư viện</span>
                              <input
                                type="file"
                                accept="image/*"
                                multiple
                                className="hidden"
                                onChange={(e) => {
                                  void appendEssayPhotos(eq.id, e.target.files);
                                  e.target.value = "";
                                }}
                              />
                            </label>
                          </div>

                          {hasPhoto ? (
                            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                              {draft.answerImages.map((imgSrc, imgIdx) => (
                                <div
                                  key={imgIdx}
                                  className="group relative overflow-hidden rounded-xl border border-[#CBD5E1] bg-white"
                                >
                                  <button
                                    type="button"
                                    onClick={() => setPreviewImage(imgSrc)}
                                    className="relative block h-36 w-full"
                                  >
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={imgSrc}
                                      alt={`Ảnh bài làm Câu ${index + 1} - ${imgIdx + 1}`}
                                      className="h-full w-full object-cover"
                                    />
                                    <span className="absolute right-1.5 bottom-1.5 grid h-6 w-6 place-items-center rounded-md bg-[#0F172A]/65 text-white">
                                      <ZoomIn className="h-3.5 w-3.5" />
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    aria-label="Xóa ảnh"
                                    onClick={() => removeEssayPhoto(eq.id, imgIdx)}
                                    className="absolute top-1.5 right-1.5 grid h-7 w-7 place-items-center rounded-full border border-[#E2E8F0] bg-white/95 text-[#DC2626]"
                                  >
                                    <X className="h-4 w-4" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </Section>
              ) : null}
            </div>

            {withFile ? null : (
            <aside className="hidden space-y-4 lg:sticky lg:top-6 lg:block">
              <div
                ref={desktopStudentRef}
                className={`rounded-2xl border bg-white p-4 transition ${
                  nameError ? "border-[#DC2626] ring-2 ring-[#DC2626]/15" : "border-[#E2E8F0]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#334155]">Tên học sinh</span>
                  {student && nameLocked ? (
                    <button
                      type="button"
                      onClick={() => setNameLocked(false)}
                      className="text-xs font-semibold text-[#2563EB] hover:underline"
                    >
                      Đổi tên
                    </button>
                  ) : null}
                </div>

                {student && nameLocked ? (
                  <div className="mt-2 flex items-center gap-2.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/60 px-3 py-2.5">
                    <UserCheck className="h-4 w-4 shrink-0 text-[#2563EB]" />
                    <span className="truncate text-sm font-bold text-[#0F172A]">{student.name}</span>
                  </div>
                ) : (
                  <select
                    value={student?.id ?? ""}
                    onChange={(event) => pickStudent(event.target.value)}
                    className="mt-2 h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-semibold text-[#0F172A] outline-none focus:border-[#2563EB]"
                  >
                    <NameOptions students={students} taken={submittedStudentIds} />
                  </select>
                )}

                {nameError ? (
                  <p className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-[#DC2626]">
                    <AlertCircle className="h-3.5 w-3.5" />
                    <span>Vui lòng chọn tên trước khi nộp bài.</span>
                  </p>
                ) : null}

                {remainingMs !== null && remainingMs > 0 ? (
                  <div className="mt-3 flex items-center justify-between border-t border-[#F1F5F9] pt-3 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#64748B]">
                      <Clock className="h-3.5 w-3.5 text-[#D97706]" />
                      <span>Thời gian còn lại</span>
                    </span>
                    <span className="font-heading text-sm font-extrabold text-[#B45309] tabular-nums">
                      {formatCountdown(remainingMs)}
                    </span>
                  </div>
                ) : null}
              </div>

              <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#334155]">Phiếu trả lời</span>
                  <span className="text-xs font-extrabold text-[#2563EB] tabular-nums">
                    {completedCount}/{allNodes.length}
                  </span>
                </div>

                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                  <div
                    className="h-full rounded-full bg-[#2563EB] transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>

                <div className="mt-3.5 max-h-[46vh] space-y-3 overflow-y-auto pr-0.5">
                  {progressGroups.map((group) => (
                    <div key={group.title}>
                      <p className="mb-1.5 text-[11px] font-semibold text-[#64748B]">
                        {group.title}
                      </p>
                      <div className="grid grid-cols-4 gap-1.5">
                        {group.nodes.map((node) => (
                          <button
                            key={node.key}
                            type="button"
                            onClick={() => jumpToQuestion(node.key)}
                            className={`h-8 rounded-lg border text-xs font-bold tabular-nums transition ${
                              node.done
                                ? "border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]"
                                : "border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] hover:border-[#CBD5E1]"
                            }`}
                          >
                            {node.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={trySubmit}
                  className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] text-sm font-bold text-white transition hover:bg-[#1D4ED8]"
                >
                  <Send className="h-4 w-4" />
                  <span>Nộp bài</span>
                </button>
              </div>
            </aside>
            )}
          </div>
          {withFile ? (
            <div className="hidden shrink-0 items-center gap-3 border-t border-[#E2E8F0] bg-white px-3.5 py-2.5 lg:flex">
              <p className="min-w-0 flex-1 truncate text-xs font-semibold text-[#64748B]">
                Đã làm {completedCount}/{allNodes.length} câu
              </p>
              <button
                type="button"
                onClick={trySubmit}
                className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#2563EB] px-4 text-sm font-bold text-white transition hover:bg-[#1D4ED8]"
              >
                <Send className="h-4 w-4" />
                <span>Nộp bài</span>
              </button>
            </div>
          ) : null}
        </div>

        {/* Thanh nộp bài cố định đáy trên điện thoại */}
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E2E8F0] bg-white/95 px-3.5 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] backdrop-blur-xs lg:hidden">
          <div className="mx-auto flex max-w-lg items-center gap-2.5">
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-[#0F172A]">
                {student ? student.name : "Chưa chọn tên học sinh"}
              </p>
              <p className="text-[11px] font-medium text-[#64748B] tabular-nums">
                {completedCount}/{allNodes.length} câu
              </p>
            </div>
            <button
              type="button"
              onClick={trySubmit}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#2563EB] px-5 text-sm font-bold text-white transition active:scale-[0.98]"
            >
              <Send className="h-4 w-4" />
              <span>Nộp bài</span>
            </button>
          </div>
        </div>
        </div>

        {previewImage ? (
          <div
            onClick={() => setPreviewImage(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/85 p-4"
          >
            <button
              type="button"
              aria-label="Đóng xem ảnh"
              onClick={() => setPreviewImage(null)}
              className="fixed top-4 right-4 grid h-10 w-10 place-items-center rounded-full bg-white text-[#0F172A]"
            >
              <X className="h-5 w-5" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewImage}
              alt="Xem phóng to bài làm"
              onClick={(e) => e.stopPropagation()}
              className="max-h-[85vh] max-w-full rounded-xl bg-white object-contain"
            />
          </div>
        ) : null}

        {confirmUnanswered !== null ? (
          <ConfirmSubmitModal
            missingCount={confirmUnanswered}
            onCancel={() => setConfirmUnanswered(null)}
            onConfirm={executeSubmit}
          />
        ) : null}
      </main>
    );
  }

  // =========================================================================
  // LUỒNG DỰ PHÒNG: ĐỀ LƯU TRONG EXAMSTORE CŨ (NẾU CÓ)
  // =========================================================================
  if (legacyEssayExam) {
    const students = room.studentsFor(legacyEssayExam.classId);
    const student = students.find((item) => item.id === studentId) ?? null;
    const className =
      room.state.classes.find((item) => item.id === legacyEssayExam.classId)?.name ?? "Lớp";

    if (!legacyEssayExam.isOpen && !done) {
      return (
        <main className="min-h-screen bg-[#F8FAFC] px-4 py-8 text-[#0F172A]">
          <div className="mx-auto max-w-md">
            <NextClassLogo size="sm" />
            <div className="mt-5 rounded-2xl border border-[#CBD5E1] bg-white p-6 text-center">
              <Lock className="mx-auto h-8 w-8 text-[#B91C1C]" />
              <h1 className="font-heading mt-3 text-xl font-extrabold">Đã khóa nộp bài</h1>
              <p className="mt-1.5 text-sm leading-6 text-[#475569]">
                Thầy cô đã khóa nhận bài cho <strong>{legacyEssayExam.title}</strong>.
              </p>
            </div>
          </div>
        </main>
      );
    }

    if (done && student) {
      return (
        <main className="min-h-screen bg-[#F8FAFC] px-4 py-8 text-[#0F172A]">
          <div className="mx-auto max-w-md">
            <NextClassLogo size="sm" />
            <div className="mt-5 rounded-2xl border border-[#BBF7D0] bg-white p-6 text-center">
              <CheckCircle2 className="mx-auto h-11 w-11 text-[#15803D]" />
              <h1 className="font-heading mt-3 text-xl font-extrabold">Đã nộp bài thành công</h1>
              <p className="mt-2 text-sm leading-6 text-[#475569]">
                Học sinh <strong>{student.name}</strong> đã nộp{" "}
                <strong>{legacyEssayExam.title}</strong>.
              </p>
            </div>
          </div>
        </main>
      );
    }

    const submittedStudentIds = new Set([
      ...room.state.attempts
        .filter((item) => item.examId === legacyEssayExam.id)
        .map((item) => item.studentId),
      ...loadSubmissions()
        .filter((item) => item.examId === legacyEssayExam.id)
        .map((item) => item.studentId),
    ]);

    function submitLegacyEssay() {
      if (!student || !legacyEssayExam || submittedStudentIds.has(student.id)) return;
      const existingAll = loadSubmissions().filter(
        (item) => !(item.examId === legacyEssayExam.id && item.studentId === student.id),
      );
      const formattedAnswers: StudentAnswer[] = legacyEssayExam.questions.map((q) => {
        const imgs = essayDrafts[q.id]?.answerImages ?? [];
        return {
          questionId: q.id,
          answerText: "",
          ...(imgs[0] ? { answerImage: imgs[0] } : {}),
        };
      });
      saveSubmissions([
        ...existingAll,
        {
          id: `sub_${Date.now().toString(36)}`,
          examId: legacyEssayExam.id,
          studentId: student.id,
          submittedAt: new Date().toISOString(),
          status: "submitted",
          answers: formattedAnswers,
          questionGrades: [],
          totalScore: 0,
          teacherComment: "",
        },
      ]);
      clearDraft(legacyEssayExam.id);
      setDone(true);
    }

    return (
      <main className="min-h-screen bg-[#F8FAFC] px-3.5 py-5 pb-28 text-[#0F172A]">
        <div className="mx-auto max-w-lg">
          <NextClassLogo size="sm" />
          <p className="mt-3 text-xs font-bold text-[#2563EB]">{className}</p>
          <h1 className="font-heading mt-1 text-xl font-extrabold">{legacyEssayExam.title}</h1>

          <label className="mt-4 block text-xs font-bold text-[#334155]">
            Tên học sinh
            <select
              value={student?.id ?? ""}
              onChange={(event) => {
                const nextId = event.target.value;
                if (!nextId || submittedStudentIds.has(nextId)) {
                  setStudentId("");
                  return;
                }
                setStudentId(nextId);
              }}
              className="mt-1.5 h-12 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-base font-semibold"
            >
              <NameOptions students={students} taken={submittedStudentIds} />
            </select>
          </label>

          <div className="mt-4 space-y-3.5">
            {legacyEssayExam.questions.map((q) => {
              const draft = essayDrafts[q.id] ?? { answerImages: [] };
              return (
                <section
                  key={q.id}
                  className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-3.5"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="font-heading text-sm font-bold">
                      Câu {q.number} {q.title ? `· ${q.title}` : ""}
                    </h2>
                    <span className="rounded-lg bg-[#EFF6FF] px-2 py-0.5 text-xs font-bold text-[#2563EB]">
                      {q.maxScore} điểm
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#2563EB] px-3 text-xs font-bold text-white">
                      <Camera className="h-4 w-4" />
                      <span>Chụp ảnh bài</span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        className="hidden"
                        onChange={(e) => {
                          void appendEssayPhotos(q.id, e.target.files);
                          e.target.value = "";
                        }}
                      />
                    </label>
                    <label className="flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-bold text-[#334155]">
                      <ImagePlus className="h-4 w-4 text-[#2563EB]" />
                      <span>Chọn từ thư viện</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          void appendEssayPhotos(q.id, e.target.files);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  </div>

                  {draft.answerImages.length > 0 ? (
                    <div className="grid grid-cols-2 gap-2">
                      {draft.answerImages.map((imgSrc, idx) => (
                        <div key={idx} className="relative">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={imgSrc}
                            alt={`Bài làm câu ${q.number}`}
                            className="h-32 w-full rounded-xl border border-[#E2E8F0] object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => removeEssayPhoto(q.id, idx)}
                            className="absolute top-1.5 right-1.5 grid h-7 w-7 place-items-center rounded-full bg-white text-[#DC2626]"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </section>
              );
            })}
          </div>
        </div>

        <div className="fixed inset-x-0 bottom-0 border-t border-[#E2E8F0] bg-white px-3.5 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))]">
          <button
            type="button"
            disabled={!student}
            onClick={submitLegacyEssay}
            className="mx-auto flex h-12 w-full max-w-lg items-center justify-center gap-2 rounded-xl bg-[#2563EB] text-sm font-bold text-white disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            <span>Nộp bài</span>
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F8FAFC] px-4 py-10 text-[#0F172A]">
      <div className="mx-auto max-w-md">
        <NextClassLogo size="sm" />
        <h1 className="font-heading mt-6 text-xl font-extrabold">Không thấy bài này</h1>
        <p className="mt-2 text-sm leading-6 text-[#475569]">
          Link chỉ mở được trên máy đang lưu lớp. Thầy cô mở bài trên máy đó, rồi gửi lại link cho
          học sinh khi đã đăng nhập tài khoản NextClass.
        </p>
      </div>
    </main>
  );
}

function ShortAnswerCard({
  anchorId,
  questionNumber,
  value,
  onChange,
}: {
  anchorId: string;
  questionNumber: number;
  value: string;
  onChange: (nextValue: string) => void;
}) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const cells = [0, 1, 2, 3].map((i) => {
    const ch = value[i] ?? "";
    return ch === " " ? "" : ch;
  });
  const isFilled = hasPart3Answer(value);

  function commit(nextCells: string[]) {
    const joined = nextCells
      .map((c) => (c ? c : " "))
      .join("")
      .replace(/\s+$/, "");
    onChange(joined);
  }

  function handleCellChange(idx: number, rawInput: string) {
    const lastChar = rawInput.slice(-1);
    if (lastChar === "") {
      const nextCells = [...cells];
      nextCells[idx] = "";
      commit(nextCells);
      return;
    }
    const allowedPattern = idx === 0 ? /^[-0-9.,]$/ : /^[0-9.,]$/;
    if (!allowedPattern.test(lastChar)) {
      return;
    }
    const nextCells = [...cells];
    nextCells[idx] = lastChar;
    commit(nextCells);
    if (idx < 3) {
      inputRefs.current[idx + 1]?.focus();
    }
  }

  function handleKeyDown(idx: number, event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace") {
      event.preventDefault();
      if (cells[idx]) {
        const nextCells = [...cells];
        nextCells[idx] = "";
        commit(nextCells);
      } else if (idx > 0) {
        const nextCells = [...cells];
        nextCells[idx - 1] = "";
        commit(nextCells);
        inputRefs.current[idx - 1]?.focus();
      }
      return;
    }
    if (event.key === "ArrowLeft" && idx > 0) {
      event.preventDefault();
      inputRefs.current[idx - 1]?.focus();
      return;
    }
    if (event.key === "ArrowRight" && idx < 3) {
      event.preventDefault();
      inputRefs.current[idx + 1]?.focus();
    }
  }

  function handlePaste(event: React.ClipboardEvent<HTMLInputElement>) {
    event.preventDefault();
    const pasted = event.clipboardData.getData("text").trim();
    if (!pasted) return;
    const nextCells = ["", "", "", ""];
    let writeIdx = 0;
    for (const ch of pasted) {
      if (writeIdx > 3) break;
      const allowed = writeIdx === 0 ? /^[-0-9.,]$/ : /^[0-9.,]$/;
      if (allowed.test(ch)) {
        nextCells[writeIdx] = ch;
        writeIdx += 1;
      }
    }
    commit(nextCells);
    const nextFocus = Math.min(writeIdx, 3);
    inputRefs.current[nextFocus]?.focus();
  }

  return (
    <div
      id={anchorId}
      className={`rounded-xl border p-3 transition ${
        isFilled
          ? "border-[#BFDBFE] bg-[#EFF6FF]/35"
          : "border-[#E2E8F0] bg-[#F8FAFC]/50"
      }`}
    >
      <p
        className={`text-xs font-extrabold tabular-nums ${
          isFilled ? "text-[#2563EB]" : "text-[#0F172A]"
        }`}
      >
        Câu {questionNumber}
      </p>

      <div className="mt-2 grid grid-cols-4 overflow-hidden rounded-lg border border-[#CBD5E1] bg-white focus-within:border-[#2563EB]">
        {[0, 1, 2, 3].map((idx) => (
          <input
            key={idx}
            ref={(el) => {
              inputRefs.current[idx] = el;
            }}
            type="text"
            inputMode={idx === 0 ? "text" : "decimal"}
            maxLength={2}
            aria-label={`Câu ${questionNumber} ô ${idx + 1}`}
            value={cells[idx]}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => handleCellChange(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            onPaste={handlePaste}
            className={`h-10 w-full bg-transparent text-center font-heading text-base font-extrabold text-[#0F172A] outline-none focus:bg-[#EFF6FF]/60 ${
              idx > 0 ? "border-l border-[#CBD5E1]" : ""
            }`}
          />
        ))}
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-3.5 sm:p-4">
      <h2 className="font-heading text-base font-bold text-[#0F172A]">{title}</h2>
      {children}
    </section>
  );
}

function ConfirmSubmitModal({
  missingCount,
  onCancel,
  onConfirm,
}: {
  missingCount: number;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0F172A]/45 p-0 sm:items-center sm:p-4">
      <div className="w-full max-w-sm rounded-t-2xl border border-[#E2E8F0] bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl sm:rounded-2xl sm:pb-5">
        <h3 className="font-heading text-base font-extrabold text-[#0F172A]">
          Còn {missingCount} câu chưa hoàn thành
        </h3>
        <p className="mt-1.5 text-sm leading-5 text-[#475569]">
          Em vẫn còn câu chưa điền đáp án hoặc chưa tải ảnh bài làm. Em có chắc muốn nộp bài luôn không?
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-11 rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-sm font-semibold text-[#334155] hover:bg-[#F8FAFC]"
          >
            Xem lại
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="h-11 rounded-xl bg-[#2563EB] px-3.5 text-sm font-semibold text-white hover:bg-[#1D4ED8]"
          >
            Vẫn nộp bài
          </button>
        </div>
      </div>
    </div>
  );
}

function NameOptions({
  students,
  taken,
}: {
  students: { id: string; name: string }[];
  taken: Set<string>;
}) {
  return (
    <>
      <option value="">Chọn tên của em...</option>
      {students.map((item) => {
        const used = taken.has(item.id);
        return (
          <option key={item.id} value={item.id} disabled={used}>
            {used ? `${item.name} — Đã nộp` : item.name}
          </option>
        );
      })}
    </>
  );
}

function isChoice(value: unknown): value is Choice {
  return value === "A" || value === "B" || value === "C" || value === "D";
}

function blank(exam: StoredExam): SheetAnswers {
  return {
    part1: exam.part1.map(() => null),
    part2: exam.part2.map(() => [null, null, null, null]),
    part3: exam.part3.map(() => ""),
  };
}

function alignSheet(exam: StoredExam, raw: SheetAnswers | null): SheetAnswers {
  const base = blank(exam);
  if (!raw) return base;
  return {
    part1: base.part1.map((_, index) => (isChoice(raw.part1?.[index]) ? raw.part1[index] : null)),
    part2: base.part2.map((_, index) => {
      const row = raw.part2?.[index];
      return [0, 1, 2, 3].map((statement) => {
        const value = Array.isArray(row) ? row[statement] : null;
        return value === true || value === false ? value : null;
      });
    }),
    part3: base.part3.map((_, index) => (typeof raw.part3?.[index] === "string" ? raw.part3[index] : "")),
  };
}
