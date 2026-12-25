"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  Clock,
  Lock,
  MoreVertical,
  Pencil,
  Plus,
  Search,
  Trash2,
  Unlock,
  UserPlus,
  X,
} from "lucide-react";
import {
  countMarks,
  localISODate,
  parseAttendanceKey,
  readStatus,
  sessionMarks,
  type ClassRoom,
  type ClassSession,
  type PaymentRecord,
  type StoredStudent,
} from "@/lib/classStore";
import { tuitionPeriodMatches, type BillingMode, type TodayStatus } from "@/lib/billing";

const WEEKDAYS = [
  { id: 1, label: "Thứ 2", short: "T2" },
  { id: 2, label: "Thứ 3", short: "T3" },
  { id: 3, label: "Thứ 4", short: "T4" },
  { id: 4, label: "Thứ 5", short: "T5" },
  { id: 5, label: "Thứ 6", short: "T6" },
  { id: 6, label: "Thứ 7", short: "T7" },
  { id: 7, label: "Chủ nhật", short: "CN" },
];

const PERIODS = [
  { id: "morning", label: "Sáng" },
  { id: "afternoon", label: "Chiều" },
  { id: "evening", label: "Tối" },
] as const;

type PeriodId = (typeof PERIODS)[number]["id"];

const GRID_HOURS = [
  "06", "07", "08", "09", "10", "11",
  "12", "13", "14", "15", "16", "17",
  "18", "19", "20", "21", "22", "23",
];
const GRID_MINUTES = ["00", "05", "10", "15", "20", "25", "30", "35", "40", "45", "50", "55"];

const DAY_NAMES = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
const SHORT_DAY_NAMES = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

const CLASS_ACCENTS = ["#2563EB", "#0891B2", "#4F46E5", "#059669", "#7C3AED", "#EA580C"] as const;

const statuses: { id: TodayStatus; label: string; active: string; text: string }[] = [
  { id: "present", label: "Có mặt", active: "#15803D", text: "#FFFFFF" },
  { id: "absent", label: "Nghỉ", active: "#B91C1C", text: "#FFFFFF" },
];

type TimeSlot = { start: string; end: string };

function minutesToTime(totalMinutes: number) {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMinutes));
  const hour = Math.floor(clamped / 60);
  const minute = clamped % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function addMinutes(time: string, delta: number) {
  return minutesToTime(clock(time) + delta);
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
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatShortDate(iso: string) {
  const [, month, day] = iso.split("-");
  return `${day}/${month}`;
}

function getWeekDays(weekOffset: number) {
  const todayIso = localISODate();
  const base = parseIso(todayIso);
  const currentWeekday = base.getDay() === 0 ? 7 : base.getDay();
  const monday = new Date(base);
  monday.setDate(base.getDate() - (currentWeekday - 1) + weekOffset * 7);

  return WEEKDAYS.map((day, index) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + index);
    const iso = toIso(date);
    return {
      ...day,
      iso,
      shortDate: formatShortDate(iso),
      isToday: iso === todayIso,
      isWeekend: day.id === 6 || day.id === 7,
    };
  });
}

export function formatViDate(iso: string) {
  const date = parseIso(iso);
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${DAY_NAMES[date.getDay()]}, ${day}/${month}/${date.getFullYear()}`;
}

function weekdayOf(iso: string) {
  const day = parseIso(iso).getDay();
  return day === 0 ? 7 : day;
}

function normalizeWeekdays(weekdays: number[]) {
  return [...new Set(weekdays.filter((day) => day >= 1 && day <= 7))].sort((a, b) => a - b);
}

function phoneTelHref(phone: string) {
  return phone.replace(/[^\d+]/g, "");
}

function formatWeekdayList(weekdays: number[]) {
  return normalizeWeekdays(weekdays)
    .map((id) => WEEKDAYS.find((day) => day.id === id)?.short ?? "")
    .filter(Boolean)
    .join(", ");
}

function formatShortDayDate(iso: string) {
  const date = parseIso(iso);
  return `${SHORT_DAY_NAMES[date.getDay()]} · ${formatShortDate(iso)}`;
}

function formatMonthYear(iso: string) {
  const [year, month] = iso.split("-");
  return `${month}/${year}`;
}

function countPaidInMonth(payments: PaymentRecord[], classId: string, iso: string) {
  return payments.filter(
    (item) => item.classId === classId && item.status === "paid" && tuitionPeriodMatches(iso, item.billingPeriod),
  ).length;
}

function resolveDefaultDate(todayIso: string, weekdays: number[]) {
  const valid = normalizeWeekdays(weekdays);
  if (!valid.length) return todayIso;
  if (valid.includes(weekdayOf(todayIso))) return todayIso;
  return shiftSession(todayIso, valid, -1);
}

function buildSessionStrip(
  anchorIso: string,
  weekdays: number[],
  markedDates: Set<string>,
  selectedIso: string,
) {
  const valid = normalizeWeekdays(weekdays);
  const items = new Set<string>();

  if (valid.length > 0) {
    const prev1 = shiftSession(anchorIso, valid, -1);
    const prev2 = shiftSession(prev1, valid, -1);
    const next1 = shiftSession(anchorIso, valid, 1);
    const next2 = shiftSession(next1, valid, 1);
    items.add(prev2);
    items.add(prev1);
    if (valid.includes(weekdayOf(anchorIso))) items.add(anchorIso);
    items.add(next1);
    items.add(next2);
  } else {
    const recentMarked = [...markedDates].sort((a, b) => b.localeCompare(a)).slice(0, 4);
    for (const iso of recentMarked) items.add(iso);
  }

  items.add(selectedIso);

  const sortedBase = [...items].sort();
  if (valid.length > 0 && sortedBase.length > 0) {
    const minIso = sortedBase[0];
    const maxIso = sortedBase[sortedBase.length - 1];
    for (const iso of markedDates) {
      if (!valid.includes(weekdayOf(iso)) && iso >= minIso && iso <= maxIso) {
        items.add(iso);
      }
    }
  }

  return [...items].sort();
}

function shiftSession(iso: string, weekdays: number[], step: number) {
  const valid = normalizeWeekdays(weekdays);
  const date = parseIso(iso);
  if (!valid.length) {
    date.setDate(date.getDate() + step);
    return toIso(date);
  }
  for (let hop = 0; hop < 21; hop += 1) {
    date.setDate(date.getDate() + (step > 0 ? 1 : -1));
    const weekday = date.getDay() === 0 ? 7 : date.getDay();
    if (valid.includes(weekday)) return toIso(date);
  }
  return iso;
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
  payments = [],
  onSaveClass,
  onDeleteClass,
  onAddStudents,
  onSaveStudent,
  onDeleteStudent,
  onStatus,
  onClearStatus,
  onClearSession,
  onMarkAll,
  embedded = false,
  focusDate,
  onSelectClass,
}: {
  classes: ClassRoom[];
  students: StoredStudent[];
  attendance: Record<string, TodayStatus>;
  payments?: PaymentRecord[];
  onSaveClass: (room: ClassRoom) => void;
  onDeleteClass?: (classId: string) => void;
  onAddStudents: (classId: string, rows: { name: string; phone: string; note?: string }[]) => void;
  onSaveStudent: (student: StoredStudent) => void;
  onDeleteStudent: (classId: string, studentId: string) => void;
  onStatus: (classId: string, studentId: string, date: string, status: TodayStatus) => void;
  onClearStatus?: (classId: string, studentId: string, date: string) => void;
  onClearSession?: (classId: string, date: string) => { ok: boolean; removed: number } | void;
  onMarkAll?: (classId: string, date: string, studentIds: string[]) => void;
  embedded?: boolean;
  focusDate?: string;
  onSelectClass?: (classId: string, dateIso?: string) => void;
}) {
  const [quickCreate, setQuickCreate] = useState<{ weekday?: number; slot?: TimeSlot } | null>(null);
  const [editingRoom, setEditingRoom] = useState<ClassRoom | null>(null);
  const [weekOffset, setWeekOffset] = useState(0);

  const embeddedRoom = embedded ? classes[0] : null;
  const weekDays = useMemo(() => getWeekDays(weekOffset), [weekOffset]);
  const weekRangeLabel = `${weekDays[0].shortDate} – ${weekDays[6].shortDate}`;

  const unscheduledRooms = useMemo(
    () =>
      classes
        .map((room, roomIndex) => ({
          room,
          roomIndex,
          count: students.filter((student) => student.classId === room.id).length,
        }))
        .filter(({ room }) => room.sessions.length === 0),
    [classes, students],
  );

  if (embeddedRoom) {
    return (
      <ClassHome
        room={embeddedRoom}
        students={students.filter((item) => item.classId === embeddedRoom.id)}
        attendance={attendance}
        payments={payments}
        focusDate={focusDate}
        onAddStudents={onAddStudents}
        onSaveStudent={onSaveStudent}
        onDeleteStudent={onDeleteStudent}
        onStatus={onStatus}
        onClearStatus={onClearStatus}
        onClearSession={onClearSession}
        onMarkAll={onMarkAll}
      />
    );
  }

  function handleDeleteRoom(classId: string) {
    onDeleteClass?.(classId);
    setEditingRoom(null);
  }

  return (
    <section>
      <div className="overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] px-4 py-4 sm:px-5">
          <h2 className="font-heading text-lg font-extrabold tracking-tight text-[#0F172A]">Lịch dạy</h2>

          <div className="flex flex-wrap items-center gap-2">
            {weekOffset !== 0 ? (
              <button
                type="button"
                onClick={() => setWeekOffset(0)}
                className="h-10 cursor-pointer rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#2563EB] transition hover:border-[#2563EB] hover:bg-[#EFF6FF]"
              >
                Hôm nay
              </button>
            ) : null}

            <div className="inline-flex h-10 items-center rounded-xl border border-[#CBD5E1] bg-white p-0.5">
              <button
                type="button"
                aria-label="Tuần trước"
                onClick={() => setWeekOffset((value) => value - 1)}
                className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Về tuần hiện tại"
                onClick={() => setWeekOffset(0)}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] sm:text-sm"
              >
                <Calendar className="h-3.5 w-3.5 text-[#2563EB]" />
                <span className="tabular-nums">{weekRangeLabel}</span>
              </button>
              <button
                type="button"
                aria-label="Tuần sau"
                onClick={() => setWeekOffset((value) => value + 1)}
                className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setQuickCreate({})}
              className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 text-sm font-semibold text-white transition hover:bg-[#1D4ED8]"
            >
              <Plus className="h-4 w-4" />
              <span>Tạo lớp mới</span>
            </button>
          </div>
        </div>

        {unscheduledRooms.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 border-b border-[#E2E8F0] bg-[#FFFBEB]/60 px-4 py-2.5 sm:px-5">
            <span className="text-xs font-bold text-[#B45309]">Chưa xếp lịch:</span>
            {unscheduledRooms.map(({ room, roomIndex, count }) => {
              const accent = CLASS_ACCENTS[roomIndex % CLASS_ACCENTS.length];
              return (
                <div
                  key={room.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectClass?.(room.id)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onSelectClass?.(room.id);
                    }
                  }}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white py-1 pr-1.5 pl-2.5 text-xs shadow-2xs transition hover:border-[#2563EB]"
                >
                  <span className="h-3.5 w-1 shrink-0 rounded-full" style={{ backgroundColor: accent }} />
                  <span className="font-heading font-extrabold text-[#0F172A]">{room.name}</span>
                  <span className="text-[11px] font-medium text-[#64748B] tabular-nums">· {count} HS</span>
                  <button
                    type="button"
                    title={`Sửa lớp ${room.name}`}
                    aria-label={`Sửa lớp ${room.name}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      setEditingRoom(room);
                    }}
                    className="grid h-6 w-6 cursor-pointer place-items-center rounded-lg text-[#64748B] transition hover:bg-[#EFF6FF] hover:text-[#2563EB]"
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>
        ) : null}

        <WeekBoard
          classes={classes}
          students={students}
          attendance={attendance}
          weekDays={weekDays}
          onSelect={onSelectClass}
          onEdit={(room) => setEditingRoom(room)}
        />
      </div>

      {quickCreate ? (
        <ClassFormModal
          title="Tạo lớp mới"
          defaultWeekday={quickCreate.weekday}
          defaultSlot={quickCreate.slot}
          existingClasses={classes}
          onClose={() => setQuickCreate(null)}
          onSave={(room) => {
            onSaveClass(room);
            setQuickCreate(null);
            onSelectClass?.(room.id);
          }}
        />
      ) : null}

      {editingRoom ? (
        <ClassFormModal
          title={`Sửa lớp ${editingRoom.name}`}
          room={editingRoom}
          existingClasses={classes}
          onClose={() => setEditingRoom(null)}
          onSave={(room) => {
            onSaveClass(room);
            setEditingRoom(null);
          }}
          onDelete={handleDeleteRoom}
        />
      ) : null}
    </section>
  );
}

function sessionRollSummary(
  roomId: string,
  dateIso: string,
  roster: StoredStudent[],
  attendance: Record<string, TodayStatus>,
) {
  let present = 0;
  let absent = 0;
  let marked = 0;
  for (const student of roster) {
    const status = readStatus(attendance, roomId, student.id, dateIso);
    if (status === "present") {
      present += 1;
      marked += 1;
    } else if (status === "absent") {
      absent += 1;
      marked += 1;
    }
  }
  return { total: roster.length, present, absent, marked };
}


function periodFor(session: Pick<ClassSession, "start" | "end">): PeriodId {
  const startMins = clock(session.start);
  const endMins = clock(session.end);
  const midMins = endMins > startMins ? (startMins + endMins) / 2 : startMins;
  if (midMins < 12 * 60) return "morning";
  if (midMins <= 17 * 60 + 30) return "afternoon";
  return "evening";
}

function WeekBoard({
  classes,
  students,
  attendance,
  weekDays,
  onSelect,
  onEdit,
}: {
  classes: ClassRoom[];
  students: StoredStudent[];
  attendance: Record<string, TodayStatus>;
  weekDays: ReturnType<typeof getWeekDays>;
  onSelect?: (classId: string, dateIso?: string) => void;
  onEdit?: (room: ClassRoom) => void;
}) {
  const todayDay = weekDays.find((day) => day.isToday)?.id ?? 1;
  const [mobileDay, setMobileDay] = useState<number>(todayDay);

  const visiblePeriods = useMemo(() => {
    const used = new Set<PeriodId>();
    for (const room of classes) {
      for (const session of room.sessions) {
        used.add(periodFor(session));
      }
    }
    return PERIODS.filter((period) => used.has(period.id));
  }, [classes]);

  const activeMobileDay = weekDays.find((day) => day.id === mobileDay) ?? weekDays[0];
  const mobileSessions = classes
    .flatMap((room, roomIndex) =>
      room.sessions
        .filter((session) => session.weekday === activeMobileDay.id)
        .map((session) => ({ room, roomIndex, session })),
    )
    .sort((a, b) => clock(a.session.start) - clock(b.session.start));

  return (
    <>
      <div className="p-4 md:hidden">
        <div className="grid grid-cols-7 gap-1 rounded-xl bg-[#F8FAFC] p-1">
          {weekDays.map((day) => {
            const active = day.id === activeMobileDay.id;
            const hasSession = classes.some((room) => room.sessions.some((s) => s.weekday === day.id));
            return (
              <button
                key={day.id}
                type="button"
                onClick={() => setMobileDay(day.id)}
                className={`flex cursor-pointer flex-col items-center rounded-lg py-1.5 text-xs transition ${
                  active
                    ? "bg-[#2563EB] font-bold text-white shadow-xs"
                    : day.isToday
                      ? "bg-[#EFF6FF] font-bold text-[#2563EB]"
                      : "font-medium text-[#475569]"
                }`}
              >
                <span>{day.short}</span>
                <span className={`mt-0.5 text-[10px] tabular-nums ${active ? "text-white/90" : "text-[#64748B]"}`}>
                  {day.shortDate.slice(0, 2)}
                </span>
                <span
                  className={`mt-1 h-1 w-1 rounded-full ${
                    hasSession ? (active ? "bg-white" : "bg-[#2563EB]") : "bg-transparent"
                  }`}
                />
              </button>
            );
          })}
        </div>

        <div className="mt-3 space-y-2.5">
          {mobileSessions.length === 0 ? (
            <p className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/60 py-6 text-center text-xs font-medium text-[#64748B]">
              Không có ca dạy
            </p>
          ) : (
            mobileSessions.map(({ room, roomIndex, session }) => {
              const accent = CLASS_ACCENTS[roomIndex % CLASS_ACCENTS.length];
              const roster = students.filter((student) => student.classId === room.id);
              const roll = sessionRollSummary(room.id, activeMobileDay.iso, roster, attendance);
              return (
                <div
                  key={`${room.id}-${session.weekday}-${session.start}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelect?.(room.id, activeMobileDay.iso)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onSelect?.(room.id, activeMobileDay.iso);
                    }
                  }}
                  className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white p-3.5 text-left shadow-2xs transition hover:border-[#2563EB]"
                  style={{
                    borderLeftWidth: 3.5,
                    borderLeftColor: accent,
                  }}
                >
                  <div className="min-w-0">
                    <p className="font-heading truncate text-sm font-extrabold text-[#0F172A]">{room.name}</p>
                    <p className="mt-1 inline-flex items-center gap-1 rounded-md bg-[#F1F5F9] px-1.5 py-0.5 text-xs font-semibold text-[#475569] tabular-nums">
                      <Clock className="h-3 w-3 shrink-0 text-[#64748B]" />
                      <span>
                        {session.start}–{session.end}
                      </span>
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {roll.total > 0 ? (
                      roll.marked > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2.5 py-1 text-[11px] font-bold text-[#15803D] tabular-nums">
                          <Check className="h-3 w-3" />
                          {roll.present}/{roll.total}
                        </span>
                      ) : (
                        <span className="rounded-full bg-[#F1F5F9] px-2.5 py-1 text-[11px] font-semibold text-[#475569]">
                          Chưa điểm danh
                        </span>
                      )
                    ) : null}

                    {onEdit ? (
                      <button
                        type="button"
                        title={`Sửa lớp ${room.name}`}
                        aria-label={`Sửa lớp ${room.name}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          onEdit(room);
                        }}
                        className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border border-[#E2E8F0] bg-white text-[#64748B] transition hover:border-[#2563EB] hover:text-[#2563EB]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="hidden overflow-x-auto md:block">
        <div className="grid min-w-[780px] grid-cols-[76px_repeat(7,minmax(104px,1fr))]">
          <div className="border-b border-[#E2E8F0] bg-[#F8FAFC]" />
          {weekDays.map((day) => (
            <div
              key={day.id}
              className={`border-b border-l border-[#E2E8F0] px-2 py-2.5 text-center ${
                day.isToday ? "bg-[#EFF6FF]/70" : "bg-[#F8FAFC]"
              }`}
            >
              <p className={`text-xs font-bold ${day.isToday ? "text-[#2563EB]" : "text-[#0F172A]"}`}>{day.label}</p>
              <span
                className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                  day.isToday ? "bg-[#2563EB] text-white" : "text-[#64748B]"
                }`}
              >
                {day.shortDate}
              </span>
            </div>
          ))}

          {visiblePeriods.length === 0 ? (
            <div className="col-span-8 py-12 text-center text-sm text-[#64748B]">
              {classes.length === 0
                ? "Chưa có lớp học nào. Bấm Tạo lớp mới để xếp lịch dạy."
                : "Chưa có ca dạy nào trong tuần."}
            </div>
          ) : (
            visiblePeriods.map((period, periodIndex) => (
              <div key={period.id} className="contents">
                <div
                  className={`flex flex-col items-end justify-center bg-[#F8FAFC] px-2.5 py-3 text-right ${
                    periodIndex > 0 ? "border-t border-[#E2E8F0]" : ""
                  }`}
                >
                  <p className="font-heading text-xs font-extrabold text-[#0F172A]">{period.label}</p>
                </div>

                {weekDays.map((day) => {
                  const cellSessions = classes
                    .flatMap((room, roomIndex) =>
                      room.sessions
                        .filter((session) => session.weekday === day.id && periodFor(session) === period.id)
                        .map((session) => ({ room, roomIndex, session })),
                    )
                    .sort((a, b) => clock(a.session.start) - clock(b.session.start));

                  return (
                    <div
                      key={`${period.id}-${day.id}`}
                      className={`flex min-h-[118px] flex-col gap-2 border-l border-[#E2E8F0] p-1.5 transition-colors ${
                        periodIndex > 0 ? "border-t border-t-[#E2E8F0]" : ""
                      } ${
                        day.isToday
                          ? "bg-[#EFF6FF]/25"
                          : day.isWeekend
                            ? "bg-[#F8FAFC]/80"
                            : "bg-white"
                      }`}
                    >
                      {cellSessions.map(({ room, roomIndex, session }) => {
                        const accent = CLASS_ACCENTS[roomIndex % CLASS_ACCENTS.length];
                        const roster = students.filter((student) => student.classId === room.id);
                        const roll = sessionRollSummary(room.id, day.iso, roster, attendance);

                        return (
                          <div
                            key={`${room.id}-${session.weekday}-${session.start}`}
                            role="button"
                            tabIndex={0}
                            onClick={() => onSelect?.(room.id, day.iso)}
                            onKeyDown={(event) => {
                              if (event.key === "Enter" || event.key === " ") {
                                event.preventDefault();
                                onSelect?.(room.id, day.iso);
                              }
                            }}
                            className="group relative flex w-full cursor-pointer flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-2 text-left shadow-2xs transition hover:-translate-y-0.5 hover:border-[#2563EB] hover:shadow-md"
                            style={{
                              borderLeftWidth: 3.5,
                              borderLeftColor: accent,
                            }}
                          >
                            {onEdit ? (
                              <button
                                type="button"
                                title={`Sửa lớp ${room.name}`}
                                aria-label={`Sửa lớp ${room.name}`}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  onEdit(room);
                                }}
                                className="absolute top-1.5 right-1.5 grid h-6 w-6 cursor-pointer place-items-center rounded-lg border border-[#E2E8F0] bg-white text-[#64748B] opacity-0 transition hover:border-[#2563EB] hover:text-[#2563EB] focus-visible:opacity-100 group-hover:opacity-100"
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                            ) : null}

                            <div className="min-w-0">
                              <p className="font-heading truncate text-xs font-extrabold leading-4 text-[#0F172A] group-hover:pr-6">
                                {room.name}
                              </p>
                              <span className="mt-1 inline-block rounded-md bg-[#F1F5F9] px-1.5 py-0.5 text-[11px] font-semibold leading-none text-[#475569] tabular-nums">
                                {session.start}–{session.end}
                              </span>
                            </div>

                            {roll.total > 0 ? (
                              <div className="mt-2">
                                {roll.marked > 0 ? (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-bold text-[#15803D] tabular-nums">
                                    <Check className="h-2.5 w-2.5" />
                                    {roll.present}/{roll.total}
                                  </span>
                                ) : (
                                  <span className="inline-block rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-semibold text-[#475569]">
                                    Chưa điểm danh
                                  </span>
                                )}
                              </div>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </div>
      </div>
    </>
  );
}

function clock(value: string) {
  const [hour, minute] = value.split(":").map(Number);
  return (hour || 0) * 60 + (minute || 0);
}

function ClassHome({
  room,
  students,
  attendance,
  payments,
  focusDate,
  onAddStudents,
  onSaveStudent,
  onDeleteStudent,
  onStatus,
  onClearStatus,
  onClearSession,
  onMarkAll,
}: {
  room: ClassRoom;
  students: StoredStudent[];
  attendance: Record<string, TodayStatus>;
  payments: PaymentRecord[];
  focusDate?: string;
  onAddStudents: (classId: string, rows: { name: string; phone: string; note?: string }[]) => void;
  onSaveStudent: (student: StoredStudent) => void;
  onDeleteStudent: (classId: string, studentId: string) => void;
  onStatus: (classId: string, studentId: string, date: string, status: TodayStatus) => void;
  onClearStatus?: (classId: string, studentId: string, date: string) => void;
  onClearSession?: (classId: string, date: string) => { ok: boolean; removed: number } | void;
  onMarkAll?: (classId: string, date: string, studentIds: string[]) => void;
}) {
  const scheduleKey = normalizeWeekdays(room.sessions.map((session) => session.weekday)).join(",");
  const weekdays = useMemo(
    () => (scheduleKey ? scheduleKey.split(",").map(Number) : []),
    [scheduleKey],
  );
  const scheduleLabel = formatWeekdayList(weekdays);
  const todayIso = localISODate();
  const isTodayScheduled = weekdays.length === 0 || weekdays.includes(weekdayOf(todayIso));
  const defaultDate = useMemo(() => resolveDefaultDate(todayIso, weekdays), [todayIso, weekdays]);

  const [date, setDate] = useState(() => focusDate || defaultDate);
  const [unlockedDates, setUnlockedDates] = useState<string[]>([]);
  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [bannerNotice, setBannerNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    setDate(focusDate || defaultDate);
  }, [room.id, focusDate, defaultDate]);

  useEffect(() => {
    setUnlockedDates([]);
    setBannerNotice(null);
    setClearModalOpen(false);
  }, [room.id]);

  const [query, setQuery] = useState("");
  const [addModalTab, setAddModalTab] = useState<"single" | "paste" | null>(null);
  const [editingStudent, setEditingStudent] = useState<StoredStudent | null>(null);
  const stripRef = useRef<HTMLDivElement>(null);

  const markedCountByDate = useMemo(() => {
    const validStudents = new Set(students.map((student) => student.id));
    const counts = new Map<string, number>();
    for (const [key, status] of Object.entries(attendance)) {
      const parsed = parseAttendanceKey(key);
      if (!parsed || parsed.classId !== room.id) continue;
      if (!validStudents.has(parsed.studentId)) continue;
      if (status === "present" || status === "absent") {
        counts.set(parsed.date, (counts.get(parsed.date) ?? 0) + 1);
      }
    }
    return counts;
  }, [attendance, room.id, students]);

  const markedDates = useMemo(() => new Set(markedCountByDate.keys()), [markedCountByDate]);
  const offScheduleMarkedDates = useMemo(() => {
    if (weekdays.length === 0) return [];
    return [...markedDates]
      .filter((iso) => !weekdays.includes(weekdayOf(iso)))
      .sort((a, b) => b.localeCompare(a));
  }, [markedDates, weekdays]);

  const stripDates = useMemo(
    () => buildSessionStrip(date, weekdays, markedDates, date),
    [date, weekdays, markedDates],
  );
  const hiddenOffScheduleDates = offScheduleMarkedDates.filter((iso) => !stripDates.includes(iso));

  useEffect(() => {
    const strip = stripRef.current;
    const chip = strip?.querySelector<HTMLElement>('[data-active-chip="true"]');
    if (!strip || !chip) return;
    const left = chip.offsetLeft - (strip.clientWidth - chip.offsetWidth) / 2;
    strip.scrollTo({ left: Math.max(0, left), behavior: "smooth" });
  }, [date, stripDates.length]);

  const needle = query.trim().toLowerCase();
  const rows = students.filter((student) =>
    `${student.name} ${student.phone} ${student.note ?? ""}`.toLowerCase().includes(needle),
  );
  const roll = sessionRollSummary(room.id, date, students, attendance);
  const unmarkedIds = students
    .filter((student) => !readStatus(attendance, room.id, student.id, date))
    .map((student) => student.id);

  const isOffSchedule = weekdays.length > 0 && !weekdays.includes(weekdayOf(date));
  const isUnlocked = unlockedDates.includes(date);
  const isLocked = isOffSchedule && roll.marked === 0 && !isUnlocked;

  function unlockCurrentDate() {
    setUnlockedDates((prev) => (prev.includes(date) ? prev : [...prev, date]));
  }

  function lockCurrentDate() {
    setUnlockedDates((prev) => prev.filter((item) => item !== date));
  }

  function handleStatusPress(student: StoredStudent, item: (typeof statuses)[number]) {
    if (isLocked) return;
    const current = readStatus(attendance, room.id, student.id, date);
    if (current === item.id) {
      onClearStatus?.(room.id, student.id, date);
    } else {
      onStatus(room.id, student.id, date, item.id);
    }
  }

  function handleConfirmClear() {
    if (!onClearSession) return;
    const countBefore = roll.marked;
    const res = onClearSession(room.id, date);
    setClearModalOpen(false);
    setUnlockedDates((prev) => prev.filter((item) => item !== date));
    if (res && !res.ok) {
      setBannerNotice({ tone: "error", text: "Không thể xóa điểm danh (bộ nhớ trình duyệt đang bị đầy hoặc chặn)." });
      return;
    }
    const removed = res && typeof res.removed === "number" ? res.removed : countBefore;
    setBannerNotice({
      tone: "success",
      text: `Đã hủy điểm danh ngày ${formatViDate(date)} (${removed} bản ghi).`,
    });
  }

  return (
    <section className="rounded-2xl border border-[#CBD5E1] bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] px-4 py-4 sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <SessionDatePicker
            value={date}
            defaultDate={defaultDate}
            isTodayScheduled={isTodayScheduled}
            weekdays={weekdays}
            markedDates={markedDates}
            onChange={setDate}
          />
          {date !== defaultDate ? (
            <button
              type="button"
              onClick={() => setDate(defaultDate)}
              className="h-10 cursor-pointer rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#2563EB] transition hover:border-[#2563EB] hover:bg-[#EFF6FF]"
            >
              {isTodayScheduled ? "Về hôm nay" : `Buổi gần nhất (${formatShortDayDate(defaultDate)})`}
            </button>
          ) : null}
          {students.length > 0 ? (
            <span className="ml-1 hidden items-center gap-1.5 rounded-full bg-[#F1F5F9] px-3 py-1 text-xs font-semibold text-[#475569] tabular-nums sm:inline-flex">
              Có mặt: <strong className="text-[#0F172A]">{roll.present}/{roll.total}</strong>
            </span>
          ) : null}
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <div className="relative min-w-0 flex-1 sm:w-64 sm:flex-initial">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Tìm tên, SĐT hoặc ghi chú"
              className="h-10 w-full rounded-xl border border-[#CBD5E1] bg-white pr-3 pl-9 text-sm outline-none transition focus:border-[#2563EB]"
            />
          </div>
          <button
            type="button"
            onClick={() => setAddModalTab("single")}
            className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 text-sm font-semibold text-white transition hover:bg-[#1D4ED8]"
          >
            <Plus className="h-4 w-4" />
            <span>Thêm học sinh</span>
          </button>
        </div>
      </div>

      {weekdays.length > 0 || markedDates.size > 0 ? (
        <div className="border-b border-[#E2E8F0] bg-[#F8FAFC]/70 px-4 py-2.5 sm:px-5">
          <div ref={stripRef} className="relative flex items-center gap-2 overflow-x-auto pb-0.5">
            {stripDates.map((iso) => {
              const active = iso === date;
              const offSched = weekdays.length > 0 && !weekdays.includes(weekdayOf(iso));
              const chipRoll = sessionRollSummary(room.id, iso, students, attendance);
              const isToday = iso === todayIso;
              const statusText =
                chipRoll.marked > 0
                  ? offSched
                    ? `Ngoài lịch · ${chipRoll.present}/${chipRoll.total}`
                    : `${chipRoll.present}/${chipRoll.total}`
                  : offSched
                    ? "Ngoài lịch"
                    : isToday
                      ? "Hôm nay"
                      : iso > todayIso
                        ? "Sắp tới"
                        : "Chưa tích";

              const chipTone = active
                ? offSched
                  ? "border-[#D97706] bg-[#D97706] text-white shadow-xs"
                  : "border-[#2563EB] bg-[#2563EB] text-white shadow-xs"
                : offSched
                  ? "border-[#FCD34D] bg-[#FFFBEB] text-[#92400E] hover:border-[#D97706]"
                  : chipRoll.marked > 0
                    ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#166534] hover:border-[#16A34A]"
                    : "border-[#CBD5E1] bg-white text-[#334155] hover:border-[#2563EB] hover:text-[#2563EB]";

              return (
                <button
                  key={iso}
                  type="button"
                  data-active-chip={active ? "true" : undefined}
                  onClick={() => setDate(iso)}
                  className={`flex shrink-0 cursor-pointer flex-col items-start rounded-xl border px-3 py-1.5 text-left transition ${chipTone}`}
                >
                  <span className="text-xs font-bold leading-4 tabular-nums">
                    {formatShortDayDate(iso)}
                    {isToday && chipRoll.marked > 0 ? " · Hôm nay" : ""}
                  </span>
                  <span
                    className={`mt-0.5 text-[11px] font-semibold leading-3 tabular-nums ${
                      active
                        ? "text-white/90"
                        : offSched
                          ? "text-[#B45309]"
                          : chipRoll.marked > 0
                            ? "text-[#15803D]"
                            : "text-[#64748B]"
                    }`}
                  >
                    {statusText}
                  </span>
                </button>
              );
            })}

            {hiddenOffScheduleDates.length > 0 ? (
              <button
                type="button"
                onClick={() => setDate(hiddenOffScheduleDates[0])}
                className="inline-flex h-[46px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-[#FCD34D] bg-[#FFFBEB] px-3 text-xs font-bold text-[#B45309] transition hover:border-[#D97706]"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{hiddenOffScheduleDates.length} buổi ngoài lịch</span>
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="space-y-3 p-4 sm:p-5">
        {bannerNotice ? (
          <div
            className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
              bannerNotice.tone === "success"
                ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]"
                : "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
            }`}
          >
            <span>{bannerNotice.text}</span>
            <button
              type="button"
              aria-label="Đóng thông báo"
              onClick={() => setBannerNotice(null)}
              className="grid h-6 w-6 shrink-0 cursor-pointer place-items-center rounded-lg hover:bg-black/5"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}

        {isLocked ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FCD34D] bg-[#FFFBEB] px-4 py-3">
            <div className="flex min-w-0 items-start gap-2.5">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#92400E]">
                  {formatViDate(date)} không nằm trong lịch học ({scheduleLabel}) của lớp này.
                </p>
                <p className="mt-0.5 text-xs text-[#B45309]">
                  Các nút điểm danh đang tạm khóa để tránh tích nhầm ngày.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setDate(defaultDate)}
                className="h-9 cursor-pointer rounded-xl bg-[#2563EB] px-3 text-xs font-semibold text-white transition hover:bg-[#1D4ED8]"
              >
                Chuyển về {formatShortDayDate(defaultDate)}
              </button>
              <button
                type="button"
                onClick={unlockCurrentDate}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[#F59E0B] bg-white px-3 text-xs font-semibold text-[#92400E] transition hover:bg-[#FEF3C7]"
              >
                <Unlock className="h-3.5 w-3.5" />
                <span>Mở điểm danh buổi học bù</span>
              </button>
            </div>
          </div>
        ) : null}

        {isOffSchedule && !isLocked && roll.marked > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FCD34D] bg-[#FFFBEB] px-4 py-3">
            <div className="flex min-w-0 items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#92400E]">
                  {formatViDate(date)} nằm ngoài lịch học ({scheduleLabel}) và đang có {roll.marked} học sinh đã điểm danh.
                </p>
                <p className="mt-0.5 text-xs text-[#B45309]">
                  Nếu tích nhầm ngày, hủy buổi này rồi chọn đúng ngày để điểm danh lại.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onClearSession ? (
                <button
                  type="button"
                  onClick={() => setClearModalOpen(true)}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[#FECACA] bg-white px-3 text-xs font-semibold text-[#B91C1C] transition hover:bg-[#FEF2F2]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Hủy buổi này</span>
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        {isOffSchedule && !isLocked && roll.marked === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#FCD34D] bg-[#FFFBEB]/70 px-3.5 py-2 text-xs font-semibold text-[#92400E]">
            <span>Đang mở điểm danh buổi học bù (ngoài lịch {scheduleLabel}).</span>
            <button
              type="button"
              onClick={lockCurrentDate}
              className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-[#F59E0B] bg-white px-2.5 text-[11px] font-bold text-[#92400E] hover:bg-[#FEF3C7]"
            >
              <Lock className="h-3 w-3" />
              <span>Khóa lại</span>
            </button>
          </div>
        ) : null}

        {students.length > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[#64748B]">
              {roll.marked > 0 ? (
                <span className="tabular-nums">
                  Có mặt: <strong className="text-[#15803D]">{roll.present}</strong> · Nghỉ:{" "}
                  <strong className="text-[#B91C1C]">{roll.absent}</strong>
                  {unmarkedIds.length > 0 ? ` · Chưa tích: ${unmarkedIds.length}` : ""}
                  {" — Bấm lại nút đang chọn để bỏ đánh dấu."}
                </span>
              ) : (
                "Bấm lại nút đang chọn nếu muốn bỏ đánh dấu từng em."
              )}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {!isLocked && onMarkAll && unmarkedIds.length > 0 ? (
                <button
                  type="button"
                  onClick={() => onMarkAll(room.id, date, unmarkedIds)}
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-3 text-xs font-semibold text-[#15803D] transition hover:bg-[#DCFCE7] md:h-9"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  <span>{roll.marked === 0 ? "Có mặt cả lớp" : `Có mặt còn lại (${unmarkedIds.length})`}</span>
                </button>
              ) : null}
              {!isOffSchedule && roll.marked > 0 && onClearSession ? (
                <button
                  type="button"
                  onClick={() => setClearModalOpen(true)}
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[#FECACA] bg-white px-3 text-xs font-semibold text-[#B91C1C] transition hover:bg-[#FEF2F2] md:h-9"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Hủy buổi</span>
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        <div className="space-y-2.5 md:hidden">
          {students.length === 0 ? (
            <div className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-8 text-center">
              <p className="text-sm font-medium text-[#475569]">Lớp chưa có học sinh nào.</p>
              <p className="mt-1 text-xs text-[#64748B]">Thêm từng em hoặc dán danh sách từ Zalo / Excel để bắt đầu điểm danh.</p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setAddModalTab("single")}
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 text-sm font-semibold text-white transition hover:bg-[#1D4ED8]"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Thêm học sinh</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAddModalTab("paste")}
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-sm font-semibold text-[#334155] transition hover:border-[#2563EB] hover:text-[#2563EB]"
                >
                  <ClipboardPaste className="h-3.5 w-3.5" />
                  <span>Dán nhanh danh sách</span>
                </button>
              </div>
            </div>
          ) : rows.length === 0 ? (
            <div className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-6 text-sm text-[#64748B]">
              {query.trim()
                ? <>Không tìm thấy học sinh khớp với &ldquo;{query}&rdquo;.</>
                : "Danh sách học sinh đang trống."}
            </div>
          ) : (
            rows.map((student, index) => {
              const status = readStatus(attendance, room.id, student.id, date);
              const totals = countMarks(sessionMarks(attendance, room.id, student.id));
              const tel = student.phone ? phoneTelHref(student.phone) : "";
              return (
                <div key={student.id} className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 flex-1 font-semibold text-[#0F172A]">
                      <span className="mr-1.5 tabular-nums text-[#64748B]">{index + 1}.</span>
                      <span className="break-words">{student.name}</span>
                    </p>
                    <StudentRowMenu
                      studentName={student.name}
                      onEdit={() => setEditingStudent(student)}
                      onDelete={() => {
                        if (window.confirm(`Xóa học sinh ${student.name} khỏi lớp?`)) {
                          onDeleteStudent(room.id, student.id);
                        }
                      }}
                    />
                  </div>
                  <p className="mt-1 text-xs text-[#64748B]">
                    {tel ? (
                      <a href={`tel:${tel}`} className="inline-flex min-h-8 items-center -my-2 py-2 font-medium text-[#2563EB]">
                        {student.phone}
                      </a>
                    ) : (
                      "Chưa có SĐT"
                    )}
                    <span className="text-[#94A3B8]"> · </span>
                    Có mặt {totals.attended} · Nghỉ {totals.absent}
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    {statuses.map((item) => {
                      const active = status === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          disabled={isLocked}
                          aria-pressed={active}
                          title={
                            isLocked
                              ? "Ngày ngoài lịch đang tạm khóa"
                              : active
                                ? "Bấm lại để bỏ đánh dấu"
                                : undefined
                          }
                          onClick={() => handleStatusPress(student, item)}
                          className={`h-11 rounded-lg border text-sm font-semibold transition ${
                            isLocked ? "cursor-not-allowed opacity-60" : "cursor-pointer"
                          }`}
                          style={
                            isLocked
                              ? { borderColor: "#E2E8F0", backgroundColor: "#F8FAFC", color: "#94A3B8" }
                              : active
                                ? { backgroundColor: item.active, borderColor: item.active, color: item.text }
                                : { borderColor: "#CBD5E1", backgroundColor: "#FFFFFF", color: "#334155" }
                          }
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-2">
                    <InlineNoteCell
                      value={student.note ?? ""}
                      onCommit={(nextNote) => {
                        if (nextNote === (student.note ?? "")) return;
                        onSaveStudent({ ...student, note: nextNote });
                      }}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="hidden overflow-visible rounded-xl border border-[#CBD5E1] bg-white md:block">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-left text-sm">
              <thead className="border-b border-[#CBD5E1] bg-[#F1F5F9] text-[11px] font-bold tracking-wider text-[#64748B] uppercase">
                <tr className="h-10">
                  <th className="w-14 rounded-tl-xl py-2.5 pr-2 pl-4 whitespace-nowrap">STT</th>
                  <th className="min-w-[160px] px-3 py-2.5 whitespace-nowrap">Học sinh</th>
                  <th className="w-48 min-w-[190px] px-4 py-2.5 whitespace-nowrap">SĐT phụ huynh</th>
                  <th className="w-44 min-w-[176px] px-4 py-2.5 text-center whitespace-nowrap">Có mặt / Nghỉ</th>
                  <th className="w-44 px-3 py-2.5 whitespace-nowrap">Điểm danh</th>
                  <th className="w-44 max-w-[180px] px-3 py-2.5 whitespace-nowrap">Ghi chú</th>
                  <th className="w-14 rounded-tr-xl py-2.5 pr-4 pl-2 text-right" aria-label="Thao tác" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {students.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center">
                      <p className="text-sm font-medium text-[#475569]">Lớp chưa có học sinh nào.</p>
                      <p className="mt-1 text-xs text-[#64748B]">Thêm từng em hoặc dán danh sách từ Zalo / Excel để bắt đầu điểm danh.</p>
                      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => setAddModalTab("single")}
                          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 text-xs font-semibold text-white transition hover:bg-[#1D4ED8]"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          <span>Thêm học sinh</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setAddModalTab("paste")}
                          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-xs font-semibold text-[#334155] transition hover:border-[#2563EB] hover:text-[#2563EB]"
                        >
                          <ClipboardPaste className="h-3.5 w-3.5" />
                          <span>Dán nhanh danh sách</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-sm text-[#64748B]">
                      Không tìm thấy học sinh khớp với &ldquo;{query}&rdquo;.
                    </td>
                  </tr>
                ) : (
                  rows.map((student, index) => {
                    const status = readStatus(attendance, room.id, student.id, date);
                    const totals = countMarks(sessionMarks(attendance, room.id, student.id));
                    return (
                      <tr key={student.id} className="group transition hover:bg-[#F8FAFC]">
                        <td className="w-14 py-3 pr-2 pl-4 text-xs font-semibold text-[#64748B] tabular-nums whitespace-nowrap">{index + 1}</td>
                        <td className="min-w-[160px] px-3 py-3">
                          <p className="font-semibold text-[#0F172A]">{student.name}</p>
                        </td>
                        <td className="w-48 min-w-[190px] px-4 py-3 text-xs font-medium text-[#334155] tabular-nums whitespace-nowrap">
                          {student.phone ? student.phone : <span className="text-[#94A3B8]">Chưa có SĐT</span>}
                        </td>
                        <td className="w-44 min-w-[176px] px-4 py-3 text-center text-xs font-semibold text-[#475569] tabular-nums whitespace-nowrap">
                          <span className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#F8FAFC] px-3 py-1">
                            <span className="text-[#15803D]">{totals.attended}</span>
                            <span className="text-[#94A3B8]">/</span>
                            <span className="text-[#B91C1C]">{totals.absent}</span>
                          </span>
                        </td>
                        <td className="w-44 px-3 py-3 whitespace-nowrap">
                          <div className="flex gap-1.5">
                            {statuses.map((item) => {
                              const active = status === item.id;
                              return (
                                <button
                                  key={item.id}
                                  type="button"
                                  disabled={isLocked}
                                  aria-pressed={active}
                                  title={
                                    isLocked
                                      ? "Ngày ngoài lịch đang tạm khóa"
                                      : active
                                        ? "Bấm lại để bỏ đánh dấu"
                                        : undefined
                                  }
                                  onClick={() => handleStatusPress(student, item)}
                                  className={`h-8 rounded-lg border px-2.5 text-xs font-semibold transition ${
                                    isLocked ? "cursor-not-allowed opacity-60" : "cursor-pointer"
                                  }`}
                                  style={
                                    isLocked
                                      ? { borderColor: "#E2E8F0", backgroundColor: "#F8FAFC", color: "#94A3B8" }
                                      : active
                                        ? { backgroundColor: item.active, borderColor: item.active, color: item.text }
                                        : { borderColor: "#CBD5E1", backgroundColor: "#FFFFFF", color: "#334155" }
                                  }
                                >
                                  {item.label}
                                </button>
                              );
                            })}
                          </div>
                        </td>
                        <td className="w-44 max-w-[180px] px-3 py-2.5">
                          <InlineNoteCell
                            value={student.note ?? ""}
                            onCommit={(nextNote) => {
                              if (nextNote === (student.note ?? "")) return;
                              onSaveStudent({ ...student, note: nextNote });
                            }}
                          />
                        </td>
                        <td className="w-14 py-3 pr-4 pl-2 text-right whitespace-nowrap">
                          <StudentRowMenu
                            studentName={student.name}
                            onEdit={() => setEditingStudent(student)}
                            onDelete={() => {
                              if (window.confirm(`Xóa học sinh ${student.name} khỏi lớp?`)) {
                                onDeleteStudent(room.id, student.id);
                              }
                            }}
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {clearModalOpen ? (
        <ClearSessionModal
          date={date}
          markedCount={roll.marked}
          paidCount={countPaidInMonth(payments, room.id, date)}
          onClose={() => setClearModalOpen(false)}
          onConfirm={handleConfirmClear}
        />
      ) : null}

      {addModalTab ? (
        <AddStudentsModal
          initialMode={addModalTab}
          onClose={() => setAddModalTab(null)}
          onAdd={(newRows) => {
            onAddStudents(room.id, newRows);
            setAddModalTab(null);
          }}
        />
      ) : null}

      {editingStudent ? (
        <EditStudentModal
          student={editingStudent}
          onClose={() => setEditingStudent(null)}
          onSave={(next) => {
            onSaveStudent(next);
            setEditingStudent(null);
          }}
        />
      ) : null}
    </section>
  );
}

function ClearSessionModal({
  date,
  markedCount,
  paidCount,
  onClose,
  onConfirm,
}: {
  date: string;
  markedCount: number;
  paidCount: number;
  onClose: () => void;
  onConfirm: () => void;
}) {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-[#0F172A]/40 p-4 sm:items-center">
      <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#CBD5E1] bg-white p-4 shadow-lg sm:p-5">
        <div className="flex items-center justify-between">
          <p className="font-heading text-lg font-extrabold text-[#0F172A]">Hủy buổi điểm danh</p>
          <button
            type="button"
            aria-label="Đóng"
            onClick={onClose}
            className="grid h-10 w-10 cursor-pointer place-items-center rounded-lg text-[#64748B] transition hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-3 text-sm text-[#334155]">
          Xóa toàn bộ điểm danh ngày <strong>{formatViDate(date)}</strong> (
          <strong className="tabular-nums">{markedCount}</strong> học sinh)? Ngày này sẽ không còn tính vào số buổi học phí tháng{" "}
          <strong className="tabular-nums">{formatMonthYear(date)}</strong>.
        </p>

        {paidCount > 0 ? (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#FCD34D] bg-[#FFFBEB] p-3 text-xs font-medium text-[#92400E]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />
            <span>
              Tháng {formatMonthYear(date)} đã có <strong>{paidCount} học sinh</strong> được đánh dấu{" "}
              <strong>đã đóng học phí</strong>. Xóa buổi này có thể làm lệch số buổi trên phiếu thu đã gửi phụ huynh.
            </span>
          </div>
        ) : null}

        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-10 cursor-pointer rounded-xl border border-[#CBD5E1] px-4 text-sm font-semibold text-[#475569] hover:bg-[#F8FAFC]"
          >
            Giữ lại
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-[#B91C1C] px-4 text-sm font-semibold text-white hover:bg-[#991B1B]"
          >
            <Trash2 className="h-4 w-4" />
            <span>Xóa buổi này</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function InlineNoteCell({
  value,
  onCommit,
}: {
  value: string;
  onCommit: (nextValue: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!editing) setDraft(value);
  }, [value, editing]);

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing]);

  function finish() {
    setEditing(false);
    onCommit(draft.trim());
  }

  if (editing) {
    return (
      <input
        ref={inputRef}
        type="text"
        value={draft}
        placeholder="Nhập ghi chú..."
        onChange={(event) => setDraft(event.target.value)}
        onBlur={finish}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            finish();
          } else if (event.key === "Escape") {
            setDraft(value);
            setEditing(false);
          }
        }}
        className="h-10 w-full rounded-lg border border-[#2563EB] bg-white px-2.5 text-xs text-[#0F172A] outline-none md:h-8"
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => setEditing(true)}
      className="flex min-h-10 w-full cursor-text items-center justify-between gap-2 rounded-lg px-2 py-1 text-left text-xs transition hover:bg-[#F1F5F9]/80 md:min-h-[32px]"
    >
      {value ? (
        <span className="line-clamp-2 font-medium text-[#334155]">{value}</span>
      ) : (
        <span className="text-[#94A3B8]">Thêm ghi chú...</span>
      )}
      <Pencil className="h-3 w-3 shrink-0 text-[#94A3B8] opacity-0 transition group-hover:opacity-100" />
    </button>
  );
}

function StudentRowMenu({
  studentName,
  onEdit,
  onDelete,
}: {
  studentName: string;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top?: number; bottom?: number; right: number }>({ right: 16 });
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  function toggleMenu() {
    if (open) {
      setOpen(false);
      return;
    }
    const rect = buttonRef.current?.getBoundingClientRect();
    if (rect) {
      const menuHeight = 88;
      const openUp = window.innerHeight - rect.bottom < menuHeight + 12;
      setCoords(
        openUp
          ? { bottom: window.innerHeight - rect.top + 4, right: Math.max(8, window.innerWidth - rect.right) }
          : { top: rect.bottom + 4, right: Math.max(8, window.innerWidth - rect.right) },
      );
    }
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;
    function onPointer(event: MouseEvent) {
      const target = event.target as Node;
      if (!buttonRef.current?.contains(target) && !menuRef.current?.contains(target)) {
        setOpen(false);
      }
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    function onScrollOrResize() {
      setOpen(false);
    }
    window.addEventListener("mousedown", onPointer);
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScrollOrResize, true);
    window.addEventListener("resize", onScrollOrResize);
    return () => {
      window.removeEventListener("mousedown", onPointer);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScrollOrResize, true);
      window.removeEventListener("resize", onScrollOrResize);
    };
  }, [open]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Tùy chọn cho ${studentName}`}
        title="Sửa / Xóa học sinh"
        onClick={toggleMenu}
        className={`inline-grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-lg border transition md:h-8 md:w-8 ${
          open
            ? "border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]"
            : "border-transparent text-[#64748B] hover:border-[#E2E8F0] hover:bg-white hover:text-[#0F172A]"
        }`}
      >
        <MoreVertical className="h-4 w-4" />
      </button>

      {open
        ? createPortal(
            <div
              ref={menuRef}
              role="menu"
              style={{
                position: "fixed",
                top: coords.top,
                bottom: coords.bottom,
                right: coords.right,
              }}
              className="z-50 w-44 rounded-xl border border-[#CBD5E1] bg-white p-1.5 text-left shadow-lg"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onEdit();
                }}
                className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-[#0F172A] transition hover:bg-[#F1F5F9]"
              >
                <Pencil className="h-3.5 w-3.5 text-[#475569]" />
                <span>Sửa thông tin</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onDelete();
                }}
                className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-[#B91C1C] transition hover:bg-[#FEF2F2]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Xóa khỏi lớp</span>
              </button>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

function SessionDatePicker({
  value,
  defaultDate,
  isTodayScheduled,
  weekdays,
  markedDates,
  onChange,
}: {
  value: string;
  defaultDate: string;
  isTodayScheduled: boolean;
  weekdays: number[];
  markedDates: Set<string>;
  onChange: (next: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const selectedDate = useMemo(() => parseIso(value), [value]);
  const [viewYear, setViewYear] = useState(selectedDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(selectedDate.getMonth());
  const boxRef = useRef<HTMLDivElement>(null);
  const todayIso = localISODate();
  const validWeekdays = useMemo(() => normalizeWeekdays(weekdays), [weekdays]);

  useEffect(() => {
    setViewYear(selectedDate.getFullYear());
    setViewMonth(selectedDate.getMonth());
  }, [selectedDate]);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: MouseEvent) {
      if (!boxRef.current?.contains(event.target as Node)) setOpen(false);
    }
    window.addEventListener("mousedown", onPointer);
    return () => window.removeEventListener("mousedown", onPointer);
  }, [open]);

  function stepMonth(delta: number) {
    const total = viewYear * 12 + viewMonth + delta;
    setViewYear(Math.floor(total / 12));
    setViewMonth(((total % 12) + 12) % 12);
  }

  const calendarCells = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1, 12);
    const startOffset = (firstOfMonth.getDay() + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: ({ iso: string; day: number; weekday: number } | null)[] = [];
    for (let i = 0; i < startOffset; i += 1) cells.push(null);
    for (let day = 1; day <= daysInMonth; day += 1) {
      const current = new Date(viewYear, viewMonth, day, 12);
      const weekday = current.getDay() === 0 ? 7 : current.getDay();
      cells.push({ iso: toIso(current), day, weekday });
    }
    return cells;
  }, [viewYear, viewMonth]);

  return (
    <div className="relative" ref={boxRef}>
      <button
        type="button"
        aria-expanded={open}
        title="Chọn ngày để tra cứu hoặc điểm danh học bù"
        onClick={() => setOpen((current) => !current)}
        className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-semibold text-[#0F172A] transition hover:border-[#2563EB] hover:bg-[#F8FAFC] md:h-10"
      >
        <Calendar className="h-3.5 w-3.5 text-[#2563EB]" />
        <span className="tabular-nums">{formatViDate(value)}</span>
      </button>

      {open ? (
        <div className="absolute left-0 z-30 mt-1.5 w-72 rounded-2xl border border-[#CBD5E1] bg-white p-3 shadow-lg">
          <div className="flex items-center justify-between pb-2.5">
            <button
              type="button"
              aria-label="Tháng trước"
              onClick={() => stepMonth(-1)}
              className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border border-[#E2E8F0] text-[#475569] hover:bg-[#F8FAFC]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="font-heading text-sm font-extrabold text-[#0F172A] tabular-nums">
              Tháng {String(viewMonth + 1).padStart(2, "0")}/{viewYear}
            </span>
            <button
              type="button"
              aria-label="Tháng sau"
              onClick={() => stepMonth(1)}
              className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border border-[#E2E8F0] text-[#475569] hover:bg-[#F8FAFC]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-[#64748B]">
            {WEEKDAYS.map((day) => (
              <span key={day.id} className="py-1">
                {day.short}
              </span>
            ))}
          </div>

          <div className="mt-1 grid grid-cols-7 gap-1">
            {calendarCells.map((cell, index) => {
              if (!cell) return <span key={`empty-${index}`} className="h-9" />;
              const isSelected = cell.iso === value;
              const isToday = cell.iso === todayIso;
              const isMarked = markedDates.has(cell.iso);
              const isScheduled = validWeekdays.includes(cell.weekday);
              const isMarkedOff = isMarked && validWeekdays.length > 0 && !isScheduled;

              const dotColor = isSelected
                ? isMarked || isScheduled
                  ? "bg-white"
                  : "bg-transparent"
                : isMarkedOff
                  ? "bg-[#D97706]"
                  : isMarked
                    ? "bg-[#15803D]"
                    : isScheduled
                      ? "bg-[#2563EB]"
                      : "bg-transparent";

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => {
                    onChange(cell.iso);
                    setOpen(false);
                  }}
                  className={`relative flex h-9 cursor-pointer flex-col items-center justify-center rounded-lg text-xs font-semibold tabular-nums transition ${
                    isSelected
                      ? isMarkedOff
                        ? "bg-[#D97706] font-bold text-white"
                        : "bg-[#2563EB] font-bold text-white"
                      : isToday
                        ? "bg-[#EFF6FF] font-bold text-[#2563EB]"
                        : "text-[#0F172A] hover:bg-[#F1F5F9]"
                  }`}
                >
                  <span>{cell.day}</span>
                  <span className={`mt-0.5 h-1.5 w-1.5 rounded-full ${dotColor}`} />
                </button>
              );
            })}
          </div>

          <div className="mt-2.5 flex items-center justify-center gap-3 border-t border-[#F1F5F9] pt-2 text-[10px] font-semibold text-[#64748B]">
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-[#2563EB]" />
              Lịch học
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-[#15803D]" />
              Đã tích
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-[#D97706]" />
              Ngoài lịch
            </span>
          </div>

          <div className="mt-2 flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onChange(defaultDate);
                setOpen(false);
              }}
              className="h-8 flex-1 cursor-pointer rounded-lg border border-[#E2E8F0] text-xs font-semibold text-[#2563EB] hover:bg-[#EFF6FF]"
            >
              {isTodayScheduled ? "Về hôm nay" : "Về buổi gần nhất"}
            </button>
            {!isTodayScheduled ? (
              <button
                type="button"
                onClick={() => {
                  onChange(todayIso);
                  setOpen(false);
                }}
                className="h-8 cursor-pointer rounded-lg border border-[#E2E8F0] px-2.5 text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC]"
              >
                Hôm nay
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function AddStudentsModal({
  initialMode,
  onClose,
  onAdd,
}: {
  initialMode: "single" | "paste";
  onClose: () => void;
  onAdd: (rows: { name: string; phone: string; note?: string }[]) => void;
}) {
  const [mode, setMode] = useState<"single" | "paste">(initialMode);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [paste, setPaste] = useState("");

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-[#0F172A]/40 p-4 sm:items-center">
      <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#CBD5E1] bg-white p-4 shadow-lg sm:p-5">
        <div className="flex items-center justify-between">
          <p className="font-heading text-lg font-extrabold text-[#0F172A]">Thêm học sinh</p>
          <button
            type="button"
            aria-label="Đóng"
            onClick={onClose}
            className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-[#64748B] transition hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-xl bg-[#F1F5F9] p-1">
          <button
            type="button"
            onClick={() => setMode("single")}
            className={`h-8 cursor-pointer rounded-lg text-xs font-semibold transition ${
              mode === "single" ? "bg-white text-[#0F172A] shadow-2xs" : "text-[#64748B] hover:text-[#0F172A]"
            }`}
          >
            Thêm từng em
          </button>
          <button
            type="button"
            onClick={() => setMode("paste")}
            className={`h-8 cursor-pointer rounded-lg text-xs font-semibold transition ${
              mode === "paste" ? "bg-white text-[#0F172A] shadow-2xs" : "text-[#64748B] hover:text-[#0F172A]"
            }`}
          >
            Dán nhanh danh sách
          </button>
        </div>

        {mode === "paste" ? (
          <form
            className="mt-3.5 space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              const rows = parseRoster(paste);
              if (!rows.length) return;
              onAdd(rows);
            }}
          >
            <label className="block text-xs font-medium text-[#475569]">
              Mỗi dòng 1 học sinh (có thể kèm SĐT)
              <textarea
                value={paste}
                onChange={(event) => setPaste(event.target.value)}
                rows={6}
                autoFocus
                placeholder={"Nguyễn Văn A - 0901234567\nTrần Thị B - 0912345678"}
                className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm outline-none focus:border-[#2563EB]"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-10 cursor-pointer rounded-xl border border-[#E2E8F0] px-4 text-sm font-semibold text-[#475569] hover:bg-[#F8FAFC]"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="h-10 cursor-pointer rounded-xl bg-[#2563EB] px-4 text-sm font-semibold text-white hover:bg-[#1D4ED8]"
              >
                Thêm cả danh sách
              </button>
            </div>
          </form>
        ) : (
          <form
            className="mt-3.5 space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              const nextName = name.trim();
              if (!nextName) return;
              onAdd([{ name: nextName, phone: phone.replace(/\D/g, ""), note: note.trim() }]);
            }}
          >
            <label className="block text-xs font-medium text-[#475569]">
              Họ và tên
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Nguyễn Văn A"
                spellCheck={false}
                autoCorrect="off"
                autoFocus
                className="mt-1 h-10 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm outline-none focus:border-[#2563EB]"
              />
            </label>
            <label className="block text-xs font-medium text-[#475569]">
              SĐT phụ huynh
              <input
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                inputMode="tel"
                placeholder="0901234567"
                className="mt-1 h-10 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm outline-none focus:border-[#2563EB]"
              />
            </label>
            <label className="block text-xs font-medium text-[#475569]">
              Ghi chú / ưu đãi
              <input
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Ví dụ: Giảm 20%, học bù..."
                className="mt-1 h-10 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm outline-none focus:border-[#2563EB]"
              />
            </label>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="h-10 cursor-pointer rounded-xl border border-[#E2E8F0] px-4 text-sm font-semibold text-[#475569] hover:bg-[#F8FAFC]"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="h-10 cursor-pointer rounded-xl bg-[#2563EB] px-4 text-sm font-semibold text-white hover:bg-[#1D4ED8]"
              >
                Thêm học sinh
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

function EditStudentModal({
  student,
  onSave,
  onClose,
}: {
  student: StoredStudent;
  onSave: (student: StoredStudent) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(student.name);
  const [phone, setPhone] = useState(student.phone);
  const [note, setNote] = useState(student.note ?? "");

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-[#0F172A]/40 p-4 sm:items-center">
      <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#CBD5E1] bg-white p-4 shadow-lg sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <p className="font-heading text-lg font-extrabold text-[#0F172A]">Sửa thông tin học sinh</p>
          <button
            type="button"
            aria-label="Đóng"
            onClick={onClose}
            className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-[#64748B] transition hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (!name.trim()) return;
            onSave({ ...student, name: name.trim(), phone: phone.replace(/\D/g, ""), note: note.trim() });
          }}
        >
          <label className="block text-xs font-medium text-[#475569]">
            Họ và tên
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              spellCheck={false}
              autoCorrect="off"
              autoFocus
              className="mt-1 h-10 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm outline-none focus:border-[#2563EB]"
            />
          </label>
          <label className="block text-xs font-medium text-[#475569]">
            SĐT phụ huynh
            <input
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              inputMode="tel"
              className="mt-1 h-10 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm outline-none focus:border-[#2563EB]"
            />
          </label>
          <label className="block text-xs font-medium text-[#475569]">
            Ghi chú / ưu đãi
            <input
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Ghi chú / ưu đãi"
              className="mt-1 h-10 w-full rounded-xl border border-[#CBD5E1] px-3 text-sm outline-none focus:border-[#2563EB]"
            />
          </label>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-10 cursor-pointer rounded-xl border border-[#E2E8F0] px-4 text-sm font-semibold text-[#475569] hover:bg-[#F8FAFC]"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="h-10 cursor-pointer rounded-xl bg-[#2563EB] px-4 text-sm font-semibold text-white hover:bg-[#1D4ED8]"
            >
              Lưu thay đổi
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function clampHour(raw: string) {
  const num = Number(raw);
  if (Number.isNaN(num)) return "00";
  return String(Math.max(0, Math.min(23, num))).padStart(2, "0");
}

function clampMinute(raw: string) {
  const num = Number(raw);
  if (Number.isNaN(num)) return "00";
  return String(Math.max(0, Math.min(59, num))).padStart(2, "0");
}

function TimeHybridPicker({
  value,
  invalid,
  align = "left",
  ariaLabel,
  onChange,
}: {
  value: string;
  invalid?: boolean;
  align?: "left" | "right";
  ariaLabel: string;
  onChange: (next: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const hourInputRef = useRef<HTMLInputElement>(null);
  const minuteInputRef = useRef<HTMLInputElement>(null);
  const justFocusedHourRef = useRef(false);
  const justFocusedMinuteRef = useRef(false);

  const [rawHour = "18", rawMinute = "00"] = value.split(":");
  const [hourDraft, setHourDraft] = useState(rawHour);
  const [minuteDraft, setMinuteDraft] = useState(rawMinute);

  useEffect(() => {
    setHourDraft(rawHour);
    setMinuteDraft(rawMinute);
  }, [rawHour, rawMinute]);

  useEffect(() => {
    if (!open) return;
    function handleOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  function focusMinutes() {
    requestAnimationFrame(() => {
      minuteInputRef.current?.focus();
      minuteInputRef.current?.select();
    });
  }

  function commitHour(draft: string) {
    const h = clampHour(draft || rawHour);
    const m = clampMinute(minuteDraft || rawMinute);
    setHourDraft(h);
    onChange(`${h}:${m}`);
  }

  function commitMinute(draft: string) {
    const h = clampHour(hourDraft || rawHour);
    const m = clampMinute(draft || rawMinute);
    setMinuteDraft(m);
    onChange(`${h}:${m}`);
  }

  function handleHourInput(nextRaw: string) {
    const digits = nextRaw.replace(/\D/g, "").slice(0, 2);
    if (digits.length === 0) {
      setHourDraft("");
      return;
    }

    if (digits.length === 1 && Number(digits) >= 3) {
      const h = `0${digits}`;
      const m = clampMinute(minuteDraft || rawMinute);
      setHourDraft(h);
      onChange(`${h}:${m}`);
      focusMinutes();
      return;
    }

    setHourDraft(digits);

    if (digits.length === 2) {
      const h = clampHour(digits);
      const m = clampMinute(minuteDraft || rawMinute);
      setHourDraft(h);
      onChange(`${h}:${m}`);
      focusMinutes();
    }
  }

  function handleMinuteInput(nextRaw: string) {
    const digits = nextRaw.replace(/\D/g, "").slice(0, 2);
    if (digits.length === 0) {
      setMinuteDraft("");
      return;
    }

    if (digits.length === 1 && Number(digits) >= 6) {
      const h = clampHour(hourDraft || rawHour);
      const m = `0${digits}`;
      setMinuteDraft(m);
      onChange(`${h}:${m}`);
      setOpen(false);
      return;
    }

    setMinuteDraft(digits);

    if (digits.length === 2) {
      const h = clampHour(hourDraft || rawHour);
      const m = clampMinute(digits);
      setMinuteDraft(m);
      onChange(`${h}:${m}`);
      setOpen(false);
    }
  }

  function stepHour(delta: number) {
    const next = (Number(clampHour(hourDraft || rawHour)) + delta + 24) % 24;
    const h = String(next).padStart(2, "0");
    const m = clampMinute(minuteDraft || rawMinute);
    setHourDraft(h);
    onChange(`${h}:${m}`);
  }

  function stepMinute(delta: number) {
    const next = (Number(clampMinute(minuteDraft || rawMinute)) + delta + 60) % 60;
    const h = clampHour(hourDraft || rawHour);
    const m = String(next).padStart(2, "0");
    setMinuteDraft(m);
    onChange(`${h}:${m}`);
  }

  const activeHour = clampHour(hourDraft || rawHour);
  const activeMinute = clampMinute(minuteDraft || rawMinute);

  return (
    <div
      ref={containerRef}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setOpen(false);
        }
      }}
      className="relative inline-block"
    >
      <div
        onClick={() => setOpen(true)}
        className={`inline-flex h-9 cursor-pointer items-center gap-1 rounded-xl border px-2.5 text-sm font-bold tabular-nums transition ${
          invalid
            ? "border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C]"
            : open
              ? "border-[#2563EB] bg-[#EFF6FF] text-[#1E3A8A]"
              : "border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#2563EB]"
        }`}
      >
        <Clock className="mr-0.5 h-3.5 w-3.5 shrink-0 opacity-60" />
        <input
          ref={hourInputRef}
          type="text"
          inputMode="numeric"
          aria-label={`${ariaLabel} - Giờ`}
          value={hourDraft}
          onFocus={(event) => {
            setOpen(true);
            justFocusedHourRef.current = true;
            event.target.select();
          }}
          onMouseUp={(event) => {
            if (justFocusedHourRef.current) {
              event.preventDefault();
              justFocusedHourRef.current = false;
            }
          }}
          onChange={(event) => handleHourInput(event.target.value)}
          onBlur={() => {
            justFocusedHourRef.current = false;
            commitHour(hourDraft);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowUp") {
              event.preventDefault();
              stepHour(1);
            } else if (event.key === "ArrowDown") {
              event.preventDefault();
              stepHour(-1);
            } else if (event.key === ":" || event.key === "Enter") {
              event.preventDefault();
              commitHour(hourDraft);
              focusMinutes();
            }
          }}
          className="w-6 bg-transparent text-center font-bold outline-none selection:bg-[#2563EB] selection:text-white"
        />
        <span className="select-none opacity-60">:</span>
        <input
          ref={minuteInputRef}
          type="text"
          inputMode="numeric"
          aria-label={`${ariaLabel} - Phút`}
          value={minuteDraft}
          onFocus={(event) => {
            setOpen(true);
            justFocusedMinuteRef.current = true;
            event.target.select();
          }}
          onMouseUp={(event) => {
            if (justFocusedMinuteRef.current) {
              event.preventDefault();
              justFocusedMinuteRef.current = false;
            }
          }}
          onChange={(event) => handleMinuteInput(event.target.value)}
          onBlur={() => {
            justFocusedMinuteRef.current = false;
            commitMinute(minuteDraft);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowUp") {
              event.preventDefault();
              stepMinute(5);
            } else if (event.key === "ArrowDown") {
              event.preventDefault();
              stepMinute(-5);
            } else if (event.key === "Backspace" && minuteDraft === "") {
              hourInputRef.current?.focus();
              hourInputRef.current?.select();
            } else if (event.key === "Enter") {
              event.preventDefault();
              commitMinute(minuteDraft);
              setOpen(false);
            }
          }}
          className="w-6 bg-transparent text-center font-bold outline-none selection:bg-[#2563EB] selection:text-white"
        />
      </div>

      {open ? (
        <div
          onMouseDown={(event) => event.preventDefault()}
          className={`absolute bottom-full z-30 mb-1.5 w-[256px] rounded-2xl border border-[#CBD5E1] bg-white p-2.5 shadow-lg ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          <div className="mb-1.5 flex items-center justify-between">
            <p className="text-[11px] font-semibold text-[#64748B]">Chọn nhanh giờ</p>
            <span className="text-[10px] font-medium text-[#94A3B8]">Hoặc gõ trực tiếp</span>
          </div>
          <div className="grid grid-cols-6 gap-1">
            {GRID_HOURS.map((h) => {
              const active = h === activeHour;
              return (
                <button
                  key={h}
                  type="button"
                  onClick={() => {
                    setHourDraft(h);
                    onChange(`${h}:${activeMinute}`);
                  }}
                  className={`h-7 cursor-pointer rounded-lg text-xs font-bold tabular-nums transition ${
                    active ? "bg-[#2563EB] text-white" : "text-[#0F172A] hover:bg-[#EFF6FF] hover:text-[#2563EB]"
                  }`}
                >
                  {h}
                </button>
              );
            })}
          </div>

          <div className="mt-2.5 border-t border-[#F1F5F9] pt-2">
            <p className="mb-1.5 text-[11px] font-semibold text-[#64748B]">Chọn nhanh phút</p>
            <div className="grid grid-cols-6 gap-1">
              {GRID_MINUTES.map((m) => {
                const active = m === activeMinute;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setMinuteDraft(m);
                      onChange(`${activeHour}:${m}`);
                      setOpen(false);
                    }}
                    className={`h-7 cursor-pointer rounded-lg text-xs font-bold tabular-nums transition ${
                      active ? "bg-[#2563EB] text-white" : "bg-[#F8FAFC] text-[#0F172A] hover:bg-[#EFF6FF] hover:text-[#2563EB]"
                    }`}
                  >
                    :{m}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function ClassFormModal({
  title,
  room,
  defaultWeekday,
  defaultSlot,
  existingClasses = [],
  onClose,
  onSave,
  onDelete,
}: {
  title: string;
  room?: ClassRoom;
  defaultWeekday?: number;
  defaultSlot?: TimeSlot;
  existingClasses?: ClassRoom[];
  onClose: () => void;
  onSave: (room: ClassRoom) => void;
  onDelete?: (classId: string) => void;
}) {
  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-[#0F172A]/40 p-4 sm:items-center">
      <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <p className="font-heading text-lg font-extrabold">{title}</p>
          <button
            type="button"
            aria-label="Đóng"
            onClick={onClose}
            className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-[#64748B] transition hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <ClassFields
          initial={room}
          defaultWeekday={defaultWeekday}
          defaultSlot={defaultSlot}
          existingClasses={existingClasses}
          submitLabel={room ? "Lưu lớp" : "Tạo lớp"}
          onSubmit={(next) => onSave(room ? next : { ...next, id: `c${Date.now().toString(36)}` })}
          extra={
            room ? (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`Xóa lớp ${room.name}? Học sinh và điểm danh của lớp này cũng bị xóa.`)) {
                    onDelete?.(room.id);
                  }
                }}
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[#FECACA] bg-white px-3.5 text-sm font-semibold text-[#B91C1C] transition hover:bg-[#FEF2F2]"
              >
                <Trash2 className="h-4 w-4" />
                <span>Xóa lớp</span>
              </button>
            ) : null
          }
        />
      </div>
    </div>
  );
}

function ClassFields({
  initial,
  defaultWeekday,
  defaultSlot,
  existingClasses = [],
  submitLabel,
  onSubmit,
  extra,
}: {
  initial?: ClassRoom;
  defaultWeekday?: number;
  defaultSlot?: TimeSlot;
  existingClasses?: ClassRoom[];
  submitLabel: string;
  onSubmit: (room: ClassRoom) => void;
  extra?: ReactNode;
}) {
  const initialSessions = initial?.sessions ?? [];
  const hasDifferentTimes =
    initialSessions.length > 1 &&
    initialSessions.some((s) => s.start !== initialSessions[0].start || s.end !== initialSessions[0].end);

  const [name, setName] = useState(initial?.name ?? "");
  const [fee, setFee] = useState(initial?.fee ?? 150000);
  const [billingMode, setBillingMode] = useState<BillingMode>(initial?.billingMode ?? "postpaid");
  const [plannedSessions, setPlannedSessions] = useState(initial?.plannedSessions ?? 8);
  const [packageSize, setPackageSize] = useState(initial?.packageSize ?? 8);

  const [selectedDays, setSelectedDays] = useState<number[]>(() => {
    if (initialSessions.length > 0) {
      return [...new Set(initialSessions.map((s) => s.weekday))].sort((a, b) => a - b);
    }
    return typeof defaultWeekday === "number" ? [defaultWeekday] : [];
  });
  const [splitDays, setSplitDays] = useState<boolean>(hasDifferentTimes);
  const [sharedSlot, setSharedSlot] = useState<TimeSlot>(() => ({
    start: initialSessions[0]?.start ?? defaultSlot?.start ?? "18:00",
    end: initialSessions[0]?.end ?? defaultSlot?.end ?? "20:00",
  }));
  const [perDaySlots, setPerDaySlots] = useState<Record<number, TimeSlot>>(() => {
    const fallback = defaultSlot ?? { start: "18:00", end: "20:00" };
    const map: Record<number, TimeSlot> = {};
    for (const day of WEEKDAYS) {
      const found = initialSessions.find((s) => s.weekday === day.id);
      map[day.id] = { start: found?.start ?? fallback.start, end: found?.end ?? fallback.end };
    }
    return map;
  });

  function toggleDay(weekday: number) {
    setSelectedDays((prev) => {
      if (prev.includes(weekday)) return prev.filter((id) => id !== weekday);
      setPerDaySlots((slots) => ({
        ...slots,
        [weekday]: slots[weekday] ?? { ...sharedSlot },
      }));
      return [...prev, weekday].sort((a, b) => a - b);
    });
  }

  function updateSlotWithAutoDuration(current: TimeSlot, nextStart: string): TimeSlot {
    const oldDuration = clock(current.end) - clock(current.start);
    const keepDuration = oldDuration > 0 && oldDuration <= 240 ? oldDuration : 120;
    return { start: nextStart, end: addMinutes(nextStart, keepDuration) };
  }

  function toggleSplitMode() {
    if (!splitDays) {
      setPerDaySlots((prev) => {
        const next = { ...prev };
        for (const dayId of selectedDays) {
          next[dayId] = { ...sharedSlot };
        }
        return next;
      });
      setSplitDays(true);
    } else {
      const firstId = selectedDays[0];
      if (firstId && perDaySlots[firstId]) {
        setSharedSlot({ ...perDaySlots[firstId] });
      }
      setSplitDays(false);
    }
  }

  const dayErrors = useMemo(() => {
    const errors: Record<number, string> = {};
    const others = existingClasses.filter((item) => item.id !== initial?.id);

    for (const weekday of selectedDays) {
      const slot = splitDays ? perDaySlots[weekday] ?? sharedSlot : sharedSlot;
      const startMin = clock(slot.start);
      const endMin = clock(slot.end);
      if (endMin <= startMin) {
        errors[weekday] = "Giờ kết thúc phải sau giờ bắt đầu.";
        continue;
      }
      for (const other of others) {
        const conflict = other.sessions.find(
          (session) => session.weekday === weekday && startMin < clock(session.end) && clock(session.start) < endMin,
        );
        if (conflict) {
          errors[weekday] = `Trùng lịch với lớp ${other.name} (${conflict.start}–${conflict.end})`;
          break;
        }
      }
    }

    return errors;
  }, [selectedDays, splitDays, sharedSlot, perDaySlots, existingClasses, initial?.id]);

  const hasErrors = Object.keys(dayErrors).length > 0;
  const sharedDuration = clock(sharedSlot.end) - clock(sharedSlot.start);

  return (
    <form
      className="space-y-3.5"
      onSubmit={(event) => {
        event.preventDefault();
        const nextName = name.trim();
        if (!nextName || hasErrors) return;
        const sessions: ClassSession[] = selectedDays.map((weekday) => {
          const slot = splitDays ? perDaySlots[weekday] ?? sharedSlot : sharedSlot;
          return { weekday, start: slot.start, end: slot.end };
        });
        onSubmit({
          id: initial?.id ?? "",
          name: nextName,
          subject: initial?.subject ?? "Toán",
          fee,
          sessions,
          plannedSessions,
          packageSize,
          billingMode,
        });
      }}
    >
      <label className="block text-xs font-medium text-[#475569]">
        Tên lớp
        <input value={name} onChange={(event) => setName(event.target.value)} spellCheck={false} autoCorrect="off" placeholder="Toán 12A1" autoFocus className="mt-1 h-10 w-full rounded-xl border border-[#E2E8F0] px-3 text-sm outline-none focus:border-[#2563EB]" />
      </label>
      <label className="block text-xs font-medium text-[#475569]">
        Đơn giá mỗi buổi (VNĐ)
        <input
          value={formatFeeInput(fee)}
          onChange={(event) => setFee(parseFee(event.target.value))}
          inputMode="numeric"
          className="mt-1 h-10 w-full rounded-xl border border-[#E2E8F0] px-3 text-sm outline-none focus:border-[#2563EB]"
        />
      </label>
      <label className="block text-xs font-medium text-[#475569]">
        Cách thu học phí
        <select value={billingMode} onChange={(event) => setBillingMode(event.target.value as BillingMode)} className="mt-1 h-10 w-full cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-2.5 text-sm outline-none focus:border-[#2563EB]">
          <option value="postpaid">Thu cuối tháng</option>
          <option value="prepaid_monthly">Thu đầu tháng</option>
          <option value="session_package">Thu theo gói</option>
        </select>
      </label>
      {billingMode === "prepaid_monthly" ? (
        <label className="block text-xs font-medium text-[#475569]">
          Buổi dự kiến trong tháng
          <input value={plannedSessions} onChange={(event) => setPlannedSessions(Number(event.target.value) || 0)} inputMode="numeric" className="mt-1 h-10 w-full rounded-xl border border-[#E2E8F0] px-3 text-sm" />
        </label>
      ) : null}
      {billingMode === "session_package" ? (
        <label className="block text-xs font-medium text-[#475569]">
          Số buổi trong một gói
          <input value={packageSize} onChange={(event) => setPackageSize(Number(event.target.value) || 0)} inputMode="numeric" className="mt-1 h-10 w-full rounded-xl border border-[#E2E8F0] px-3 text-sm" />
        </label>
      ) : null}

      <div className="space-y-2.5 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC]/70 p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-[#0F172A]">Ca học trong tuần</p>
          {selectedDays.length > 1 ? (
            <button
              type="button"
              onClick={toggleSplitMode}
              className="cursor-pointer text-xs font-semibold text-[#2563EB] hover:underline"
            >
              {splitDays ? "Dùng chung khung giờ" : "Chỉnh giờ riêng từng ngày"}
            </button>
          ) : null}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {WEEKDAYS.map((day) => {
            const active = selectedDays.includes(day.id);
            const invalid = Boolean(dayErrors[day.id]);
            return (
              <button
                key={day.id}
                type="button"
                aria-pressed={active}
                onClick={() => toggleDay(day.id)}
                className={`h-9 cursor-pointer rounded-xl border text-xs font-bold transition ${
                  invalid
                    ? "border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C]"
                    : active
                      ? "border-[#2563EB] bg-[#2563EB] text-white shadow-xs"
                      : "border-[#E2E8F0] bg-white text-[#475569] hover:border-[#2563EB] hover:text-[#2563EB]"
                }`}
              >
                {day.short}
              </button>
            );
          })}
        </div>

        {!splitDays ? (
          <div className="space-y-2 pt-0.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <TimeHybridPicker
                  value={sharedSlot.start}
                  invalid={hasErrors}
                  align="left"
                  ariaLabel="Giờ bắt đầu"
                  onChange={(nextStart) => setSharedSlot((prev) => updateSlotWithAutoDuration(prev, nextStart))}
                />
                <span className="text-xs font-bold text-[#94A3B8]">–</span>
                <TimeHybridPicker
                  value={sharedSlot.end}
                  invalid={hasErrors}
                  align="right"
                  ariaLabel="Giờ kết thúc"
                  onChange={(nextEnd) => setSharedSlot((prev) => ({ ...prev, end: nextEnd }))}
                />
              </div>

              <div className="inline-flex items-center gap-1">
                {[
                  { mins: 90, label: "90 phút" },
                  { mins: 120, label: "2 tiếng" },
                ].map((preset) => {
                  const active = sharedDuration === preset.mins;
                  return (
                    <button
                      key={preset.mins}
                      type="button"
                      onClick={() => setSharedSlot((prev) => ({ ...prev, end: addMinutes(prev.start, preset.mins) }))}
                      className={`h-8 cursor-pointer rounded-lg border px-2.5 text-[11px] font-semibold transition ${
                        active
                          ? "border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]"
                          : "border-[#E2E8F0] bg-white text-[#64748B] hover:border-[#CBD5E1] hover:text-[#0F172A]"
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {hasErrors ? (
              <div className="space-y-1">
                {selectedDays
                  .filter((dayId) => dayErrors[dayId])
                  .map((dayId) => {
                    const dayLabel = WEEKDAYS.find((d) => d.id === dayId)?.label ?? "";
                    return (
                      <p key={dayId} className="flex items-center gap-1 text-xs font-medium text-[#B91C1C]">
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {dayLabel}: {dayErrors[dayId]}
                        </span>
                      </p>
                    );
                  })}
              </div>
            ) : null}
          </div>
        ) : (
          <div className="space-y-2 pt-0.5">
            {selectedDays.length === 0 ? (
              <p className="py-2 text-center text-xs text-[#64748B]">Chọn thứ ở trên để xếp giờ từng buổi.</p>
            ) : (
              selectedDays.map((dayId) => {
                const day = WEEKDAYS.find((d) => d.id === dayId)!;
                const slot = perDaySlots[dayId] ?? sharedSlot;
                const rowError = dayErrors[dayId];
                return (
                  <div key={dayId} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5">
                      <span className="text-xs font-bold text-[#0F172A]">{day.label}</span>
                      <div className="flex items-center gap-1.5">
                        <TimeHybridPicker
                          value={slot.start}
                          invalid={Boolean(rowError)}
                          align="right"
                          ariaLabel={`Giờ bắt đầu ${day.label}`}
                          onChange={(nextStart) =>
                            setPerDaySlots((prev) => ({
                              ...prev,
                              [dayId]: updateSlotWithAutoDuration(slot, nextStart),
                            }))
                          }
                        />
                        <span className="text-xs font-bold text-[#94A3B8]">–</span>
                        <TimeHybridPicker
                          value={slot.end}
                          invalid={Boolean(rowError)}
                          align="right"
                          ariaLabel={`Giờ kết thúc ${day.label}`}
                          onChange={(nextEnd) =>
                            setPerDaySlots((prev) => ({
                              ...prev,
                              [dayId]: { ...slot, end: nextEnd },
                            }))
                          }
                        />
                      </div>
                    </div>
                    {rowError ? (
                      <p className="flex items-center gap-1 pl-1 text-xs font-medium text-[#B91C1C]">
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                        <span>{rowError}</span>
                      </p>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        {extra}
        <button
          type="submit"
          disabled={hasErrors}
          className="ml-auto h-10 cursor-pointer rounded-xl bg-[#2563EB] px-5 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
