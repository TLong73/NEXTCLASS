"use client";

import { useMemo, useRef, useState } from "react";
import { NextClassLogo } from "@/components/NextClassLogo";
import { exam, DEFAULT_COMMENT, type DemoAttempt } from "@/data/mockDemoData";
import { brandFooter, classTitle, fileSlug, formatScore } from "@/lib/format";
import { gradeSheet, rankFor } from "@/lib/grading";
import { essayReview, useHybrid } from "@/lib/hybrid";
import { CardExportActions } from "@/components/demo/CardExportActions";
import { PortraitStage, usePreviewScale } from "@/components/demo/PortraitCard";

export function ScoreCardPanel({
  teacher,
  subject,
  accent,
  attempts,
}: {
  teacher: string;
  subject: string;
  accent: string;
  attempts: DemoAttempt[];
}) {
  const { state } = useHybrid();
  const graded = useMemo(
    () =>
      attempts.map((attempt) => {
        const grade = gradeSheet(attempt, exam);
        const essay = essayReview(attempt.studentId, state);
        const total = Math.round((grade.total + essay.approved) * 100) / 100;
        return { attempt, grade, essay, total };
      }),
    [attempts, state],
  );
  const [attemptId, setAttemptId] = useState(graded[0]?.attempt.id ?? "");
  const [comments, setComments] = useState<Record<string, string>>({});
  const cardRef = useRef<HTMLDivElement>(null);
  const { frameRef, scale } = usePreviewScale(400);
  const selected = graded.find((item) => item.attempt.id === attemptId) ?? graded[0];
  const totals = graded.map((item) => item.total);
  const comment = selected ? (comments[selected.attempt.id] ?? (selected.essay.feedback || DEFAULT_COMMENT)) : "";

  if (!selected) return null;
  const rank = rankFor(totals, selected.total);
  const pointScale = 10 + selected.essay.marks.reduce((sum, mark) => sum + mark.max, 0);

  return (
    <section className="space-y-4">
      <div>
        <h2 className="font-heading text-lg font-bold">Phiếu báo điểm</h2>
        <p className="mt-1 text-sm text-[#64748B]">Sửa nhận xét ngay trên thẻ, rồi copy ảnh 4:5 để dán vào Zalo.</p>
      </div>
      <label className="block text-sm font-medium">
        Chọn học sinh
        <select
          value={selected.attempt.id}
          onChange={(event) => setAttemptId(event.target.value)}
          className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-3 text-base"
        >
          {graded.map((item) => (
            <option key={item.attempt.id} value={item.attempt.id}>
              {item.attempt.studentName} · {formatScore(item.total)}
            </option>
          ))}
        </select>
      </label>

      <PortraitStage cardRef={cardRef} frameRef={frameRef} scale={scale}>
        <div className="h-1.5 w-full" style={{ backgroundColor: accent }} />
        <div className="flex flex-1 flex-col px-5 py-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">Phiếu báo điểm</p>
          <h3 className="font-heading text-lg font-extrabold leading-tight">{classTitle(subject, teacher)}</h3>
          <p className="mt-1 text-xs text-[#64748B]">{exam.title}</p>
          <p className="text-sm font-semibold">{selected.attempt.studentName}</p>
          <p className="mt-1 font-heading text-4xl font-extrabold tracking-tight">{formatScore(selected.total)}</p>
          <p className="text-sm text-[#64748B]">Xếp hạng {rank}/{graded.length} · Thang {formatScore(pointScale)}</p>
          <p className="mt-2 text-sm">Điểm trắc nghiệm {formatScore(selected.grade.total)}</p>
          {selected.essay.submitted ? (
            <ul className="mt-1 space-y-0.5 text-sm">
              {selected.essay.marks.map((mark) => (
                <li key={mark.label}>
                  {mark.label} {formatScore(mark.score)}/{formatScore(mark.max)} · {mark.note}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-sm">Chưa nộp bài tự luận.</p>
          )}
          <div className="mt-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">Nhận xét</p>
            <CommentBox
              studentId={selected.attempt.id}
              value={comment}
              onChange={(value) => setComments((current) => ({ ...current, [selected.attempt.id]: value }))}
            />
          </div>
          <div className="mt-auto flex items-center gap-2 pt-3">
            <NextClassLogo variant="mono" size="sm" showText={false} />
            <p className="text-[10px] leading-4 text-[#64748B]">{brandFooter(subject, teacher)}</p>
          </div>
        </div>
      </PortraitStage>

      <CardExportActions cardRef={cardRef} fileName={`Phieu-diem-${fileSlug(selected.attempt.studentName)}.png`} />
    </section>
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
  const ref = useRef<HTMLDivElement>(null);
  const valueRef = useRef(value);
  valueRef.current = value;

  return (
    <div
      key={studentId}
      ref={(node) => {
        ref.current = node;
        if (node && node.dataset.bound !== studentId) {
          node.textContent = valueRef.current;
          node.dataset.bound = studentId;
        }
      }}
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-label="Nhận xét của giáo viên"
      className="mt-1 text-sm leading-5 outline-none"
      onInput={(event) => onChange(event.currentTarget.textContent ?? "")}
    />
  );
}
