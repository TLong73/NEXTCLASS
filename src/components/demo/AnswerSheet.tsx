"use client";

import { useState } from "react";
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
  onSubmit: (name: string, grade: GradeResult, sheet: SheetAnswers) => void;
}) {
  const [name, setName] = useState(students.length > 0 ? "" : "Học sinh làm thử");
  const [sheet, setSheet] = useState<SheetAnswers>(() => emptySheet(paper));
  const [result, setResult] = useState<GradeResult | null>(null);

  function submit() {
    const grade = gradeSheet(sheet, paper);
    setResult(grade);
    onSubmit(name.trim() || "Học sinh làm thử", grade, sheet);
  }

  if (result) {
    return (
      <section className="space-y-3">
        <button
          type="button"
          onClick={onClose}
          style={{ cursor: "pointer" }}
          className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-[#2563EB]"
        >
          <ArrowLeft className="h-4 w-4" />
          Về bảng điểm giáo viên
        </button>
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
          <p className="inline-flex items-center gap-1.5 text-sm text-[#64748B]">
            <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
            Kết quả phiếu của {name.trim() || "Học sinh làm thử"}
          </p>
          <p className="font-heading text-4xl font-extrabold tracking-tight">{formatScore(result.total)}</p>
          <p className="mt-1 text-sm text-[#64748B]">
            Phần I {formatScore(result.part1)} · Phần II {formatScore(result.part2)} · Phần III {formatScore(result.part3)} / 10,00
          </p>
        </div>
        <ul className="space-y-2">
          {result.questions.map((question) => (
            <li key={question.id} className="rounded-2xl border border-[#E2E8F0] bg-white p-3">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold">
                  Câu {question.id} · Phần {question.section}
                </p>
                <span className="text-xs font-semibold" style={{ color: question.correct ? "#15803D" : "#B91C1C" }}>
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
        style={{ cursor: "pointer" }}
        className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-[#2563EB]"
      >
        <ArrowLeft className="h-4 w-4" />
        Quay lại chế độ giáo viên
      </button>
      <div>
        <h2 className="font-heading text-lg font-bold">Phiếu trả lời điện tử</h2>
      </div>
      {students.length > 0 ? (
        <label className="block text-sm font-medium">
          Chọn tên của em
          <select
            value={name}
            onChange={(event) => setName(event.target.value)}
            style={{ cursor: "pointer" }}
            className="mt-1 w-full cursor-pointer rounded-lg border border-[#E2E8F0] bg-white px-3 py-3 text-base outline-none"
          >
            <option value="">Chọn tên trong lớp</option>
            {students.map((student) => (
              <option key={student.id} value={student.name}>
                {student.name}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <label className="block text-sm font-medium">
          Tên hiển thị trên bảng điểm
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-3 text-base outline-none"
          />
        </label>
      )}

      <fieldset className="space-y-2">
        <legend className="font-heading text-base font-bold">Phần I · {paper.part1.length} câu · tối đa 3,00 điểm</legend>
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
                    style={{ cursor: "pointer" }}
                    onClick={() =>
                      setSheet((current) => {
                        const part1 = [...current.part1];
                        part1[index] = choice;
                        return { ...current, part1 };
                      })
                    }
                    className={`cursor-pointer rounded-xl border py-3 text-sm font-bold ${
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

      <fieldset className="space-y-2">
        <legend className="font-heading text-base font-bold">Phần II · {paper.part2.length} câu Đúng/Sai · 1 ý 0,10 · 2 ý 0,25 · 3 ý 0,50 · 4 ý 1,00</legend>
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
                          style={{ cursor: "pointer" }}
                          onClick={() =>
                            setSheet((current) => {
                              const part2 = current.part2.map((row) => [...row]);
                              part2[questionIndex][statementIndex] = value;
                              return { ...current, part2 };
                            })
                          }
                          className={`w-16 cursor-pointer rounded-xl border py-2 text-sm font-semibold ${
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

      <fieldset className="space-y-2">
        <legend className="font-heading text-base font-bold">Phần III · {paper.part3.length} câu trả lời ngắn · tối đa 3,00 điểm</legend>
        {paper.part3.map((question, index) => (
          <label key={question.id} className="block rounded-2xl border border-[#E2E8F0] bg-white p-3 text-sm font-semibold">
            Câu {question.id}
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
              className="mt-2 w-full rounded-xl border border-[#E2E8F0] px-3 py-3 text-base font-medium outline-none"
            />
          </label>
        ))}
      </fieldset>

      <button
        type="button"
        onClick={submit}
        style={{ cursor: "pointer" }}
        className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#2563EB] py-3 text-sm font-semibold text-white hover:bg-[#1D4ED8]"
      >
        <Send className="h-4 w-4" />
        Nộp bài
      </button>
    </section>
  );
}