"use client";

import { useMemo, useRef, useState, type ReactNode } from "react";
import { CardWatermark } from "@/components/CardWatermark";
import { GuideCard } from "@/components/demo/WorkspaceChrome";
import { AnswerSheet } from "@/components/demo/AnswerSheet";
import { CardExportActions } from "@/components/demo/CardExportActions";
import { PortraitStage, usePreviewScale } from "@/components/demo/PortraitCard";
import type { DemoAttempt, ManualScore } from "@/data/mockDemoData";
import { DEFAULT_COMMENT } from "@/data/mockDemoData";
import type { StoredExam, StoredStudent } from "@/lib/classStore";
import { localISODate } from "@/lib/classStore";
import { classTitle, fileSlug, formatScore } from "@/lib/format";
import { gradeSheet, rankFor, type Choice, type Exam, type GradeResult, type SheetAnswers } from "@/lib/grading";

const choices: Choice[] = ["A", "B", "C", "D"];
const bands = [
  { label: "Dưới 5đ", match: (score: number) => score < 5, color: "#B91C1C" },
  { label: "5.0 - 6.9đ", match: (score: number) => score >= 5 && score < 7, color: "#B45309" },
  { label: "7.0 - 8.4đ", match: (score: number) => score >= 7 && score < 8.5, color: "#2563EB" },
  { label: "8.5 - 10đ", match: (score: number) => score >= 8.5, color: "#15803D" },
];

export function GradePanel({
  classId,
  onClassId,
  classOptions,
  classLabel,
  subject,
  teacher,
  students,
  exams,
  attempts,
  showGuide,
  onDismissGuide,
  onSaveExam,
  onAttempt,
}: {
  classId: string;
  onClassId: (classId: string) => void;
  classOptions: { id: string; name: string }[];
  classLabel: string;
  subject: string;
  teacher: string;
  students: StoredStudent[];
  exams: StoredExam[];
  attempts: DemoAttempt[];
  showGuide: boolean;
  onDismissGuide: () => void;
  onSaveExam: (exam: StoredExam) => void;
  onAttempt: (attempt: DemoAttempt) => void;
}) {
  const [examId, setExamId] = useState("");
  const [creatorOpen, setCreatorOpen] = useState(false);
  const [studentMode, setStudentMode] = useState(false);
  const [gradingId, setGradingId] = useState<string | null>(null);
  const [slipId, setSlipId] = useState<string | null>(null);
  const exam = exams.find((item) => item.id === examId) ?? exams[0] ?? null;
  const paper = exam ? paperOf(exam) : null;
  const classAttempts = attempts.filter((item) => item.examId === exam?.id);
  const rows = useMemo(() => {
    if (!paper) return [];
    return students.map((student) => {
      const attempt = classAttempts.find((item) => item.studentId === student.id) ?? null;
      const grade = attempt ? scoreAttempt(attempt, paper) : null;
      return { student, attempt, grade };
    });
  }, [students, classAttempts, paper]);
  const graded = rows.filter((row) => row.grade);
  const totals = graded.map((row) => row.grade?.total ?? 0);
  const average = totals.length ? totals.reduce((sum, value) => sum + value, 0) / totals.length : 0;
  const highest = totals.length ? Math.max(...totals) : 0;
  const fromEight = totals.filter((score) => score >= 8).length;
  const rate = totals.length ? Math.round((fromEight / totals.length) * 100) : 0;
  const counts = bands.map((band) => ({ ...band, count: totals.filter(band.match).length }));
  const peak = Math.max(1, ...counts.map((band) => band.count));
  const gradingStudent = students.find((item) => item.id === gradingId) ?? null;

  if (studentMode && paper && exam) {
    return (
      <AnswerSheet
        accent="#2563EB"
        paper={paper}
        onClose={() => setStudentMode(false)}
        onSubmit={(studentName, _grade, sheet) => {
          const match = students.find((item) => item.name.trim().toLowerCase() === studentName.trim().toLowerCase());
          if (!match) return;
          const previous = classAttempts.find((item) => item.studentId === match.id);
          onAttempt(sheetAttempt(exam, match, sheet, previous));
        }}
      />
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-heading text-lg font-bold">Chấm bài & Phiếu điểm</h2>
          <p className="mt-1 text-sm text-[#64748B]">Phần I tối đa 3đ, Phần II tối đa 4đ, Phần III tối đa 3đ. Tổng một bài không quá 10đ.</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <button type="button" onClick={() => setCreatorOpen(true)} className="h-10 rounded-lg bg-[#2563EB] px-3 text-sm font-semibold text-white hover:bg-[#1D4ED8]">
            + Tạo bài kiểm tra
          </button>
          <button
            type="button"
            disabled={!exam}
            onClick={() => setStudentMode(true)}
            className="h-10 rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm font-semibold disabled:opacity-50"
          >
            Làm thử giao diện học sinh
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-2">
        <label className="text-xs font-medium text-[#475569]">
          Lớp
          <select value={classId} onChange={(event) => onClassId(event.target.value)} className="mt-1 block h-10 rounded-lg border border-[#E2E8F0] bg-white px-2 text-sm">
            {classOptions.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label className="min-w-[16rem] flex-1 text-xs font-medium text-[#475569]">
          Bài kiểm tra
          <select
            value={exam?.id ?? ""}
            onChange={(event) => setExamId(event.target.value)}
            className="mt-1 block h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-2 text-sm"
          >
            {exams.length === 0 ? <option value="">Chưa có bài</option> : null}
            {exams.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title} · {formatViDate(item.date)}
              </option>
            ))}
          </select>
        </label>
      </div>

      {showGuide && exams.length === 0 ? (
        <GuideCard
          title="Tạo bài kiểm tra đầu tiên"
          body="Bấm + Tạo bài kiểm tra. Chọn lớp, đặt tên đề, ngày kiểm tra và nhập đáp án 3 phần."
          onDismiss={onDismissGuide}
        />
      ) : null}

      {exam && paper ? (
        <>
          <div className="grid gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(16rem,0.8fr)]">
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-3">
              <h3 className="font-heading text-base font-bold">Phổ điểm</h3>
              <div className="mt-3 flex h-36 items-end gap-3" role="img" aria-label={counts.map((band) => `${band.label}: ${band.count} em`).join(", ")}>
                {counts.map((band) => (
                  <div key={band.label} className="flex h-full min-w-0 flex-1 flex-col justify-end">
                    <p className="mb-1 text-center text-xs font-semibold">{band.count}</p>
                    <div className="w-full rounded-t-md" style={{ height: `${Math.max(band.count > 0 ? 8 : 2, (band.count / peak) * 96)}px`, backgroundColor: band.color }} />
                    <p className="mt-2 text-center text-[11px] leading-4 text-[#475569]">{band.label}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 lg:grid-cols-1">
              <Mini label="Điểm trung bình" value={totals.length ? formatScore(average) : "—"} />
              <Mini label="Điểm cao nhất" value={totals.length ? formatScore(highest) : "—"} />
              <Mini label="Tỷ lệ đạt từ 8.0đ" value={totals.length ? `${rate}%` : "—"} hint={`${fromEight}/${totals.length} em`} />
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white">
            <table className="w-full min-w-[860px] border-collapse text-left text-sm">
              <thead className="border-b border-[#E2E8F0] text-xs text-[#64748B]">
                <tr className="h-11">
                  <th className="px-3 font-medium">STT</th>
                  <th className="px-3 font-medium">Học sinh</th>
                  <th className="px-3 font-medium">Phần I</th>
                  <th className="px-3 font-medium">Phần II</th>
                  <th className="px-3 font-medium">Phần III</th>
                  <th className="px-3 font-medium">Tổng</th>
                  <th className="px-3 font-medium">Bài làm</th>
                  <th className="px-3 font-medium">Phiếu</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-3 py-6 text-[#64748B]">
                      Lớp chưa có học sinh. Thêm học sinh ở Lớp học & Điểm danh.
                    </td>
                  </tr>
                ) : (
                  rows.map((row, index) => (
                    <tr key={row.student.id} className="border-b border-[#E2E8F0] last:border-0">
                      <td className="px-3 py-2 text-[#64748B]">{index + 1}</td>
                      <td className="px-3 py-2 font-medium">{row.student.name}</td>
                      {(["part1", "part2", "part3"] as const).map((part) => (
                        <td key={part} className="px-3 py-2">
                          <PartField
                            key={`${row.student.id}-${part}-${row.grade?.[part] ?? "empty"}`}
                            value={row.grade?.[part] ?? null}
                            max={part === "part2" ? 4 : 3}
                            onCommit={(value) => onAttempt(withManual(exam, row.student, row.attempt, row.grade, part, value, paper))}
                          />
                        </td>
                      ))}
                      <td className="px-3 py-2 font-heading font-bold">{row.grade ? formatScore(row.grade.total) : "—"}</td>
                      <td className="px-3 py-2">
                        <button type="button" onClick={() => setGradingId(row.student.id)} className="h-8 rounded-lg border border-[#E2E8F0] px-2 text-xs font-semibold">
                          Nhập / Chấm bài
                        </button>
                      </td>
                      <td className="px-3 py-2">
                        <button type="button" onClick={() => setSlipId(row.student.id)} className="h-8 rounded-lg border border-[#2563EB] px-2 text-xs font-semibold text-[#2563EB]">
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
          classes={classOptions}
          classId={classId}
          onClose={() => setCreatorOpen(false)}
          onSave={(next) => {
            onSaveExam(next);
            setExamId(next.id);
            onClassId(next.classId);
            setCreatorOpen(false);
          }}
        />
      ) : null}
      {gradingStudent && exam && paper ? (
        <GraderModal
          student={gradingStudent}
          paper={paper}
          attempt={classAttempts.find((item) => item.studentId === gradingStudent.id) ?? null}
          onClose={() => setGradingId(null)}
          onSave={(sheet) => {
            const previous = classAttempts.find((item) => item.studentId === gradingStudent.id);
            onAttempt(sheetAttempt(exam, gradingStudent, sheet, previous));
            setGradingId(null);
          }}
        />
      ) : null}
      {slipId && exam && paper ? (
        <ScoreDrawer
          classLabel={classLabel}
          teacher={teacher}
          subject={subject}
          exam={exam}
          paper={paper}
          rows={rows}
          studentId={slipId}
          onClose={() => setSlipId(null)}
          onComment={(student, value) => {
            const row = rows.find((item) => item.student.id === student.id);
            onAttempt(withComment(exam, student, row?.attempt ?? null, paper, value));
          }}
        />
      ) : null}
    </section>
  );
}

function paperOf(exam: StoredExam): Exam {
  return {
    title: exam.title,
    part1: exam.part1.map((answer, index) => ({ id: index + 1, answer, solution: `Đáp án ${answer}.` })),
    part2: exam.part2.map((answers, index) => ({ id: exam.part1.length + index + 1, answers, solution: "Đối chiếu 4 ý a b c d." })),
    part3: exam.part3.map((answer, index) => ({ id: exam.part1.length + exam.part2.length + index + 1, answer, solution: `Đáp án ${answer}.` })),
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

function sheetAttempt(exam: StoredExam, student: StoredStudent, sheet: SheetAnswers, previous?: DemoAttempt | null): DemoAttempt {
  return {
    id: previous?.id ?? `${exam.id}:${student.id}`,
    classId: exam.classId,
    examId: exam.id,
    studentId: student.id,
    studentName: student.name,
    source: "live",
    comment: previous?.comment,
    manual: null,
    ...sheet,
  };
}

function withManual(
  exam: StoredExam,
  student: StoredStudent,
  attempt: DemoAttempt | null,
  grade: GradeResult | null,
  part: keyof ManualScore,
  value: number,
  paper: Exam,
): DemoAttempt {
  const base = grade ?? { part1: 0, part2: 0, part3: 0, total: 0, questions: [] };
  const sheet = attempt ? fitSheet(attempt, paper) : blankSheet(paper);
  return {
    id: attempt?.id ?? `${exam.id}:${student.id}`,
    classId: exam.classId,
    examId: exam.id,
    studentId: student.id,
    studentName: student.name,
    source: "live",
    comment: attempt?.comment,
    manual: { part1: base.part1, part2: base.part2, part3: base.part3, [part]: value },
    ...sheet,
  };
}

function withComment(exam: StoredExam, student: StoredStudent, attempt: DemoAttempt | null, paper: Exam, comment: string): DemoAttempt {
  const sheet = attempt ? fitSheet(attempt, paper) : blankSheet(paper);
  return {
    id: attempt?.id ?? `${exam.id}:${student.id}`,
    classId: exam.classId,
    examId: exam.id,
    studentId: student.id,
    studentName: student.name,
    source: attempt?.source ?? "live",
    comment,
    manual: attempt?.manual ?? null,
    ...sheet,
  };
}

function clamp(value: number, max: number) {
  return Math.round(Math.min(max, Math.max(0, value)) * 100) / 100;
}

function formatViDate(iso: string) {
  const [year, month, day] = iso.split("-");
  if (!year || !month || !day) return iso;
  return `${day}/${month}/${year}`;
}

function parseViDate(value: string) {
  const matched = value.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!matched) return null;
  const day = Number(matched[1]);
  const month = Number(matched[2]);
  const year = Number(matched[3]);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function Mini({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-3">
      <p className="text-[11px] leading-4 text-[#64748B]">{label}</p>
      <p className="font-heading text-lg font-bold">{value}</p>
      {hint ? <p className="text-[11px] text-[#64748B]">{hint}</p> : null}
    </div>
  );
}

function PartField({ value, max, onCommit }: { value: number | null; max: number; onCommit: (value: number) => void }) {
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
      placeholder="—"
      className="h-8 w-16 rounded-md border border-[#E2E8F0] px-2 text-sm"
    />
  );
}

function ExamModal({
  classes,
  classId,
  onClose,
  onSave,
}: {
  classes: { id: string; name: string }[];
  classId: string;
  onClose: () => void;
  onSave: (exam: StoredExam) => void;
}) {
  const [roomId, setRoomId] = useState(classId);
  const [title, setTitle] = useState("");
  const [dateText, setDateText] = useState(formatViDate(localISODate()));
  const [part1, setPart1] = useState<Choice[]>(["A", "A", "A", "A"]);
  const [part2, setPart2] = useState<[boolean, boolean, boolean, boolean][]>([
    [true, true, true, true],
    [true, true, true, true],
  ]);
  const [part3, setPart3] = useState(["", ""]);
  const [error, setError] = useState("");

  function save() {
    const name = title.trim();
    const date = parseViDate(dateText);
    if (!name) {
      setError("Nhập tên bài kiểm tra.");
      return;
    }
    if (!date) {
      setError("Ngày kiểm tra ghi theo dạng 03/12/2026.");
      return;
    }
    if (!part1.length && !part2.length && !part3.length) {
      setError("Thêm ít nhất một câu.");
      return;
    }
    onSave({
      id: `ex-${Date.now().toString(36)}`,
      classId: roomId,
      title: name,
      date,
      part1,
      part2,
      part3: part3.map((item) => item.trim()),
    });
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-[#0F172A]/40 p-3 sm:items-center">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-4">
        <div className="flex items-center justify-between">
          <p className="font-heading text-lg font-bold">+ Tạo bài kiểm tra</p>
          <button type="button" onClick={onClose} className="text-sm text-[#64748B]">
            Đóng
          </button>
        </div>
        <p className="mt-1 text-sm text-[#64748B]">Phần I tối đa 3đ, chia đều. Phần II tối đa 4đ, mỗi câu đúng 1 ý 0,10 · 2 ý 0,25 · 3 ý 0,50 · 4 ý 1,00. Phần III tối đa 3đ, nhận cả dấu phẩy và dấu chấm.</p>
        <div className="mt-3 space-y-3">
          <label className="block text-xs font-medium text-[#475569]">
            Lớp áp dụng
            <select value={roomId} onChange={(event) => setRoomId(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[#E2E8F0] px-2 text-sm">
              {classes.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-medium text-[#475569]">
            Tên bài kiểm tra
            <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Đề khảo sát Hàm số - Số 01" className="mt-1 h-10 w-full rounded-lg border border-[#E2E8F0] px-3 text-sm" />
          </label>
          <label className="block text-xs font-medium text-[#475569]">
            Ngày kiểm tra
            <input value={dateText} onChange={(event) => setDateText(event.target.value)} placeholder="03/12/2026" className="mt-1 h-10 w-full rounded-lg border border-[#E2E8F0] px-3 text-sm" />
          </label>
          <KeyBlock title="Phần I · Trắc nghiệm A/B/C/D" onAdd={() => setPart1([...part1, "A"])} onRemove={() => setPart1(part1.slice(0, -1))} canRemove={part1.length > 0}>
            {part1.map((answer, index) => (
              <div key={index} className="flex items-center gap-2">
                <span className="w-12 text-xs text-[#64748B]">Câu {index + 1}</span>
                <div className="grid grid-cols-4 gap-1">
                  {choices.map((choice) => (
                    <button
                      key={choice}
                      type="button"
                      onClick={() => setPart1(part1.map((item, itemIndex) => (itemIndex === index ? choice : item)))}
                      className="h-8 w-8 rounded-md border text-xs font-bold"
                      style={answer === choice ? { backgroundColor: "#2563EB", borderColor: "#2563EB", color: "#FFFFFF" } : { borderColor: "#E2E8F0" }}
                    >
                      {choice}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </KeyBlock>
          <KeyBlock
            title="Phần II · Đúng/Sai"
            onAdd={() => setPart2([...part2, [true, true, true, true]])}
            onRemove={() => setPart2(part2.slice(0, -1))}
            canRemove={part2.length > 0}
          >
            {part2.map((answers, index) => (
              <div key={index} className="space-y-1">
                <p className="text-xs text-[#64748B]">Câu {index + 1}</p>
                <div className="grid grid-cols-4 gap-1">
                  {answers.map((answer, statement) => (
                    <button
                      key={statement}
                      type="button"
                      onClick={() =>
                        setPart2(part2.map((row, rowIndex) => (rowIndex === index ? (row.map((item, itemIndex) => (itemIndex === statement ? !item : item)) as [boolean, boolean, boolean, boolean]) : row)))
                      }
                      className="h-8 rounded-md border text-[11px] font-semibold"
                      style={answer ? { backgroundColor: "#0F172A", borderColor: "#0F172A", color: "#FFFFFF" } : { borderColor: "#E2E8F0" }}
                    >
                      {["a", "b", "c", "d"][statement]} {answer ? "Đúng" : "Sai"}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </KeyBlock>
          <KeyBlock title="Phần III · Trả lời ngắn" onAdd={() => setPart3([...part3, ""])} onRemove={() => setPart3(part3.slice(0, -1))} canRemove={part3.length > 0}>
            {part3.map((answer, index) => (
              <label key={index} className="flex items-center gap-2 text-xs text-[#64748B]">
                Câu {index + 1}
                <input
                  value={answer}
                  onChange={(event) => setPart3(part3.map((item, itemIndex) => (itemIndex === index ? event.target.value : item)))}
                  placeholder="1,5 hoặc 1.5"
                  className="h-8 flex-1 rounded-md border border-[#E2E8F0] px-2 text-sm text-[#0F172A]"
                />
              </label>
            ))}
          </KeyBlock>
          {error ? <p className="text-sm text-[#B91C1C]">{error}</p> : null}
          <button type="button" onClick={save} className="h-10 w-full rounded-lg bg-[#2563EB] text-sm font-semibold text-white">
            Lưu bài kiểm tra
          </button>
        </div>
      </div>
    </div>
  );
}

function KeyBlock({
  title,
  onAdd,
  onRemove,
  canRemove,
  children,
}: {
  title: string;
  onAdd: () => void;
  onRemove: () => void;
  canRemove: boolean;
  children: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-[#E2E8F0] p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-sm font-semibold">{title}</p>
        <div className="flex gap-1">
          <button type="button" onClick={onRemove} disabled={!canRemove} className="h-7 rounded-md border border-[#E2E8F0] px-2 text-xs font-semibold disabled:opacity-40">
            −
          </button>
          <button type="button" onClick={onAdd} className="h-7 rounded-md border border-[#E2E8F0] px-2 text-xs font-semibold">
            +
          </button>
        </div>
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function GraderModal({
  student,
  paper,
  attempt,
  onClose,
  onSave,
}: {
  student: StoredStudent;
  paper: Exam;
  attempt: DemoAttempt | null;
  onClose: () => void;
  onSave: (sheet: SheetAnswers) => void;
}) {
  const [sheet, setSheet] = useState<SheetAnswers>(() => (attempt ? fitSheet(attempt, paper) : blankSheet(paper)));
  const preview = gradeSheet(sheet, paper);
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-[#0F172A]/40 p-3 sm:items-center">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-4">
        <div className="flex items-center justify-between">
          <p className="font-heading text-lg font-bold">Nhập bài · {student.name}</p>
          <button type="button" onClick={onClose} className="text-sm text-[#64748B]">
            Đóng
          </button>
        </div>
        <p className="mt-1 text-sm text-[#2563EB]">Đang tạm tính {formatScore(preview.total)} / 10,00</p>
        <div className="mt-3 space-y-3">
          {paper.part1.map((question, index) => (
            <div key={question.id}>
              <p className="text-xs font-semibold">Phần I · Câu {index + 1}</p>
              <div className="mt-1 grid grid-cols-4 gap-1">
                {choices.map((choice) => (
                  <button
                    key={choice}
                    type="button"
                    onClick={() => setSheet((current) => ({ ...current, part1: current.part1.map((item, itemIndex) => (itemIndex === index ? choice : item)) }))}
                    className="h-9 rounded-md border text-sm font-bold"
                    style={sheet.part1[index] === choice ? { backgroundColor: "#2563EB", color: "#FFFFFF", borderColor: "#2563EB" } : { borderColor: "#E2E8F0" }}
                  >
                    {choice}
                  </button>
                ))}
              </div>
            </div>
          ))}
          {paper.part2.map((question, index) => (
            <div key={question.id}>
              <p className="text-xs font-semibold">Phần II · Câu {index + 1}</p>
              <div className="mt-1 grid grid-cols-4 gap-1">
                {(["a", "b", "c", "d"] as const).map((label, statement) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() =>
                      setSheet((current) => ({
                        ...current,
                        part2: current.part2.map((row, rowIndex) =>
                          rowIndex === index ? (row.map((item, itemIndex) => (itemIndex === statement ? item !== true : item)) as [boolean | null, boolean | null, boolean | null, boolean | null]) : row,
                        ),
                      }))
                    }
                    className="h-9 rounded-md border text-[11px] font-semibold"
                    style={sheet.part2[index]?.[statement] === true ? { backgroundColor: "#0F172A", color: "#FFFFFF", borderColor: "#0F172A" } : sheet.part2[index]?.[statement] === false ? { backgroundColor: "#EFF6FF", borderColor: "#2563EB" } : { borderColor: "#E2E8F0" }}
                  >
                    {label} {sheet.part2[index]?.[statement] == null ? "—" : sheet.part2[index]?.[statement] ? "Đúng" : "Sai"}
                  </button>
                ))}
              </div>
            </div>
          ))}
          {paper.part3.map((question, index) => (
            <label key={question.id} className="block text-xs font-semibold">
              Phần III · Câu {index + 1}
              <input
                value={sheet.part3[index]}
                onChange={(event) => setSheet((current) => ({ ...current, part3: current.part3.map((item, itemIndex) => (itemIndex === index ? event.target.value : item)) }))}
                placeholder="1,5 hoặc 1.5"
                className="mt-1 h-9 w-full rounded-md border border-[#E2E8F0] px-2 text-sm font-medium"
              />
            </label>
          ))}
        </div>
        <button type="button" onClick={() => onSave(sheet)} className="mt-4 h-10 w-full rounded-lg bg-[#2563EB] text-sm font-semibold text-white">
          Lưu và chấm · {formatScore(preview.total)}
        </button>
      </div>
    </div>
  );
}

function ScoreDrawer({
  classLabel,
  teacher,
  subject,
  exam,
  paper,
  rows,
  studentId,
  onClose,
  onComment,
}: {
  classLabel: string;
  teacher: string;
  subject: string;
  exam: StoredExam;
  paper: Exam;
  rows: { student: StoredStudent; attempt: DemoAttempt | null; grade: GradeResult | null }[];
  studentId: string;
  onClose: () => void;
  onComment: (student: StoredStudent, comment: string) => void;
}) {
  const row = rows.find((item) => item.student.id === studentId) ?? rows[0];
  const cardRef = useRef<HTMLDivElement>(null);
  const { frameRef, scale } = usePreviewScale(400);
  const totals = rows.filter((item) => item.grade).map((item) => item.grade?.total ?? 0);
  const total = row?.grade?.total ?? 0;
  const rank = row?.grade ? rankFor(totals, total) : null;
  const heading = teacher.startsWith("Lớp") ? teacher : classTitle(subject, teacher);
  const comment = row?.attempt?.comment ?? DEFAULT_COMMENT;
  if (!row) return null;

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-[#0F172A]/40">
      <div className="flex h-full w-full max-w-3xl flex-col overflow-y-auto bg-[#F8FAFC] shadow-xl md:flex-row">
        <div className="min-w-0 flex-1 p-4">
          <button type="button" onClick={onClose} className="mb-3 text-sm font-semibold text-[#2563EB]">
            Đóng phiếu
          </button>
          <PortraitStage cardRef={cardRef} frameRef={frameRef} scale={scale}>
            <div className="h-1.5 w-full shrink-0 bg-[#2563EB]" />
            <div className="px-5 pt-3 text-center">
              <p className="text-[10px] font-semibold tracking-[0.16em] text-[#64748B]">PHIẾU BÁO KẾT QUẢ</p>
              <h3 className="font-heading text-[15px] font-extrabold leading-5">{heading || classLabel}</h3>
              <p className="truncate text-[11px] text-[#64748B]">{paper.title}</p>
              <p className="text-[11px] text-[#64748B]">{formatViDate(exam.date)}</p>
              <p className="mt-1 text-sm font-semibold">{row.student.name}</p>
              <p className="text-[11px] text-[#64748B]">{rank ? `Hạng ${rank}/${totals.length}` : "Chưa có điểm"}</p>
            </div>
            <div className="mx-auto mt-2 flex h-[118px] w-[118px] flex-col items-center justify-center rounded-full border-[6px] border-[#2563EB] bg-white">
              <p className="font-heading text-[28px] font-extrabold leading-none tracking-tight">{row.grade ? formatScore(total) : "—"}</p>
              <p className="mt-1 text-[10px] font-semibold text-[#64748B]">/ 10,00</p>
            </div>
            <table className="mx-5 mt-3 w-[calc(100%-2.5rem)] border-collapse text-left text-[12px]">
              <tbody>
                <ScoreRow label="Phần I · Trắc nghiệm" score={row.grade?.part1 ?? 0} max="3,00" />
                <ScoreRow label="Phần II · Đúng/Sai" score={row.grade?.part2 ?? 0} max="4,00" />
                <ScoreRow label="Phần III · Trả lời ngắn" score={row.grade?.part3 ?? 0} max="3,00" />
              </tbody>
            </table>
            <div className="mx-5 mt-2 min-h-0 flex-1">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">Nhận xét của giáo viên</p>
              <p className="mt-1 text-[12px] leading-4">{comment}</p>
            </div>
            <CardWatermark className={heading || classLabel} />
          </PortraitStage>
        </div>
        <aside className="w-full border-t border-[#E2E8F0] bg-white p-4 md:w-72 md:border-t-0 md:border-l">
          <label className="block text-xs font-medium text-[#475569]">
            Nhận xét của giáo viên
            <textarea
              value={comment}
              onChange={(event) => onComment(row.student, event.target.value)}
              rows={6}
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm"
            />
          </label>
          <div className="mt-3">
            <CardExportActions cardRef={cardRef} fileName={`Phieu-diem-${fileSlug(row.student.name)}.png`} />
          </div>
        </aside>
      </div>
    </div>
  );
}

function ScoreRow({ label, score, max }: { label: string; score: number; max: string }) {
  return (
    <tr className="border-b border-[#E2E8F0]">
      <td className="py-1.5 text-[#475569]">{label}</td>
      <td className="py-1.5 text-right font-heading font-bold">{formatScore(score)}</td>
      <td className="w-12 py-1.5 text-right text-[#64748B]">/ {max}</td>
    </tr>
  );
}
