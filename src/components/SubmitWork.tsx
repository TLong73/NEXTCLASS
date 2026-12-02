"use client";

import { useMemo, useState } from "react";
import { NextClassLogo } from "@/components/NextClassLogo";
import { studentsIn } from "@/data/mockDemoData";
import { formatScore } from "@/lib/format";
import { gradeObjective, readImageFile, useHybrid, type ObjectiveAnswers } from "@/lib/hybrid";

const choices = ["A", "B", "C", "D"] as const;
const letters = ["a", "b", "c", "d"] as const;

function emptyAnswers(part1: number, part2: number, part3: number): ObjectiveAnswers {
  return {
    part1: Array.from({ length: part1 }, () => ""),
    part2: Array.from({ length: part2 }, () => [false, false, false, false]),
    part3: Array.from({ length: part3 }, () => ""),
  };
}

export function SubmitWork({ slug }: { slug: string }) {
  const { state, update } = useHybrid();
  const assignment = state.assignment;
  const students = studentsIn("12a1");
  const part3Count = assignment.part3.enabled ? assignment.part3.answers.split("|").map((item) => item.trim()).filter(Boolean).length : 0;
  const part1Count = assignment.part1.enabled ? assignment.part1.count : 0;
  const part2Count = assignment.part2.enabled ? assignment.part2.count : 0;
  const [studentId, setStudentId] = useState(students[0]?.id ?? "");
  const [answers, setAnswers] = useState<ObjectiveAnswers>(() => emptyAnswers(4, 1, 2));
  const [photos, setPhotos] = useState<string[]>([]);
  const [score, setScore] = useState<number | null>(null);
  const [error, setError] = useState("");
  const student = students.find((item) => item.id === studentId) ?? students[0];
  const sheet = useMemo(() => {
    const next = emptyAnswers(part1Count, part2Count, part3Count);
    next.part1 = next.part1.map((value, index) => answers.part1[index] ?? value);
    next.part2 = next.part2.map((row, index) => answers.part2[index] ?? row);
    next.part3 = next.part3.map((value, index) => answers.part3[index] ?? value);
    return next;
  }, [answers, part1Count, part2Count, part3Count]);

  async function addPhoto(file: File | undefined) {
    if (!file || photos.length >= 3) return;
    try {
      const image = await readImageFile(file);
      setPhotos((current) => [...current, image].slice(0, 3));
      setError("");
    } catch {
      setError("Không đọc được ảnh bài làm.");
    }
  }

  function submit() {
    if (!student) return;
    if (assignment.essay.enabled && photos.length === 0) {
      setError("Chụp ít nhất 1 ảnh bài làm tự luận.");
      return;
    }
    const objective = gradeObjective(assignment, sheet);
    update((current) => ({
      ...current,
      photos: { ...current.photos, [student.id]: photos },
    }));
    setScore(objective);
    setError("");
  }

  if (score != null && student) {
    return (
      <main className="mx-auto min-h-screen max-w-lg bg-[#F8FAFC] px-4 py-6 text-[#0F172A]">
        <NextClassLogo size="sm" />
        <h1 className="font-heading mt-6 text-2xl font-extrabold">Đã nộp bài</h1>
        <p className="mt-2 text-sm leading-6 text-[#475569]">
          {student.name} đã nộp {assignment.title}. Phần trắc nghiệm được chấm ngay:{" "}
          <span className="font-semibold text-[#0F172A]">{formatScore(score)}</span>. Phần tự luận chờ giáo viên duyệt điểm đối chiếu lời giải mẫu.
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-screen max-w-lg bg-[#F8FAFC] px-4 py-5 text-[#0F172A]">
      <NextClassLogo size="sm" />
      <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-[#2563EB]">/nop-bai/{slug}</p>
      <h1 className="font-heading mt-1 text-2xl font-extrabold leading-tight">{assignment.title}</h1>
      <p className="mt-2 text-sm leading-6 text-[#475569]">Chọn đúng tên của em. Không cần đăng nhập.</p>

      <label className="mt-4 block text-sm font-medium">
        Tên học sinh
        <select
          value={student?.id ?? ""}
          onChange={(event) => setStudentId(event.target.value)}
          className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-3"
        >
          {students.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </label>

      {assignment.part1.enabled || assignment.part2.enabled || assignment.part3.enabled ? (
        <section className="mt-5 rounded-xl border border-[#E2E8F0] bg-white p-3">
          <h2 className="font-heading text-base font-bold">Phiếu tô trắc nghiệm và điền số</h2>
          {assignment.part1.enabled ? (
            <ol className="mt-3 space-y-3">
              {sheet.part1.map((value, index) => (
                <li key={`p1-${index}`}>
                  <p className="text-sm font-semibold">Câu {index + 1}</p>
                  <div className="mt-1 grid grid-cols-4 gap-2">
                    {choices.map((choice) => (
                      <button
                        key={choice}
                        type="button"
                        aria-pressed={value === choice}
                        onClick={() =>
                          setAnswers((current) => {
                            const part1 = [...sheet.part1];
                            part1[index] = choice;
                            return { ...current, part1 };
                          })
                        }
                        className="rounded-lg border py-3 text-sm font-semibold"
                        style={{
                          borderColor: value === choice ? "#2563EB" : "#E2E8F0",
                          backgroundColor: value === choice ? "#2563EB" : "#FFFFFF",
                          color: value === choice ? "#FFFFFF" : "#0F172A",
                        }}
                      >
                        {choice}
                      </button>
                    ))}
                  </div>
                </li>
              ))}
            </ol>
          ) : null}
          {assignment.part2.enabled ? (
            <ol className="mt-4 space-y-3">
              {sheet.part2.map((row, index) => (
                <li key={`p2-${index}`}>
                  <p className="text-sm font-semibold">Đúng/Sai câu {index + 1}</p>
                  <div className="mt-1 grid grid-cols-4 gap-2">
                    {letters.map((letter, letterIndex) => {
                      const on = row[letterIndex];
                      return (
                        <button
                          key={letter}
                          type="button"
                          aria-pressed={on}
                          onClick={() =>
                            setAnswers((current) => {
                              const part2 = sheet.part2.map((item) => [...item]);
                              part2[index][letterIndex] = !on;
                              return { ...current, part2 };
                            })
                          }
                          className="rounded-lg border py-3 text-sm font-semibold"
                          style={{
                            borderColor: on ? "#06B6D4" : "#E2E8F0",
                            backgroundColor: on ? "#ECFEFF" : "#FFFFFF",
                          }}
                        >
                          {letter}.{on ? "Đ" : "S"}
                        </button>
                      );
                    })}
                  </div>
                </li>
              ))}
            </ol>
          ) : null}
          {assignment.part3.enabled ? (
            <ol className="mt-4 space-y-3">
              {sheet.part3.map((value, index) => (
                <li key={`p3-${index}`}>
                  <label className="text-sm font-semibold">
                    Trả lời ngắn câu {index + 1}
                    <input
                      inputMode="decimal"
                      value={value}
                      onChange={(event) =>
                        setAnswers((current) => {
                          const part3 = [...sheet.part3];
                          part3[index] = event.target.value;
                          return { ...current, part3 };
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-3 font-normal"
                    />
                  </label>
                </li>
              ))}
            </ol>
          ) : null}
        </section>
      ) : null}

      {assignment.essay.enabled ? (
        <section className="mt-4 rounded-xl border border-[#E2E8F0] bg-white p-3">
          <h2 className="font-heading text-base font-bold">Ảnh bài làm tự luận</h2>
          <p className="mt-1 text-sm text-[#64748B]">Tối đa 3 ảnh trang vở.</p>
          <label className="mt-3 flex w-full items-center justify-center rounded-lg bg-[#2563EB] px-4 py-4 text-center text-sm font-semibold text-white">
            Chụp ảnh bài làm tự luận (1–3 ảnh)
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              onChange={(event) => addPhoto(event.target.files?.[0])}
            />
          </label>
          {photos.length > 0 ? (
            <ul className="mt-3 grid grid-cols-3 gap-2">
              {photos.map((photo, index) => (
                <li key={photo.slice(0, 32) + index} className="relative">
                  <img src={photo} alt={`Trang vở ${index + 1}`} className="h-28 w-full rounded-lg border border-[#E2E8F0] object-cover" />
                  <button
                    type="button"
                    onClick={() => setPhotos((current) => current.filter((_, photoIndex) => photoIndex !== index))}
                    className="absolute right-1 top-1 rounded-md bg-white px-1.5 py-0.5 text-[11px] font-semibold"
                  >
                    Xóa
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      {error ? <p className="mt-3 text-sm font-medium text-[#B91C1C]">{error}</p> : null}
      <button type="button" onClick={submit} className="mt-4 w-full rounded-lg bg-[#0F172A] px-4 py-3.5 text-sm font-semibold text-white">
        Nộp bài ngay
      </button>
    </main>
  );
}
