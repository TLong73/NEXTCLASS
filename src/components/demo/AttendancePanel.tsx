"use client";

import { summarizeAttendance, type TodayStatus } from "@/lib/billing";
import { formatScore, formatVnd } from "@/lib/format";
import { gradeSheet } from "@/lib/grading";
import { classes, exam, mockAttemptsFor, studentsIn, type DemoClass } from "@/data/mockDemoData";

const statuses: { id: TodayStatus; label: string; active: string; text: string }[] = [
  { id: "present", label: "Có mặt", active: "#15803D", text: "#FFFFFF" },
  { id: "excused", label: "Nghỉ có phép", active: "#B45309", text: "#FFFFFF" },
  { id: "unexcused", label: "Nghỉ không phép", active: "#B91C1C", text: "#FFFFFF" },
  { id: "makeup", label: "Học bù", active: "#06B6D4", text: "#0F172A" },
];

export function AttendancePanel({
  classId,
  onClassId,
  today,
  onToday,
}: {
  classId: string;
  onClassId: (classId: string) => void;
  today: Record<string, TodayStatus>;
  onToday: (studentId: string, status: TodayStatus) => void;
}) {
  const selected = classes.find((item) => item.id === classId) ?? classes[0];
  const students = studentsIn(selected.id);
  const scores = new Map(
    mockAttemptsFor(selected.id).map((attempt) => [attempt.studentId, gradeSheet(attempt, exam).total]),
  );

  return (
    <section className="space-y-3">
      <div>
        <h2 className="font-heading text-lg font-bold">Điểm danh</h2>
        <p className="mt-1 text-sm text-[#64748B]">
          Nghỉ có phép được trừ học phí. Nghỉ không phép vẫn tính tiền. Học bù tính thêm một buổi.
        </p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {classes.map((item) => (
          <ClassButton key={item.id} item={item} selected={item.id === selected.id} onSelect={onClassId} />
        ))}
      </div>
      <ul className="space-y-3">
        {students.map((student) => {
          const status = today[`${selected.id}:${student.id}`] ?? "present";
          const summary = summarizeAttendance(student, selected.fee, status);
          return (
            <li key={student.id} className="rounded-xl border border-[#E2E8F0] bg-white p-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{student.name}</p>
                  <p className="text-xs text-[#64748B]">SĐT phụ huynh {student.phone}</p>
                </div>
                <p className="font-heading text-sm font-bold">{formatScore(scores.get(student.id) ?? 0)}</p>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                <Stat label="Buổi đi học" value={String(summary.attended)} />
                <Stat label="Nghỉ có phép" value={String(summary.excused)} />
                <Stat label="Buổi tính phí" value={String(summary.billable)} />
                <Stat label="Học phí dự kiến" value={formatVnd(summary.tuition)} />
              </dl>
              <div className="mt-3 grid grid-cols-2 gap-2" role="group" aria-label={`Điểm danh ${student.name}`}>
                {statuses.map((item) => {
                  const active = status === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onToday(student.id, item.id)}
                      className="rounded-lg border px-2 py-2.5 text-sm font-semibold"
                      style={
                        active
                          ? { backgroundColor: item.active, borderColor: item.active, color: item.text }
                          : { backgroundColor: "#FFFFFF", borderColor: "#E2E8F0", color: "#0F172A" }
                      }
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function ClassButton({
  item,
  selected,
  onSelect,
}: {
  item: DemoClass;
  selected: boolean;
  onSelect: (classId: string) => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={() => onSelect(item.id)}
      className="rounded-xl border bg-white px-3 py-3 text-left"
      style={{ borderColor: selected ? "#0F172A" : "#E2E8F0" }}
    >
      <span className="block text-sm font-semibold">{item.name}</span>
      <span className="mt-1 block text-xs text-[#64748B]">
        {formatVnd(item.fee)}/buổi · Lịch {item.schedule}
      </span>
    </button>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-[#F8FAFC] px-2 py-2">
      <dt className="text-[#64748B]">{label}</dt>
      <dd className="mt-0.5 font-semibold text-[#0F172A]">{value}</dd>
    </div>
  );
}
