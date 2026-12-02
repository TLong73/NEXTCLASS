"use client";

import { useRef, useState } from "react";
import { Eye } from "lucide-react";
import { exam, findClass, type DemoAttempt } from "@/data/mockDemoData";
import { accentInk, formatScore } from "@/lib/format";
import { gradeSheet, rankFor, wrongQuestionStats, type GradeResult, type SheetAnswers } from "@/lib/grading";
import { essayMax, essayReview, readImageFile, useHybrid } from "@/lib/hybrid";
import { AnswerSheet } from "@/components/demo/AnswerSheet";
import { CreateAssignmentModal } from "@/components/CreateAssignmentModal";

export function GradePanel({
  classId,
  accent,
  attempts,
  onAttempt,
}: {
  classId: string;
  accent: string;
  attempts: DemoAttempt[];
  onAttempt: (attempt: DemoAttempt) => void;
}) {
  const [studentMode, setStudentMode] = useState(false);
  const [creatorOpen, setCreatorOpen] = useState(false);
  const [compareId, setCompareId] = useState<string | null>(null);
  const { state, update } = useHybrid();
  const selectedClass = findClass(classId);
  const graded = attempts.map((attempt) => {
    const grade = gradeSheet(attempt, exam);
    const essay = essayReview(attempt.studentId, state);
    return { attempt, grade, essay, total: Math.round((grade.total + essay.approved) * 100) / 100 };
  });
  const stats = wrongQuestionStats(graded.map((item) => item.grade));
  const totals = graded.map((item) => item.total);
  const average = totals.length ? totals.reduce((sum, value) => sum + value, 0) / totals.length : 0;

  if (studentMode) {
    return (
      <AnswerSheet
        accent={accent}
        onClose={() => setStudentMode(false)}
        onSubmit={(studentName, _grade: GradeResult, sheet: SheetAnswers) => {
          const id = `live-${Date.now()}`;
          onAttempt({
            id,
            classId,
            studentId: id,
            studentName,
            source: "live",
            ...sheet,
          });
        }}
      />
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-heading text-lg font-bold">Chấm lai 2 trong 1</h2>
          <p className="mt-1 text-sm font-medium">{state.assignment.published ? state.assignment.title : exam.title}</p>
          <p className="mt-1 text-sm text-[#64748B]">
            {selectedClass.name}. Trắc nghiệm chấm bằng code. Tự luận đối chiếu lời giải mẫu, giáo viên duyệt trước khi gửi Zalo.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={() => setCreatorOpen(true)}
            className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-3 text-sm font-semibold"
          >
            + Tạo bài kiểm tra
          </button>
          <button
            type="button"
            onClick={() => setStudentMode(true)}
            className="rounded-lg px-3 py-3 text-sm font-semibold"
            style={{ backgroundColor: accent, color: accentInk(accent) }}
          >
            Làm thử với tư cách học sinh
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Mini label="Sĩ số" value={String(graded.length)} />
        <Mini label="Điểm trung bình" value={formatScore(average)} />
        <Mini label="Điểm cao nhất" value={formatScore(Math.max(...totals, 0))} />
      </div>

      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-[#E2E8F0] text-xs text-[#64748B]">
              <tr>
                <th className="px-3 py-2 font-medium">Hạng</th>
                <th className="px-3 py-2 font-medium">Học sinh</th>
                <th className="px-3 py-2 font-medium">Điểm trắc nghiệm</th>
                <th className="px-3 py-2 font-medium">Điểm tự luận (AI đề xuất)</th>
                <th className="px-3 py-2 font-medium">Tổng điểm</th>
              </tr>
            </thead>
            <tbody>
              {[...graded]
                .sort((a, b) => b.total - a.total)
                .map((item) => (
                  <tr key={item.attempt.id} className="border-b border-[#E2E8F0] last:border-0">
                    <td className="px-3 py-2.5">{rankFor(totals, item.total)}</td>
                    <td className="px-3 py-2.5 font-medium">
                      {item.attempt.studentName}
                      {item.attempt.source === "live" ? (
                        <span className="ml-2 rounded-full border border-[#E2E8F0] px-1.5 py-0.5 text-[10px] font-semibold text-[#64748B]">
                          Mới
                        </span>
                      ) : null}
                    </td>
                    <td className="px-3 py-2.5">{formatScore(item.grade.total)}</td>
                    <td className="px-3 py-2.5">
                      {item.essay.submitted ? (
                        <div className="flex items-center gap-2">
                          <input
                            aria-label={`Sửa điểm tự luận ${item.attempt.studentName}`}
                            type="number"
                            min={0}
                            max={essayMax(state.assignment)}
                            step={0.25}
                            value={item.essay.approved}
                            onChange={(event) => {
                              const value = Number(event.target.value);
                              update((current) => ({
                                ...current,
                                essayOverride: { ...current.essayOverride, [item.attempt.studentId]: value },
                              }));
                            }}
                            className="w-20 rounded-lg border border-[#E2E8F0] px-2 py-1.5"
                          />
                          <button
                            type="button"
                            aria-label={`Xem ảnh bài làm ${item.attempt.studentName}`}
                            onClick={() => setCompareId(item.attempt.studentId)}
                            className="rounded-lg border border-[#E2E8F0] p-1.5"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <UploadForStudent
                          studentId={item.attempt.studentId}
                          onUpload={(images) =>
                            update((current) => ({
                              ...current,
                              photos: { ...current.photos, [item.attempt.studentId]: images },
                            }))
                          }
                        />
                      )}
                    </td>
                    <td className="px-3 py-2.5 font-heading font-bold">{formatScore(item.total)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-xl border border-[#E2E8F0] bg-white p-3">
        <h3 className="font-heading text-base font-bold">Câu sai nhiều nhất</h3>
        <ul className="mt-3 space-y-3">
          {stats.slice(0, 5).map((item) => (
            <li key={item.id}>
              <div className="flex items-center justify-between gap-3 text-sm">
                <p className="font-semibold">
                  Câu {item.id} (Phần {item.section})
                </p>
                <p className="shrink-0 text-[#64748B]">{item.percent}% học sinh sai</p>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#F1F5F9]">
                <div className="h-full rounded-full" style={{ width: `${item.percent}%`, backgroundColor: accent }} />
              </div>
              <p className="mt-1 text-xs leading-5 text-[#64748B]">{item.solution}</p>
            </li>
          ))}
        </ul>
      </div>
      <CreateAssignmentModal isOpen={creatorOpen} onClose={() => setCreatorOpen(false)} />
      {compareId ? (
        <CompareDialog
          studentName={graded.find((item) => item.attempt.studentId === compareId)?.attempt.studentName ?? ""}
          feedback={essayReview(compareId, state).feedback}
          photos={state.photos[compareId] ?? []}
          rubric={state.assignment.rubricImage}
          onClose={() => setCompareId(null)}
        />
      ) : null}
    </section>
  );
}

function UploadForStudent({ studentId, onUpload }: { studentId: string; onUpload: (images: string[]) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="rounded-lg border border-[#E2E8F0] bg-white px-2 py-1.5 text-xs font-semibold"
      >
        Tải ảnh lên thay học sinh
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="sr-only"
        aria-label={`Tải ảnh bài làm ${studentId}`}
        onChange={async (event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          const image = await readImageFile(file);
          onUpload([image]);
        }}
      />
    </>
  );
}

function CompareDialog({
  studentName,
  feedback,
  photos,
  rubric,
  onClose,
}: {
  studentName: string;
  feedback: string;
  photos: string[];
  rubric: string | null;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0F172A]/40 sm:items-center sm:p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="compare-title" className="max-h-[90dvh] w-full overflow-y-auto rounded-t-2xl border border-[#E2E8F0] bg-white p-4 sm:max-w-lg sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3">
          <h3 id="compare-title" className="font-heading text-base font-bold">
            Đối chiếu lời giải mẫu · {studentName}
          </h3>
          <button type="button" onClick={onClose} className="rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-sm font-semibold">
            Đóng
          </button>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <figure>
            <figcaption className="text-xs font-semibold text-[#64748B]">Lời giải mẫu của giáo viên</figcaption>
            {rubric ? (
              <img src={rubric} alt="Lời giải mẫu" className="mt-1 max-h-52 w-full rounded-lg border border-[#E2E8F0] object-contain" />
            ) : (
              <p className="mt-1 rounded-lg border border-dashed border-[#E2E8F0] px-3 py-6 text-sm text-[#64748B]">
                Chưa khóa khung chấm. Hãy tải ảnh lời giải mẫu khi tạo đề.
              </p>
            )}
          </figure>
          <figure>
            <figcaption className="text-xs font-semibold text-[#64748B]">Ảnh bài làm của học sinh</figcaption>
            {photos.length > 0 ? (
              <img src={photos[0]} alt={`Bài làm ${studentName}`} className="mt-1 max-h-52 w-full rounded-lg border border-[#E2E8F0] object-contain" />
            ) : (
              <p className="mt-1 rounded-lg border border-dashed border-[#E2E8F0] px-3 py-6 text-sm text-[#64748B]">
                Bản demo đã có nhận xét đối chiếu. Ảnh trang vở hiện khi học sinh hoặc thầy cô tải lên.
              </p>
            )}
          </figure>
        </div>
        <p className="mt-3 text-sm leading-6">{feedback}</p>
      </div>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-3">
      <p className="text-[11px] text-[#64748B]">{label}</p>
      <p className="font-heading text-lg font-bold">{value}</p>
    </div>
  );
}
