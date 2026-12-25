"use client";

import { useMemo, useRef, useState } from "react";
import { ArrowLeft, CheckCircle2, Send } from "lucide-react";
import type { Choice, Exam, GradeResult, SheetAnswers } from "@/lib/grading";
import { gradeSheet } from "@/lib/grading";
import { exam as defaultExam } from "@/data/mockDemoData";
import { formatScore } from "@/lib/format";

const choices: Choice[] = ["A", "B", "C", "D"];
const statementLabels = ["a", "b", "c", "d"] as const;

function emptySheet(paper: Exam): SheetAnswers {
  return {
    part1: paper.part1.map(() => null),
    part2: paper.part2.map(() => [null, null, null, null]),
    part3: paper.part3.map(() => ""),
  };
}

function countUnanswered(sheet: SheetAnswers) {
  let count = 0;
  for (const value of sheet.part1) {
    if (value == null) count += 1;
  }
  for (const row of sheet.part2) {
    if (row.some((value) => value == null)) count += 1;
  }
  for (const value of sheet.part3) {
    if (!/\d/.test(value)) count += 1;
  }
  return count;
}

export function AnswerSheet({
  paper = defaultExam,
  students = [],
  reveal = false,
  onClose,
  onSubmit,
}: {
  paper?: Exam;
  students?: { id: string; name: string }[];
  reveal?: boolean;
  onClose: () => void;
  onSubmit: (name: string, grade: GradeResult, sheet: SheetAnswers) => boolean | Promise<boolean>;
}) {
  const [name, setName] = useState(students.length > 0 ? "" : "Học sinh làm thử");
  const [nameError, setNameError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmBlank, setConfirmBlank] = useState<number | null>(null);
  const [sheet, setSheet] = useState<SheetAnswers>(() => emptySheet(paper));
  const [result, setResult] = useState<GradeResult | null>(null);
  const selectRef = useRef<HTMLSelectElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const maxBySection = useMemo(() => {
    const baseline = gradeSheet(emptySheet(paper), paper);
    const sumBy = (tokens: string[]) =>
      baseline.questions
        .filter((question) => tokens.includes(String(question.section).trim().toUpperCase()))
        .reduce((sum, question) => sum + (Number.isFinite(question.max) ? question.max : 0), 0);

    let part1 = sumBy(["I", "1"]);
    let part2 = sumBy(["II", "2"]);
    let part3 = sumBy(["III", "3"]);

    const expectedTotal = paper.part1.length + paper.part2.length + paper.part3.length;
    if (part1 === 0 && part2 === 0 && part3 === 0 && baseline.questions.length === expectedTotal) {
      const p1End = paper.part1.length;
      const p2End = p1End + paper.part2.length;
      part1 = baseline.questions.slice(0, p1End).reduce((sum, question) => sum + (question.max || 0), 0);
      part2 = baseline.questions.slice(p1End, p2End).reduce((sum, question) => sum + (question.max || 0), 0);
      part3 = baseline.questions.slice(p2End).reduce((sum, question) => sum + (question.max || 0), 0);
    }

    const round2 = (value: number) => Math.round(value * 100) / 100;
    const total = round2(part1 + part2 + part3);
    return {
      part1: round2(part1),
      part2: round2(part2),
      part3: round2(part3),
      total: total > 0 ? total : 10,
    };
  }, [paper]);

  async function doSubmit() {
    const trimmedName = name.trim();
    setNameError("");
    setSubmitError("");
    setConfirmBlank(null);
    const grade = gradeSheet(sheet, paper);
    setSubmitting(true);
    try {
      const ok = await onSubmit(trimmedName, grade, sheet);
      if (ok === false) {
        setSubmitError("Chưa nộp được bài. Em kiểm tra mạng rồi bấm Nộp lại.");
        return;
      }
      setResult(grade);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setSubmitError("Chưa nộp được bài. Em kiểm tra mạng rồi bấm Nộp lại.");
    } finally {
      setSubmitting(false);
    }
  }

  function submit() {
    const trimmedName = name.trim();
    if (!trimmedName) {
      const msg =
        students.length > 0
          ? "Em hãy chọn tên của mình trong danh sách lớp trước khi nộp bài."
          : "Em hãy nhập tên trước khi nộp bài.";
      setNameError(msg);
      const target = students.length > 0 ? selectRef.current : inputRef.current;
      target?.scrollIntoView({ behavior: "smooth", block: "center" });
      target?.focus();
      return;
    }

    const unanswered = countUnanswered(sheet);
    if (unanswered > 0) {
      setConfirmBlank(unanswered);
      return;
    }

    void doSubmit();
  }

  if (result) {
    return (
      <section className="space-y-3">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 text-sm font-semibold text-[#2563EB]"
        >
          <ArrowLeft className="h-4 w-4" />
          Về bảng điểm giáo viên
        </button>
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
          <p className="inline-flex items-center gap-1.5 text-sm text-[#64748B]">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#15803D]" />
            Kết quả phiếu của {name.trim()}
          </p>
          <p className="font-heading text-4xl font-extrabold tracking-tight tabular-nums">
            {formatScore(result.total)}
          </p>
          <p className="mt-1 text-sm text-[#64748B] tabular-nums">
            Phần I {formatScore(result.part1)} · Phần II {formatScore(result.part2)} · Phần III{" "}
            {formatScore(result.part3)} / {formatScore(maxBySection.total)}
          </p>
        </div>
        <ul className="space-y-2">
          {result.questions.map((question) => (
            <li key={question.id} className="rounded-2xl border border-[#E2E8F0] bg-white p-3">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold">
                  Câu {question.id} · Phần {question.section}
                </p>
                <span className="text-xs font-semibold tabular-nums" style={{ color: question.correct ? "#15803D" : "#B91C1C" }}>
                  {question.correct ? "Đúng" : "Sai"} · {formatScore(question.score)}/{formatScore(question.max)}
                </span>
              </div>
              {reveal ? <p className="mt-2 text-sm leading-5 text-[#334155]">{question.solution}</p> : null}
            </li>
          ))}
        </ul>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <button
        type="button"
        onClick={onClose}
        className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 text-sm font-semibold text-[#2563EB]"
      >
        <ArrowLeft className="h-4 w-4" />
        Quay lại chế độ giáo viên
      </button>
      <div>
        <h2 className="font-heading text-lg font-bold">Phiếu trả lời điện tử</h2>
      </div>
      {students.length > 0 ? (
        <label className="block text-sm font-medium">
          Chọn tên của em <span className="text-[#B91C1C]">*</span>
          <select
            ref={selectRef}
            value={name}
            aria-invalid={Boolean(nameError)}
            onChange={(event) => {
              setName(event.target.value);
              if (event.target.value.trim()) setNameError("");
            }}
            className={`mt-1 w-full cursor-pointer rounded-lg border bg-white px-3 py-3 text-base outline-none focus:border-[#2563EB] ${
              nameError ? "border-[#B91C1C]" : "border-[#E2E8F0]"
            }`}
          >
            <option value="">Chọn tên trong lớp</option>
            {students.map((student) => (
              <option key={student.id} value={student.name}>
                {student.name}
              </option>
            ))}
          </select>
          {nameError ? <span className="mt-1 block text-xs font-semibold text-[#B91C1C]">{nameError}</span> : null}
        </label>
      ) : (
        <label className="block text-sm font-medium">
          Tên hiển thị trên bảng điểm <span className="text-[#B91C1C]">*</span>
          <input
            ref={inputRef}
            value={name}
            aria-invalid={Boolean(nameError)}
            onChange={(event) => {
              setName(event.target.value);
              if (event.target.value.trim()) setNameError("");
            }}
            className={`mt-1 w-full rounded-lg border bg-white px-3 py-3 text-base outline-none focus:border-[#2563EB] ${
              nameError ? "border-[#B91C1C]" : "border-[#E2E8F0]"
            }`}
          />
          {nameError ? <span className="mt-1 block text-xs font-semibold text-[#B91C1C]">{nameError}</span> : null}
        </label>
      )}

      {paper.part1.length > 0 ? (
        <fieldset className="min-w-0 space-y-2">
          <legend className="font-heading text-base font-bold">
            Phần I · {paper.part1.length} câu
            {maxBySection.part1 > 0 ? ` · tối đa ${formatScore(maxBySection.part1)} điểm` : ""}
          </legend>
          {paper.part1.map((question, index) => (
            <div key={question.id} className="rounded-2xl border border-[#E2E8F0] bg-white p-3">
              <p className="text-sm font-semibold">Câu {question.id}</p>
              <div className="mt-2 grid grid-cols-4 gap-2">
                {choices.map((choice) => {
                  const selected = sheet.part1[index] === choice;
                  return (
                    <button
                      key={choice}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        setSheet((current) => {
                          const part1 = [...current.part1];
                          part1[index] = choice;
                          return { ...current, part1 };
                        })
                      }
                      className={`min-h-11 cursor-pointer rounded-xl border py-3 text-sm font-bold transition ${
                        selected
                          ? "border-[#2563EB] bg-[#2563EB] text-white"
                          : "border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]"
                      }`}
                    >
                      {choice}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </fieldset>
      ) : null}

      {paper.part2.length > 0 ? (
        <fieldset className="min-w-0 space-y-2">
          <legend className="font-heading text-base font-bold">
            Phần II · {paper.part2.length} câu Đúng/Sai
            {maxBySection.part2 > 0 ? ` · tối đa ${formatScore(maxBySection.part2)} điểm` : ""}
            {" · 1 ý 0,10 · 2 ý 0,25 · 3 ý 0,50 · 4 ý 1,00"}
          </legend>
          {paper.part2.map((question, questionIndex) => (
            <div key={question.id} className="rounded-2xl border border-[#E2E8F0] bg-white p-3">
              <p className="text-sm font-semibold">Câu {question.id}</p>
              <div className="mt-2 space-y-2">
                {statementLabels.map((label, statementIndex) => (
                  <div key={label} className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium">Ý {label}</span>
                    <div className="grid grid-cols-2 gap-2">
                      {[true, false].map((value) => {
                        const selected = sheet.part2[questionIndex][statementIndex] === value;
                        return (
                          <button
                            key={String(value)}
                            type="button"
                            aria-pressed={selected}
                            onClick={() =>
                              setSheet((current) => {
                                const part2 = current.part2.map((row) => [...row]);
                                part2[questionIndex][statementIndex] = value;
                                return { ...current, part2 };
                              })
                            }
                            className={`min-h-11 w-20 cursor-pointer rounded-xl border py-2.5 text-sm font-semibold transition ${
                              selected
                                ? "border-[#2563EB] bg-[#2563EB] text-white"
                                : "border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]"
                            }`}
                          >
                            {value ? "Đúng" : "Sai"}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </fieldset>
      ) : null}

      {paper.part3.length > 0 ? (
        <fieldset className="min-w-0 space-y-2">
          <legend className="font-heading text-base font-bold">
            Phần III · {paper.part3.length} câu trả lời ngắn
            {maxBySection.part3 > 0 ? ` · tối đa ${formatScore(maxBySection.part3)} điểm` : ""}
          </legend>
          {paper.part3.map((question, index) => (
            <label key={question.id} className="block rounded-2xl border border-[#E2E8F0] bg-white p-3 text-sm font-semibold">
              Câu {question.id}
              <span className="mt-2 flex items-center gap-2">
                <input
                  inputMode="decimal"
                  value={sheet.part3[index]}
                  onChange={(event) =>
                    setSheet((current) => {
                      const part3 = [...current.part3];
                      part3[index] = event.target.value;
                      return { ...current, part3 };
                    })
                  }
                  placeholder="Nhập số"
                  className="min-w-0 flex-1 rounded-xl border border-[#E2E8F0] px-3 py-3 text-base font-medium outline-none focus:border-[#2563EB]"
                />
                <button
                  type="button"
                  aria-label="Đổi dấu âm dương"
                  onClick={() =>
                    setSheet((current) => {
                      const part3 = [...current.part3];
                      const value = part3[index] ?? "";
                      part3[index] = value.startsWith("-") ? value.slice(1) : `-${value}`;
                      return { ...current, part3 };
                    })
                  }
                  className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-xl border border-[#E2E8F0] bg-white text-base font-bold text-[#0F172A] hover:border-[#2563EB] hover:text-[#2563EB]"
                >
                  ±
                </button>
              </span>
            </label>
          ))}
        </fieldset>
      ) : null}

      {submitError ? (
        <p role="alert" className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-semibold text-[#B91C1C]">
          {submitError}
        </p>
      ) : null}

      {confirmBlank !== null ? (
        <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3">
          <p className="text-sm font-semibold text-[#92400E]">Em còn {confirmBlank} câu chưa làm.</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setConfirmBlank(null)}
              className="inline-flex h-11 cursor-pointer items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-sm font-semibold text-[#334155]"
            >
              Làm tiếp
            </button>
            <button
              type="button"
              onClick={() => void doSubmit()}
              disabled={submitting}
              className="inline-flex h-11 cursor-pointer items-center justify-center rounded-xl bg-[#2563EB] text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-60"
            >
              Vẫn nộp bài
            </button>
          </div>
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => void submit()}
        disabled={submitting}
        className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#2563EB] py-3 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Send className="h-4 w-4" />
        Nộp bài
      </button>
    </section>
  );
}
