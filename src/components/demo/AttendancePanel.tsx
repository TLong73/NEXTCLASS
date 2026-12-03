"use client";

import { useMemo, useState } from "react";
import { summarizeAttendance, type TodayStatus } from "@/lib/billing";
import { formatVnd } from "@/lib/format";
import { classes, findClass } from "@/data/mockDemoData";
import { localISODate, readStatus, type StoredStudent } from "@/lib/classStore";

const statuses: { id: TodayStatus; label: string; active: string; text: string }[] = [
  { id: "present", label: "Có mặt", active: "#15803D", text: "#FFFFFF" },
  { id: "excused", label: "Có phép", active: "#B45309", text: "#FFFFFF" },
  { id: "unexcused", label: "Không phép", active: "#B91C1C", text: "#FFFFFF" },
  { id: "makeup", label: "Học bù", active: "#06B6D4", text: "#0F172A" },
];

type AbsenceFilter = "all" | "unmarked" | "absent";

export function AttendancePanel({
  classId,
  onClassId,
  students,
  today,
  onToday,
  onMarkAll,
}: {
  classId: string;
  onClassId: (classId: string) => void;
  students: StoredStudent[];
  today: Record<string, TodayStatus>;
  onToday: (studentId: string, date: string, status: TodayStatus) => void;
  onMarkAll: (date: string) => void;
}) {
  const selected = findClass(classId);
  const [date, setDate] = useState(localISODate);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<AbsenceFilter>("all");
  const needle = query.trim().toLowerCase();

  const rows = useMemo(() => {
    return students.filter((student) => {
      const status = readStatus(today, classId, student.id, date);
      const haystack = `${student.name} ${student.phone}`.toLowerCase();
      if (needle && !haystack.includes(needle)) return false;
      if (filter === "unmarked") return status == null;
      if (filter === "absent") return status === "excused" || status === "unexcused";
      return true;
    });
  }, [students, today, classId, date, needle, filter]);

  return (
    <section className="space-y-3">
      <div>
        <h2 className="font-heading text-lg font-bold">Điểm danh</h2>
        <p className="mt-1 text-sm text-[#64748B]">
          Nghỉ có phép không tính phí (hoặc sắp xếp học bù). Nghỉ không phép vẫn tính buổi học.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-2">
        <label className="text-xs font-medium text-[#475569]">
          Lớp
          <select
            value={selected.id}
            onChange={(event) => onClassId(event.target.value)}
            className="mt-1 block h-10 rounded-lg border border-[#E2E8F0] bg-white px-2 text-sm text-[#0F172A]"
          >
            {classes.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-[#475569]">
          Ngày học
          <input
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className="mt-1 block h-10 rounded-lg border border-[#E2E8F0] bg-white px-2 text-sm"
          />
        </label>
        <label className="min-w-[12rem] flex-1 text-xs font-medium text-[#475569]">
          Tìm học sinh
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Tên hoặc SĐT"
            className="mt-1 block h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm"
          />
        </label>
        <label className="text-xs font-medium text-[#475569]">
          Trạng thái
          <select
            value={filter}
            onChange={(event) => setFilter(event.target.value as AbsenceFilter)}
            className="mt-1 block h-10 rounded-lg border border-[#E2E8F0] bg-white px-2 text-sm"
          >
            <option value="all">Tất cả</option>
            <option value="unmarked">Chưa điểm danh</option>
            <option value="absent">Nghỉ học</option>
          </select>
        </label>
        <button
          type="button"
          onClick={() => onMarkAll(date)}
          className="h-10 rounded-lg bg-[#2563EB] px-3 text-sm font-semibold text-white hover:bg-[#1D4ED8]"
        >
          Điểm danh Có mặt cả lớp
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white">
        <table className="w-full min-w-[760px] border-collapse text-left text-sm">
          <thead className="border-b border-[#E2E8F0] text-xs text-[#64748B]">
            <tr className="h-[52px]">
              <th className="w-12 px-3 font-medium">STT</th>
              <th className="px-3 font-medium">Họ tên và SĐT phụ huynh</th>
              <th className="px-3 font-medium">Đã học / Nghỉ phép</th>
              <th className="px-3 font-medium">Chi phí tạm tính</th>
              <th className="px-3 font-medium">Hôm nay</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr className="h-[52px]">
                <td colSpan={5} className="px-3 text-[#64748B]">
                  Không có học sinh khớp.
                </td>
              </tr>
            ) : (
              rows.map((student, index) => {
                const status = readStatus(today, classId, student.id, date);
                const summary = summarizeAttendance(student, selected.fee, status ?? "present");
                return (
                  <tr key={student.id} className="h-[52px] border-b border-[#E2E8F0] last:border-0">
                    <td className="px-3 text-[#64748B]">{index + 1}</td>
                    <td className="px-3">
                      <p className="truncate font-medium leading-4">{student.name}</p>
                      <p className="truncate text-[11px] leading-4 text-[#64748B]">{student.phone}</p>
                    </td>
                    <td className="px-3">
                      {summary.attended} / {summary.excused}
                    </td>
                    <td className="px-3 font-semibold">{formatVnd(summary.tuition)}</td>
                    <td className="px-3">
                      <div className="flex gap-1" role="group" aria-label={`Điểm danh ${student.name}`}>
                        {statuses.map((item) => {
                          const active = status === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => onToday(student.id, date, item.id)}
                              className="h-7 whitespace-nowrap rounded-md border px-2 text-[11px] font-semibold"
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
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
