"use client";

import { useMemo, useState, type ReactNode } from "react";
import { formatVnd } from "@/lib/format";
import { countMarks, localISODate, readStatus, sessionMarks, type ClassRoom, type ClassSession, type StoredStudent } from "@/lib/classStore";
import type { TodayStatus } from "@/lib/billing";
import { GuideCard } from "@/components/demo/WorkspaceChrome";

const WEEKDAYS = [
  { id: 1, label: "Thứ 2", short: "T2" },
  { id: 2, label: "Thứ 3", short: "T3" },
  { id: 3, label: "Thứ 4", short: "T4" },
  { id: 4, label: "Thứ 5", short: "T5" },
  { id: 5, label: "Thứ 6", short: "T6" },
  { id: 6, label: "Thứ 7", short: "T7" },
  { id: 7, label: "Chủ nhật", short: "CN" },
];

const DAY_NAMES = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];

const statuses: { id: TodayStatus; label: string; active: string; text: string }[] = [
  { id: "present", label: "Có mặt", active: "#15803D", text: "#FFFFFF" },
  { id: "excused", label: "Có phép", active: "#B45309", text: "#FFFFFF" },
  { id: "unexcused", label: "Không phép", active: "#B91C1C", text: "#FFFFFF" },
  { id: "makeup", label: "Học bù", active: "#06B6D4", text: "#0F172A" },
];

type DraftSession = { enabled: boolean; start: string; end: string };

function blankSessions(): DraftSession[] {
  return WEEKDAYS.map(() => ({ enabled: false, start: "18:00", end: "20:00" }));
}

function sessionsFrom(room?: ClassRoom): DraftSession[] {
  const draft = blankSessions();
  for (const session of room?.sessions ?? []) {
    const index = WEEKDAYS.findIndex((day) => day.id === session.weekday);
    if (index >= 0) draft[index] = { enabled: true, start: session.start, end: session.end };
  }
  return draft;
}

function toSessions(draft: DraftSession[]): ClassSession[] {
  return draft.flatMap((item, index) => (item.enabled ? [{ weekday: WEEKDAYS[index].id, start: item.start, end: item.end }] : []));
}

function formatFeeInput(value: number) {
  return value ? new Intl.NumberFormat("vi-VN").format(value) : "";
}

function parseFee(value: string) {
  return Number(value.replace(/\D/g, "")) || 0;
}

function parseIso(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, (month || 1) - 1, day || 1, 12);
}

function toIso(date: Date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

export function formatViDate(iso: string) {
  const date = parseIso(iso);
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${DAY_NAMES[date.getDay()]}, ${day}/${month}/${date.getFullYear()}`;
}

function shiftSession(iso: string, weekdays: number[], step: number) {
  const date = parseIso(iso);
  if (!weekdays.length) {
    date.setDate(date.getDate() + step);
    return toIso(date);
  }
  for (let hop = 0; hop < 21; hop += 1) {
    date.setDate(date.getDate() + (step > 0 ? 1 : -1));
    const weekday = date.getDay() === 0 ? 7 : date.getDay();
    if (weekdays.includes(weekday)) return toIso(date);
  }
  return iso;
}

function scheduleLabel(sessions: ClassSession[]) {
  if (!sessions.length) return "Chưa có ca học";
  return [...sessions]
    .sort((a, b) => a.weekday - b.weekday)
    .map((session) => {
      const day = WEEKDAYS.find((item) => item.id === session.weekday);
      return `${day?.short ?? ""} ${session.start}–${session.end}`;
    })
    .join(" · ");
}

function parseRoster(text: string) {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const matched = line.match(/^(.*?)(?:\s*[-–—|]\s*|\t+)(\d[\d\s.]{7,})$/);
      if (matched) return { name: matched[1].trim(), phone: matched[2].replace(/\D/g, ""), note: "" };
      return { name: line, phone: "", note: "" };
    })
    .filter((row) => row.name);
}

export function ClassroomBoard({
  classes,
  students,
  attendance,
  showGuide,
  onDismissGuide,
  onDismissStudentGuide,
  showStudentGuide,
  onSaveClass,
  onDeleteClass,
  onAddStudents,
  onSaveStudent,
  onDeleteStudent,
  onStatus,
  onMarkAll,
}: {
  classes: ClassRoom[];
  students: StoredStudent[];
  attendance: Record<string, TodayStatus>;
  showGuide: boolean;
  showStudentGuide: boolean;
  onDismissGuide: () => void;
  onDismissStudentGuide: () => void;
  onSaveClass: (room: ClassRoom) => void;
  onDeleteClass: (classId: string) => void;
  onAddStudents: (classId: string, rows: { name: string; phone: string; note?: string }[]) => void;
  onSaveStudent: (student: StoredStudent) => void;
  onDeleteStudent: (classId: string, studentId: string) => void;
  onStatus: (classId: string, studentId: string, date: string, status: TodayStatus) => void;
  onMarkAll: (classId: string, date: string, studentIds: string[]) => void;
}) {
  const [view, setView] = useState<"week" | "list">("week");
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const open = classes.find((item) => item.id === openId) ?? null;

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex rounded-lg border border-[#E2E8F0] bg-white p-1">
          <ViewButton active={view === "week"} onClick={() => setView("week")}>
            Thời khóa biểu (T2 - CN)
          </ViewButton>
          <ViewButton active={view === "list"} onClick={() => setView("list")}>
            Danh sách lớp
          </ViewButton>
        </div>
        <button type="button" onClick={() => setCreating(true)} className="h-10 rounded-lg bg-[#2563EB] px-3 text-sm font-semibold text-white hover:bg-[#1D4ED8]">
          + Thêm lớp & Ca học
        </button>
      </div>

      {showGuide && !open ? (
        <GuideCard
          title="Bắt đầu từ lớp đầu tiên"
          body="Bấm + Thêm lớp & Ca học. Nhập tên lớp, môn, đơn giá và chọn các thứ trong tuần."
          onDismiss={onDismissGuide}
        />
      ) : null}

      {open ? (
        <ClassDetail
          room={open}
          students={students.filter((item) => item.classId === open.id)}
          attendance={attendance}
          showStudentGuide={showStudentGuide}
          onDismissStudentGuide={onDismissStudentGuide}
          onBack={() => setOpenId(null)}
          onSaveClass={onSaveClass}
          onDeleteClass={(classId) => {
            onDeleteClass(classId);
            setOpenId(null);
          }}
          onAddStudents={onAddStudents}
          onSaveStudent={onSaveStudent}
          onDeleteStudent={onDeleteStudent}
          onStatus={onStatus}
          onMarkAll={onMarkAll}
        />
      ) : view === "week" ? (
        <WeekBoard classes={classes} onOpen={setOpenId} />
      ) : (
        <ClassList classes={classes} onOpen={setOpenId} />
      )}

      {creating ? (
        <ClassFormModal
          title="+ Thêm lớp & Ca học"
          onClose={() => setCreating(false)}
          onSave={(room) => {
            onSaveClass(room);
            setCreating(false);
            setOpenId(room.id);
          }}
        />
      ) : null}
    </section>
  );
}

function ViewButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="h-9 rounded-md px-3 text-xs font-semibold sm:text-sm"
      style={active ? { backgroundColor: "#0F172A", color: "#FFFFFF" } : { color: "#475569" }}
    >
      {children}
    </button>
  );
}

function WeekBoard({ classes, onOpen }: { classes: ClassRoom[]; onOpen: (id: string) => void }) {
  const bounds = useMemo(() => {
    const minutes = classes.flatMap((room) => room.sessions.flatMap((session) => [clock(session.start), clock(session.end)]));
    const earliest = minutes.length ? Math.min(...minutes) : 16 * 60;
    const latest = minutes.length ? Math.max(...minutes) : 20 * 60;
    return {
      start: Math.max(6, Math.floor((earliest - 30) / 60)),
      end: Math.min(23, Math.ceil((latest + 30) / 60)),
    };
  }, [classes]);
  const hours = Array.from({ length: Math.max(1, bounds.end - bounds.start) }, (_, index) => bounds.start + index);
  const hourPx = 52;

  return (
    <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white">
      <div className="grid min-w-[760px] grid-cols-[52px_repeat(7,minmax(96px,1fr))]">
        <div />
        {WEEKDAYS.map((day) => (
          <p key={day.id} className="border-b border-l border-[#E2E8F0] px-2 py-2 text-center text-xs font-semibold">
            {day.label}
          </p>
        ))}
        <div className="relative" style={{ height: hours.length * hourPx }}>
          {hours.map((hour) => (
            <p key={hour} className="absolute right-1 text-[10px] text-[#94A3B8]" style={{ top: (hour - bounds.start) * hourPx - 6 }}>
              {String(hour).padStart(2, "0")}:00
            </p>
          ))}
        </div>
        {WEEKDAYS.map((day) => (
          <div key={day.id} className="relative border-l border-[#E2E8F0]" style={{ height: hours.length * hourPx }}>
            {hours.map((hour) => (
              <div key={hour} className="border-t border-[#F1F5F9]" style={{ height: hourPx }} />
            ))}
            {classes.flatMap((room, roomIndex) =>
              room.sessions
                .filter((session) => session.weekday === day.id)
                .map((session) => {
                  const top = ((clock(session.start) - bounds.start * 60) / 60) * hourPx;
                  const height = Math.max(36, ((clock(session.end) - clock(session.start)) / 60) * hourPx);
                  const navy = roomIndex % 2 === 0;
                  return (
                    <button
                      key={`${room.id}-${session.weekday}`}
                      type="button"
                      onClick={() => onOpen(room.id)}
                      className="absolute inset-x-1 overflow-hidden rounded-lg px-2 py-1 text-left text-white"
                      style={{ top, height, backgroundColor: navy ? "#1E3A8A" : "#2563EB" }}
                    >
                      <p className="truncate text-xs font-semibold">{room.name}</p>
                      <p className="truncate text-[10px] text-white/80">
                        {session.start}–{session.end}
                      </p>
                    </button>
                  );
                }),
            )}
          </div>
        ))}
      </div>
      {classes.length === 0 ? <p className="border-t border-[#E2E8F0] px-3 py-6 text-center text-sm text-[#64748B]">Tuần này chưa có ca học.</p> : null}
    </div>
  );
}

function clock(value: string) {
  const [hour, minute] = value.split(":").map(Number);
  return (hour || 0) * 60 + (minute || 0);
}

function ClassList({ classes, onOpen }: { classes: ClassRoom[]; onOpen: (id: string) => void }) {
  if (!classes.length) {
    return <p className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-8 text-center text-sm text-[#64748B]">Chưa có lớp nào.</p>;
  }
  return (
    <ul className="space-y-2">
      {classes.map((room) => (
        <li key={room.id}>
          <button type="button" onClick={() => onOpen(room.id)} className="w-full rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 text-left hover:border-[#2563EB]">
            <p className="font-semibold">{room.name}</p>
            <p className="mt-1 text-xs text-[#64748B]">
              {room.subject} · {formatVnd(room.fee)}/buổi · {scheduleLabel(room.sessions)}
            </p>
          </button>
        </li>
      ))}
    </ul>
  );
}

function ClassDetail({
  room,
  students,
  attendance,
  showStudentGuide,
  onDismissStudentGuide,
  onBack,
  onSaveClass,
  onDeleteClass,
  onAddStudents,
  onSaveStudent,
  onDeleteStudent,
  onStatus,
  onMarkAll,
}: {
  room: ClassRoom;
  students: StoredStudent[];
  attendance: Record<string, TodayStatus>;
  showStudentGuide: boolean;
  onDismissStudentGuide: () => void;
  onBack: () => void;
  onSaveClass: (room: ClassRoom) => void;
  onDeleteClass: (classId: string) => void;
  onAddStudents: (classId: string, rows: { name: string; phone: string; note?: string }[]) => void;
  onSaveStudent: (student: StoredStudent) => void;
  onDeleteStudent: (classId: string, studentId: string) => void;
  onStatus: (classId: string, studentId: string, date: string, status: TodayStatus) => void;
  onMarkAll: (classId: string, date: string, studentIds: string[]) => void;
}) {
  const [tab, setTab] = useState<"roll" | "roster" | "settings">("roll");
  return (
    <div className="space-y-3">
      <button type="button" onClick={onBack} className="text-sm font-semibold text-[#2563EB]">
        ← Thời khóa biểu
      </button>
      <div>
        <h2 className="font-heading text-lg font-bold">{room.name}</h2>
        <p className="text-sm text-[#64748B]">{scheduleLabel(room.sessions)}</p>
      </div>
      <div className="flex gap-1 overflow-x-auto">
        {(
          [
            ["roll", "Điểm danh"],
            ["roster", "Danh sách học sinh"],
            ["settings", "Cài đặt lớp"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className="h-9 shrink-0 rounded-lg px-3 text-sm font-semibold"
            style={tab === id ? { backgroundColor: "#0F172A", color: "#FFFFFF" } : { backgroundColor: "#FFFFFF", color: "#475569", boxShadow: "inset 0 0 0 1px #E2E8F0" }}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "roll" ? (
        <RollTab room={room} students={students} attendance={attendance} onStatus={onStatus} onMarkAll={onMarkAll} onAdd={() => setTab("roster")} />
      ) : null}
      {tab === "roster" ? (
        <RosterTab
          room={room}
          students={students}
          showGuide={showStudentGuide && students.length === 0}
          onDismissGuide={onDismissStudentGuide}
          onAddStudents={onAddStudents}
          onSaveStudent={onSaveStudent}
          onDeleteStudent={onDeleteStudent}
        />
      ) : null}
      {tab === "settings" ? <SettingsTab room={room} onSaveClass={onSaveClass} onDeleteClass={onDeleteClass} /> : null}
    </div>
  );
}

function RollTab({
  room,
  students,
  attendance,
  onStatus,
  onMarkAll,
  onAdd,
}: {
  room: ClassRoom;
  students: StoredStudent[];
  attendance: Record<string, TodayStatus>;
  onStatus: (classId: string, studentId: string, date: string, status: TodayStatus) => void;
  onMarkAll: (classId: string, date: string, studentIds: string[]) => void;
  onAdd: () => void;
}) {
  const weekdays = room.sessions.map((session) => session.weekday);
  const [date, setDate] = useState(() => localISODate());
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const rows = students.filter((student) => `${student.name} ${student.phone}`.toLowerCase().includes(needle));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="min-w-[12rem] font-heading text-sm font-bold">{formatViDate(date)}</p>
        <button type="button" onClick={() => setDate(shiftSession(date, weekdays, -1))} className="h-9 rounded-lg border border-[#E2E8F0] bg-white px-2 text-xs font-semibold">
          &lt; Buổi trước
        </button>
        <button type="button" onClick={() => setDate(localISODate())} className="h-9 rounded-lg border border-[#E2E8F0] bg-white px-2 text-xs font-semibold">
          Hôm nay
        </button>
        <button type="button" onClick={() => setDate(shiftSession(date, weekdays, 1))} className="h-9 rounded-lg border border-[#E2E8F0] bg-white px-2 text-xs font-semibold">
          Buổi sau &gt;
        </button>
        <button type="button" onClick={onAdd} className="h-9 rounded-lg border border-[#E2E8F0] bg-white px-2 text-xs font-semibold">
          + Thêm học sinh
        </button>
        <button
          type="button"
          onClick={() => onMarkAll(room.id, date, students.map((student) => student.id))}
          className="h-9 rounded-lg bg-[#2563EB] px-3 text-xs font-semibold text-white"
        >
          Điểm danh Có mặt cả lớp
        </button>
      </div>
      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Tìm tên hoặc SĐT"
        className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm"
      />
      <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white">
        <table className="w-full min-w-[720px] border-collapse text-left text-sm">
          <thead className="border-b border-[#E2E8F0] text-xs text-[#64748B]">
            <tr className="h-11">
              <th className="px-3 font-medium">STT</th>
              <th className="px-3 font-medium">Học sinh</th>
              <th className="px-3 font-medium">Đã học / Nghỉ phép</th>
              <th className="px-3 font-medium">Hôm nay</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-3 py-6 text-[#64748B]">
                  Lớp chưa có học sinh. Bấm + Thêm học sinh.
                </td>
              </tr>
            ) : (
              rows.map((student, index) => {
                const status = readStatus(attendance, room.id, student.id, date);
                const totals = countMarks(sessionMarks(attendance, room.id, student.id));
                return (
                  <tr key={student.id} className="border-b border-[#E2E8F0] last:border-0">
                    <td className="px-3 py-2 text-[#64748B]">{index + 1}</td>
                    <td className="px-3 py-2">
                      <p className="font-medium">{student.name}</p>
                      <p className="text-[11px] text-[#64748B]">{student.phone || "Chưa có SĐT"}</p>
                    </td>
                    <td className="px-3 py-2">
                      {totals.attended} / {totals.excused}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex gap-1">
                        {statuses.map((item) => {
                          const active = status === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => onStatus(room.id, student.id, date, item.id)}
                              className="h-7 rounded-md border px-2 text-[11px] font-semibold"
                              style={active ? { backgroundColor: item.active, borderColor: item.active, color: item.text } : { borderColor: "#E2E8F0", backgroundColor: "#FFFFFF" }}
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
    </div>
  );
}

function RosterTab({
  room,
  students,
  showGuide,
  onDismissGuide,
  onAddStudents,
  onSaveStudent,
  onDeleteStudent,
}: {
  room: ClassRoom;
  students: StoredStudent[];
  showGuide: boolean;
  onDismissGuide: () => void;
  onAddStudents: (classId: string, rows: { name: string; phone: string; note?: string }[]) => void;
  onSaveStudent: (student: StoredStudent) => void;
  onDeleteStudent: (classId: string, studentId: string) => void;
}) {
  const [mode, setMode] = useState<"list" | "paste">("list");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [paste, setPaste] = useState("");
  const [editing, setEditing] = useState<string | null>(null);

  return (
    <div className="space-y-3">
      {showGuide ? <GuideCard title="Thêm học sinh vào lớp" body="Bấm ô Họ tên bên dưới, hoặc mở Dán nhanh danh sách để dán cả lớp từ Excel hoặc Zalo." onDismiss={onDismissGuide} /> : null}
      <div className="flex gap-1">
        <button type="button" onClick={() => setMode("list")} className="h-9 rounded-lg px-3 text-sm font-semibold" style={mode === "list" ? { backgroundColor: "#EFF6FF", color: "#1E3A8A" } : { color: "#64748B" }}>
          Từng em
        </button>
        <button type="button" onClick={() => setMode("paste")} className="h-9 rounded-lg px-3 text-sm font-semibold" style={mode === "paste" ? { backgroundColor: "#EFF6FF", color: "#1E3A8A" } : { color: "#64748B" }}>
          Dán nhanh danh sách
        </button>
      </div>
      {mode === "paste" ? (
        <form
          className="space-y-2 rounded-xl border border-[#E2E8F0] bg-white p-3"
          onSubmit={(event) => {
            event.preventDefault();
            const rows = parseRoster(paste);
            if (!rows.length) return;
            onAddStudents(room.id, rows);
            setPaste("");
            setMode("list");
          }}
        >
          <textarea
            value={paste}
            onChange={(event) => setPaste(event.target.value)}
            rows={6}
            placeholder={"Nguyễn Văn A - 0901234567\nTrần Thị B - 0912345678"}
            className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm"
          />
          <button type="submit" className="h-10 rounded-lg bg-[#2563EB] px-3 text-sm font-semibold text-white">
            Thêm cả danh sách
          </button>
        </form>
      ) : (
        <form
          className="grid gap-2 rounded-xl border border-[#E2E8F0] bg-white p-3 sm:grid-cols-[1fr_10rem_1fr_auto]"
          onSubmit={(event) => {
            event.preventDefault();
            const nextName = name.trim();
            if (!nextName) return;
            onAddStudents(room.id, [{ name: nextName, phone: phone.replace(/\D/g, ""), note: note.trim() }]);
            setName("");
            setPhone("");
            setNote("");
          }}
        >
          <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Họ tên" className="h-10 rounded-lg border border-[#E2E8F0] px-3 text-sm" />
          <input value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="SĐT phụ huynh" className="h-10 rounded-lg border border-[#E2E8F0] px-3 text-sm" />
          <input value={note} onChange={(event) => setNote(event.target.value)} placeholder="Ghi chú / ưu đãi" className="h-10 rounded-lg border border-[#E2E8F0] px-3 text-sm" />
          <button type="submit" className="h-10 rounded-lg bg-[#2563EB] px-3 text-sm font-semibold text-white">
            + Thêm học sinh
          </button>
        </form>
      )}
      <ul className="divide-y divide-[#E2E8F0] overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        {students.length === 0 ? <li className="px-3 py-6 text-sm text-[#64748B]">Chưa có học sinh.</li> : null}
        {students.map((student) =>
          editing === student.id ? (
            <li key={student.id} className="p-3">
              <StudentEdit
                student={student}
                onCancel={() => setEditing(null)}
                onSave={(next) => {
                  onSaveStudent(next);
                  setEditing(null);
                }}
              />
            </li>
          ) : (
            <li key={student.id} className="flex items-center gap-2 px-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{student.name}</p>
                <p className="truncate text-xs text-[#64748B]">
                  {student.phone || "Chưa có SĐT"}
                  {student.note ? ` · ${student.note}` : ""}
                </p>
              </div>
              <button type="button" onClick={() => setEditing(student.id)} className="h-8 rounded-lg border border-[#E2E8F0] px-2 text-xs font-semibold">
                Sửa
              </button>
              <button type="button" onClick={() => onDeleteStudent(room.id, student.id)} className="h-8 rounded-lg border border-[#FECACA] px-2 text-xs font-semibold text-[#B91C1C]">
                Xóa
              </button>
            </li>
          ),
        )}
      </ul>
    </div>
  );
}

function StudentEdit({ student, onSave, onCancel }: { student: StoredStudent; onSave: (student: StoredStudent) => void; onCancel: () => void }) {
  const [name, setName] = useState(student.name);
  const [phone, setPhone] = useState(student.phone);
  const [note, setNote] = useState(student.note ?? "");
  return (
    <form
      className="grid gap-2 sm:grid-cols-[1fr_10rem_1fr_auto_auto]"
      onSubmit={(event) => {
        event.preventDefault();
        if (!name.trim()) return;
        onSave({ ...student, name: name.trim(), phone: phone.replace(/\D/g, ""), note: note.trim() });
      }}
    >
      <input value={name} onChange={(event) => setName(event.target.value)} className="h-10 rounded-lg border border-[#E2E8F0] px-3 text-sm" />
      <input value={phone} onChange={(event) => setPhone(event.target.value)} className="h-10 rounded-lg border border-[#E2E8F0] px-3 text-sm" />
      <input value={note} onChange={(event) => setNote(event.target.value)} placeholder="Ghi chú / ưu đãi" className="h-10 rounded-lg border border-[#E2E8F0] px-3 text-sm" />
      <button type="submit" className="h-10 rounded-lg bg-[#2563EB] px-3 text-sm font-semibold text-white">
        Lưu
      </button>
      <button type="button" onClick={onCancel} className="h-10 rounded-lg border border-[#E2E8F0] px-3 text-sm font-semibold">
        Hủy
      </button>
    </form>
  );
}

function SettingsTab({ room, onSaveClass, onDeleteClass }: { room: ClassRoom; onSaveClass: (room: ClassRoom) => void; onDeleteClass: (classId: string) => void }) {
  return (
    <ClassFields
      initial={room}
      submitLabel="Lưu cài đặt lớp"
      onSubmit={onSaveClass}
      extra={
        <button
          type="button"
          onClick={() => {
            if (window.confirm(`Xóa lớp ${room.name}? Học sinh và điểm danh của lớp này cũng bị xóa.`)) onDeleteClass(room.id);
          }}
          className="h-10 rounded-lg border border-[#FECACA] px-3 text-sm font-semibold text-[#B91C1C]"
        >
          Xóa lớp
        </button>
      }
    />
  );
}

function ClassFormModal({ title, onClose, onSave }: { title: string; onClose: () => void; onSave: (room: ClassRoom) => void }) {
  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-[#0F172A]/40 p-4 sm:items-center">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-4">
        <div className="mb-3 flex items-center justify-between">
          <p className="font-heading text-lg font-bold">{title}</p>
          <button type="button" onClick={onClose} className="text-sm text-[#64748B]">
            Đóng
          </button>
        </div>
        <ClassFields
          submitLabel="Tạo lớp"
          onSubmit={(room) => onSave({ ...room, id: `c${Date.now().toString(36)}` })}
        />
      </div>
    </div>
  );
}

function ClassFields({
  initial,
  submitLabel,
  onSubmit,
  extra,
}: {
  initial?: ClassRoom;
  submitLabel: string;
  onSubmit: (room: ClassRoom) => void;
  extra?: ReactNode;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [subject, setSubject] = useState(initial?.subject ?? "Toán");
  const [fee, setFee] = useState(initial?.fee ?? 150000);
  const [draft, setDraft] = useState<DraftSession[]>(() => sessionsFrom(initial));

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        const nextName = name.trim();
        if (!nextName) return;
        onSubmit({
          id: initial?.id ?? "",
          name: nextName,
          subject,
          fee,
          sessions: toSessions(draft),
          plannedSessions: initial?.plannedSessions ?? 8,
          packageSize: initial?.packageSize ?? 8,
        });
      }}
    >
      <label className="block text-xs font-medium text-[#475569]">
        Tên lớp
        <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Toán 12A1" className="mt-1 h-10 w-full rounded-lg border border-[#E2E8F0] px-3 text-sm" />
      </label>
      <label className="block text-xs font-medium text-[#475569]">
        Môn học
        <input value={subject} onChange={(event) => setSubject(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[#E2E8F0] px-3 text-sm" />
      </label>
      <label className="block text-xs font-medium text-[#475569]">
        Đơn giá mỗi buổi (VNĐ)
        <input
          value={formatFeeInput(fee)}
          onChange={(event) => setFee(parseFee(event.target.value))}
          inputMode="numeric"
          className="mt-1 h-10 w-full rounded-lg border border-[#E2E8F0] px-3 text-sm"
        />
      </label>
      <div className="space-y-2">
        <p className="text-xs font-medium text-[#475569]">Ca học trong tuần</p>
        {WEEKDAYS.map((day, index) => (
          <div key={day.id} className="flex flex-wrap items-center gap-2">
            <label className="flex w-24 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={draft[index].enabled}
                onChange={(event) => setDraft(draft.map((item, itemIndex) => (itemIndex === index ? { ...item, enabled: event.target.checked } : item)))}
              />
              {day.label}
            </label>
            <input
              type="time"
              value={draft[index].start}
              disabled={!draft[index].enabled}
              onChange={(event) => setDraft(draft.map((item, itemIndex) => (itemIndex === index ? { ...item, start: event.target.value } : item)))}
              className="h-9 rounded-lg border border-[#E2E8F0] px-2 text-sm disabled:opacity-40"
            />
            <span className="text-xs text-[#94A3B8]">–</span>
            <input
              type="time"
              value={draft[index].end}
              disabled={!draft[index].enabled}
              onChange={(event) => setDraft(draft.map((item, itemIndex) => (itemIndex === index ? { ...item, end: event.target.value } : item)))}
              className="h-9 rounded-lg border border-[#E2E8F0] px-2 text-sm disabled:opacity-40"
            />
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="h-10 rounded-lg bg-[#2563EB] px-3 text-sm font-semibold text-white">
          {submitLabel}
        </button>
        {extra}
      </div>
    </form>
  );
}
