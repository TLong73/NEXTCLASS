"use client";

import { useMemo, useRef, useState } from "react";
import { CardWatermark } from "@/components/CardWatermark";
import { paperFor, DEFAULT_COMMENT, type DemoAttempt, type DemoStudent } from "@/data/mockDemoData";
import { classTitle, fileSlug, formatScore } from "@/lib/format";
import { gradeSheet, rankFor } from "@/lib/grading";
import { essayReview, useHybrid } from "@/lib/hybrid";
import { CardExportActions } from "@/components/demo/CardExportActions";
import { PortraitStage, usePreviewScale } from "@/components/demo/PortraitCard";
import { StudentPickList, useSentMarks } from "@/components/demo/StudentPickList";

export function ScoreCardPanel({
  teacher,
  subject,
  accent,
  examId,
  attempts,
  students,
  attemptId,
  onAttemptId,
}: {
  teacher: string;
  subject: string;
  accent: string;
  examId: string;
  attempts: DemoAttempt[];
  students: DemoStudent[];
  attemptId: string;
  onAttemptId: (attemptId: string) => void;
}) {
  const paper = paperFor(examId);
  const { state } = useHybrid();
  const graded = useMemo(
    () =>
      attempts.map((attempt) => {
        const grade = gradeSheet(attempt, paper);
        const essay = essayReview(attempt.studentId, state);
        const phone = students.find((student) => student.id === attempt.studentId)?.phone ?? "";
        return { attempt, grade, essay, phone, total: grade.total };
      }),
    [attempts, paper, state, students],
  );
  const [query, setQuery] = useState("");
  const [comments, setComments] = useState<Record<string, string>>({});
  const cardRef = useRef<HTMLDivElement>(null);
  const { frameRef, scale } = usePreviewScale(400);
  const { sent, mark } = useSentMarks();
  const selected = graded.find((item) => item.attempt.id === attemptId) ?? graded[0];
  const totals = graded.map((item) => item.total);
  const needle = query.trim().toLowerCase();
  const rows = graded.filter((item) => `${item.attempt.studentName} ${item.phone}`.toLowerCase().includes(needle));

  if (!selected) return null;
  const rank = rankFor(totals, selected.total);
  const comment = comments[selected.attempt.id] ?? (selected.essay.feedback || DEFAULT_COMMENT);
  const sentKey = `score:${selected.attempt.id}`;

  return (
    <section className="space-y-3">
      <div>
        <h2 className="font-heading text-lg font-bold">Phiếu báo điểm</h2>
        <p className="mt-1 text-sm text-[#64748B]">Chọn học sinh bên trái. Sửa nhận xét trên phiếu, rồi copy ảnh gửi Zalo.</p>
      </div>
      <div className="grid items-start gap-4 md:grid-cols-[240px_minmax(0,1fr)]">
        <StudentPickList
          query={query}
          onQuery={setQuery}
          selectedId={selected.attempt.id}
          onSelect={onAttemptId}
          sent={Object.fromEntries(rows.filter((item) => sent[`score:${item.attempt.id}`]).map((item) => [item.attempt.id, true]))}
          emptyLabel="Không có học sinh khớp."
          rows={rows.map((item) => ({
            id: item.attempt.id,
            name: item.attempt.studentName,
            phone: item.phone,
            meta: formatScore(item.total),
          }))}
        />
        <div className="min-w-0">
          <PortraitStage cardRef={cardRef} frameRef={frameRef} scale={scale}>
            <div className="h-1.5 w-full shrink-0" style={{ backgroundColor: accent }} />
            <div className="px-5 pt-3 text-center">
              <p className="text-[10px] font-semibold tracking-[0.16em] text-[#64748B]">PHIẾU BÁO KẾT QUẢ</p>
              <h3 className="font-heading text-[15px] font-extrabold leading-5">{classTitle(subject, teacher)}</h3>
              <p className="truncate text-[11px] text-[#64748B]">{paper.title}</p>
              <p className="mt-1 text-sm font-semibold">{selected.attempt.studentName}</p>
              <p className="text-[11px] text-[#64748B]">
                Hạng {rank}/{graded.length}
              </p>
            </div>
            <div
              className="mx-auto mt-2 flex h-[118px] w-[118px] flex-col items-center justify-center rounded-full border-[6px] bg-white"
              style={{ borderColor: accent }}
            >
              <p className="font-heading text-[28px] font-extrabold leading-none tracking-tight">{formatScore(selected.total)}</p>
              <p className="mt-1 text-[10px] font-semibold text-[#64748B]">/ 10,00</p>
            </div>
            <table className="mx-5 mt-3 w-[calc(100%-2.5rem)] border-collapse text-left text-[12px]">
              <tbody>
                <ScoreRow label="Phần I · Trắc nghiệm" score={selected.grade.part1} max="3,00" />
                <ScoreRow label="Phần II · Đúng/Sai" score={selected.grade.part2} max="4,00" />
                <ScoreRow label="Phần III · Trả lời ngắn" score={selected.grade.part3} max="3,00" />
              </tbody>
            </table>
            <div className="mx-5 mt-2 min-h-0 flex-1">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">Nhận xét của giáo viên</p>
              <CommentBox
                studentId={selected.attempt.id}
                value={comment}
                onChange={(value) => setComments((current) => ({ ...current, [selected.attempt.id]: value }))}
              />
            </div>
            <CardWatermark className={teacher.startsWith("Lớp") ? teacher : classTitle(subject, teacher)} />
          </PortraitStage>
          <div className="mt-3 max-w-[400px]">
            <CardExportActions
              cardRef={cardRef}
              fileName={`Phieu-diem-${fileSlug(selected.attempt.studentName)}.png`}
              onCopied={() => mark(sentKey)}
            />
          </div>
        </div>
      </div>
    </section>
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

function CommentBox({
  studentId,
  value,
  onChange,
}: {
  studentId: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const valueRef = useRef(value);
  valueRef.current = value;

  return (
    <div
      key={studentId}
      ref={(node) => {
        if (node && node.dataset.bound !== studentId) {
          node.textContent = valueRef.current;
          node.dataset.bound = studentId;
        }
      }}
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-label="Nhận xét của giáo viên"
      className="mt-1 max-h-14 overflow-hidden text-[12px] leading-4 outline-none"
      onInput={(event) => onChange(event.currentTarget.textContent ?? "")}
    />
  );
}
