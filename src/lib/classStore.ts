"use client";

import { useEffect, useRef, useState } from "react";
import { classes as sampleClasses, exam as samplePaper, mockAttemptsFor, studentsIn, type DemoAttempt, type DemoStudent } from "@/data/mockDemoData";
import { normalizeStatus, type AttendanceBase, type BillingMode, type TodayStatus } from "@/lib/billing";
import { detectHonorific, type Honorific } from "@/lib/honorific";
import type { Choice } from "@/lib/grading";
import { getSupabase } from "@/lib/supabaseClient";

export type StoredStudent = DemoStudent & { classId: string; note?: string };

export type ClassSession = {
  weekday: number;
  start: string;
  end: string;
};

export type ClassRoom = {
  id: string;
  name: string;
  subject: string;
  fee: number;
  sessions: ClassSession[];
  plannedSessions: number;
  packageSize: number;
  billingMode: BillingMode;
};

export type PlanTier = "trial" | "plus" | "pro" | "plus_yearly" | "pro_yearly";

export type DemoTab = "classroom" | "grade" | "tuition";

export type WorkspaceProfile = {
  teacherName: string;
  subject: string;
  trialStartedAt?: string;
  planTier?: PlanTier;
  honorific?: Honorific;
  email?: string;
  avatarUrl?: string;
};

export type StoredExam = {
  id: string;
  slug: string;
  classId: string;
  title: string;
  date: string;
  part1: Choice[];
  part2: [boolean, boolean, boolean, boolean][];
  part3: string[];
  accepting?: boolean;
  reveal?: boolean;
};

export function examSlug(exam: { id: string; slug?: string }) {
  const raw = (exam.slug || exam.id).toLowerCase().replace(/[^a-z0-9]/g, "");
  return raw.slice(0, 24) || "bai";
}

export function trialDaysLeft(profile: WorkspaceProfile | null, now = Date.now()) {
  if (!profile) return 7;
  const started = profile.trialStartedAt ? new Date(profile.trialStartedAt).getTime() : now;
  const left = Math.ceil((started + 7 * 24 * 60 * 60 * 1000 - now) / (24 * 60 * 60 * 1000));
  return Math.max(0, Math.min(7, left));
}

export function hasYearPlan(profile: WorkspaceProfile | null) {
  const tier = profile?.planTier;
  return tier === "plus" || tier === "pro" || tier === "plus_yearly" || tier === "pro_yearly";
}

export function canUseGrade(profile: WorkspaceProfile | null, now = Date.now()) {
  const tier = profile?.planTier;
  if (tier === "pro" || tier === "pro_yearly") return true;
  if (tier === "plus" || tier === "plus_yearly") return false;
  return trialDaysLeft(profile, now) > 0;
}

export type PaymentStatus = "unsent" | "sent" | "paid";
export type PaymentMethod = "transfer" | "cash";

export type PaymentRecord = {
  id: string;
  tenantId: string;
  classId: string;
  studentId: string;
  billingPeriod: string;
  sessionsCount: number;
  amount: number;
  status: PaymentStatus;
  paymentMethod: PaymentMethod | null;
  paidAt: string | null;
  note: string;
  previousStatus?: PaymentStatus;
  packageCredit?: number;
  paidHistory?: string[];
};

export const BILLING_PERIODS = ["Tháng 12/2026", "Tháng 11/2026", "Tháng 10/2026"] as const;

export type QrDisplayMode = "auto" | "upload" | "hidden";

export type ClassSlipSettings = {
  feePerSession: number;
  periodSessions: number | null;
  cardTitle: string;
  footerNote: string;
  noteTemplate: string;
};

export type StudentFeeOverride = {
  billableSessions: number | null;
  adjustment: number;
  reason: string;
};

export type PaymentSetup = {
  bankBin: string;
  bankAccount: string;
  customQrUrl: string | null;
  qrMode: QrDisplayMode;
  classes: Record<string, ClassSlipSettings>;
  overrides: Record<string, StudentFeeOverride>;
};

export const DEFAULT_CARD_TITLE = "PHIẾU BÁO HỌC PHÍ";
const LEGACY_CARD_TITLE = "THÔNG BÁO CHUYÊN CẦN & CHI PHÍ";
export const DEFAULT_NOTE_TEMPLATE = "[Ten Hoc Sinh] [Ma Lop]";

export const DEFAULT_PAYMENT_SETUP: PaymentSetup = {
  bankBin: "970422",
  bankAccount: "0987654321",
  customQrUrl: null,
  qrMode: "auto",
  classes: {},
  overrides: {},
};

export function classSlipSettings(setup: PaymentSetup, classId: string, fallbackFee: number): ClassSlipSettings {
  const saved = setup.classes[classId];
  return {
    feePerSession: saved?.feePerSession ?? fallbackFee,
    periodSessions: saved?.periodSessions ?? null,
    cardTitle: !saved?.cardTitle || saved.cardTitle === LEGACY_CARD_TITLE ? DEFAULT_CARD_TITLE : saved.cardTitle,
    footerNote: saved?.footerNote ?? "",
    noteTemplate: saved?.noteTemplate || DEFAULT_NOTE_TEMPLATE,
  };
}

type RoomState = {
  profile: WorkspaceProfile | null;
  classes: ClassRoom[];
  dismissedGuides: string[];
  students: StoredStudent[];
  attendance: Record<string, TodayStatus>;
  scores: Record<string, number>;
  attempts: DemoAttempt[];
  exams: StoredExam[];
  payments: PaymentRecord[];
  paymentSetup: PaymentSetup;
};

export function localISODate(date = new Date()) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

export function attendanceKey(classId: string, studentId: string, date: string) {
  return `${classId}:${studentId}:${date}`;
}

export function sessionMarks(
  attendance: Record<string, TodayStatus>,
  classId: string,
  studentId: string,
): { date: string; status: TodayStatus }[] {
  const prefix = `${classId}:${studentId}:`;
  return Object.entries(attendance)
    .filter(([key]) => key.startsWith(prefix))
    .map(([key, status]) => ({ date: key.slice(prefix.length), status: normalizeStatus(status) }))
    .filter((item): item is { date: string; status: TodayStatus } => Boolean(item.status))
    .filter((item) => /^\d{4}-\d{2}-\d{2}$/.test(item.date))
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function readStatus(
  attendance: Record<string, TodayStatus>,
  classId: string,
  studentId: string,
  date: string,
): TodayStatus | undefined {
  return normalizeStatus(attendance[attendanceKey(classId, studentId, date)] ?? attendance[`${classId}:${studentId}`]);
}

const KEY = "nextclass-workspace-v2";
const EVENT = "nextclass-class";

export function paymentId(classId: string, studentId: string, billingPeriod: string) {
  const match = billingPeriod.match(/(\d{1,2})\/(\d{4})/);
  const slug = match ? `${match[2]}-${match[1].padStart(2, "0")}` : billingPeriod;
  return `${classId}:${studentId}:${slug}`;
}

function seedPayments(): PaymentRecord[] {
  const periods = [
    { label: "Tháng 10/2026", paidAt: "2026-10-31T19:40:00+07:00", open: "paid" as const },
    { label: "Tháng 11/2026", paidAt: "2026-11-28T20:10:00+07:00", open: "paid" as const },
    { label: "Tháng 12/2026", paidAt: "2026-12-02T18:15:00+07:00", open: "current" as const },
  ];
  return sampleClasses.flatMap((room) =>
    studentsIn(room.id).flatMap((student, index) =>
      periods.map((period) => {
        const sessionsCount = index % 3 === 0 ? 7 : 8;
        let status: PaymentStatus = "paid";
        if (period.open === "current") {
          if (index <= 1) status = "paid";
          else if (index <= 4) status = "sent";
          else status = "unsent";
        } else if (period.label.startsWith("Tháng 11") && index >= 10) {
          status = "sent";
        }
        const paid = status === "paid";
        const note =
          paid && student.id === "s1" && period.label.startsWith("Tháng 10")
            ? "Mẹ bé Khang CK"
            : paid && student.id === "s2" && period.label.startsWith("Tháng 11")
              ? "Bố đưa tiền mặt cuối buổi"
              : "";
        return {
          id: paymentId(room.id, student.id, period.label),
          tenantId: "demo",
          classId: room.id,
          studentId: student.id,
          billingPeriod: period.label,
          sessionsCount,
          amount: sessionsCount * room.fee,
          status,
          paymentMethod: paid ? (index % 4 === 0 ? "cash" : "transfer") : null,
          paidAt: paid ? period.paidAt : null,
          note,
        } satisfies PaymentRecord;
      }),
    ),
  );
}

export function emptyRoom(): RoomState {
  return {
    profile: null,
    classes: [],
    dismissedGuides: [],
    students: [],
    attendance: {},
    scores: {},
    attempts: [],
    exams: [],
    payments: [],
    paymentSetup: { ...DEFAULT_PAYMENT_SETUP, bankBin: "", bankAccount: "", customQrUrl: null },
  };
}

const SAMPLE_SESSIONS: Record<string, ClassSession[]> = {
  "12a1": [
    { weekday: 1, start: "18:00", end: "20:00" },
    { weekday: 4, start: "18:00", end: "20:00" },
  ],
  "9a": [
    { weekday: 2, start: "18:00", end: "19:30" },
    { weekday: 5, start: "18:00", end: "19:30" },
  ],
};

function isoDate(date: Date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function sampleAttendance(classId: string, student: DemoStudent, weekdays: number[]) {
  const marks: TodayStatus[] = [
    ...Array.from({ length: student.attended }, () => "present" as const),
    ...Array.from({ length: student.absent }, () => "absent" as const),
  ];
  const attendance: Record<string, TodayStatus> = {};
  const cursor = new Date(2026, 10, 30, 12);
  let index = marks.length - 1;
  while (index >= 0 && cursor.getFullYear() >= 2026) {
    const weekday = cursor.getDay() === 0 ? 7 : cursor.getDay();
    if (weekdays.includes(weekday)) {
      attendance[attendanceKey(classId, student.id, isoDate(cursor))] = marks[index];
      index -= 1;
    }
    cursor.setDate(cursor.getDate() - 1);
  }
  return attendance;
}

function sampleExams(classId: string): StoredExam[] {
  const key = {
    part1: samplePaper.part1.map((question) => question.answer),
    part2: samplePaper.part2.map((question) => [...question.answers] as [boolean, boolean, boolean, boolean]),
    part3: samplePaper.part3.map((question) => question.answer),
  };
  return [
    { id: `${classId}:ks01`, slug: `${classId}ks01`, classId, title: "Đề khảo sát Hàm số & Đạo hàm - Số 01", date: "2026-12-01", ...key },
    { id: `${classId}:gk1`, slug: `${classId}gk1`, classId, title: "Đề giữa kỳ I - Hàm số", date: "2026-11-15", ...key },
  ];
}

export function sampleRoom(profile: WorkspaceProfile | null): RoomState {
  const classes: ClassRoom[] = sampleClasses.map((item) => ({
    id: item.id,
    name: item.name,
    subject: "Toán",
    fee: item.fee,
    sessions: SAMPLE_SESSIONS[item.id] ?? [],
    plannedSessions: item.plannedSessions,
    packageSize: item.packageSize,
    billingMode: "postpaid",
  }));
  const students = classes.flatMap((item) => studentsIn(item.id).map((student) => ({ ...student, classId: item.id, note: "" })));
  const attendance = students.reduce<Record<string, TodayStatus>>((all, student) => {
    const weekdays = classes.find((item) => item.id === student.classId)?.sessions.map((session) => session.weekday) ?? [];
    return { ...all, ...sampleAttendance(student.classId, student, weekdays) };
  }, {});
  return {
    profile: profile ?? { teacherName: "Thầy Minh Quân", subject: "Toán", trialStartedAt: new Date().toISOString(), planTier: "trial" },
    classes,
    dismissedGuides: [],
    students,
    attendance,
    scores: {},
    attempts: classes.flatMap((item) =>
      [...mockAttemptsFor(item.id, "ks01"), ...mockAttemptsFor(item.id, "gk1")].map((attempt) => ({
        ...attempt,
        examId: `${item.id}:${attempt.examId}`,
      })),
    ),
    exams: classes.flatMap((item) => sampleExams(item.id)),
    payments: seedPayments(),
    paymentSetup: DEFAULT_PAYMENT_SETUP,
  };
}

export function countMarks(marks: { status: string }[]): AttendanceBase {
  let attended = 0;
  let absent = 0;
  for (const mark of marks) {
    const status = normalizeStatus(mark.status);
    if (status === "present") attended += 1;
    else if (status === "absent") absent += 1;
  }
  return { attended, absent };
}

function normalizeClass(room: ClassRoom): ClassRoom {
  const mode = room.billingMode === "prepaid_monthly" || room.billingMode === "session_package" ? room.billingMode : "postpaid";
  return {
    ...room,
    billingMode: mode,
    sessions: room.sessions ?? [],
    plannedSessions: room.plannedSessions || 8,
    packageSize: room.packageSize || 8,
  };
}

function normalizeProfile(profile?: WorkspaceProfile | null): WorkspaceProfile | null {
  if (!profile?.teacherName) return null;
  const planTier =
    profile.planTier === "plus" || profile.planTier === "pro" || profile.planTier === "plus_yearly" || profile.planTier === "pro_yearly"
      ? profile.planTier
      : "trial";
  const honorific = profile.honorific === "co" || profile.honorific === "thay" ? profile.honorific : detectHonorific(profile.teacherName) ?? undefined;
  return {
    teacherName: profile.teacherName,
    subject: profile.subject || "Toán",
    trialStartedAt: profile.trialStartedAt,
    planTier,
    honorific,
    email: profile.email,
    avatarUrl: profile.avatarUrl,
  };
}

function normalizeExam(exam: StoredExam): StoredExam {
  return { ...exam, slug: examSlug(exam), accepting: exam.accepting !== false, reveal: exam.reveal === true };
}

function normalizePaymentSetup(raw?: Partial<PaymentSetup>): PaymentSetup {
  const qrMode = raw?.qrMode === "upload" || raw?.qrMode === "hidden" || raw?.qrMode === "auto" ? raw.qrMode : raw?.customQrUrl ? "upload" : "auto";
  return {
    bankBin: raw?.bankBin ?? DEFAULT_PAYMENT_SETUP.bankBin,
    bankAccount: raw?.bankAccount ?? DEFAULT_PAYMENT_SETUP.bankAccount,
    customQrUrl: raw?.customQrUrl ?? null,
    qrMode,
    classes: raw?.classes ?? {},
    overrides: raw?.overrides ?? {},
  };
}

export function loadRoom(): RoomState {
  if (typeof window === "undefined") return emptyRoom();
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return emptyRoom();
    const parsed = JSON.parse(raw) as Partial<RoomState>;
    return {
      profile: normalizeProfile(parsed.profile),
      classes: (parsed.classes ?? []).map(normalizeClass),
      dismissedGuides: parsed.dismissedGuides ?? [],
      students: parsed.students ?? [],
      attendance: Object.fromEntries(
        Object.entries(parsed.attendance ?? {}).flatMap(([key, status]) => {
          const next = normalizeStatus(status);
          return next ? [[key, next] as const] : [];
        }),
      ),
      scores: parsed.scores ?? {},
      attempts: parsed.attempts ?? [],
      exams: (parsed.exams ?? []).map(normalizeExam),
      payments: parsed.payments ?? [],
      paymentSetup: normalizePaymentSetup(parsed.paymentSetup),
    };
  } catch {
    return emptyRoom();
  }
}

function saveRoom(next: RoomState) {
  window.localStorage.setItem(KEY, JSON.stringify(next));
  window.dispatchEvent(new Event(EVENT));
  void syncSupabase(next);
}

export function useClassRoom() {
  const [state, setState] = useState<RoomState>(emptyRoom);
  const [ready, setReady] = useState(false);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    const sync = () => {
      const next = loadRoom();
      stateRef.current = next;
      setState(next);
    };
    sync();
    setReady(true);
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  function update(recipe: (current: RoomState) => RoomState) {
    const next = recipe(stateRef.current);
    stateRef.current = next;
    setState(next);
    saveRoom(next);
  }

  return {
    ready,
    state,
    studentsFor(classId: string) {
      return state.students.filter((student) => student.classId === classId);
    },
    setProfile(profile: WorkspaceProfile) {
      update((current) => ({
        ...current,
        profile: {
          teacherName: profile.teacherName,
          subject: profile.subject || current.profile?.subject || "Toán",
          trialStartedAt: current.profile?.trialStartedAt ?? new Date().toISOString(),
          planTier: current.profile?.planTier ?? "trial",
          honorific: profile.honorific ?? current.profile?.honorific ?? detectHonorific(profile.teacherName) ?? undefined,
          email: profile.email ?? current.profile?.email,
          avatarUrl: profile.avatarUrl ?? current.profile?.avatarUrl,
        },
      }));
    },
    dismissGuide(id: string) {
      update((current) => ({
        ...current,
        dismissedGuides: current.dismissedGuides.includes(id) ? current.dismissedGuides : [...current.dismissedGuides, id],
      }));
    },
    saveClass(room: ClassRoom) {
      update((current) => {
        const index = current.classes.findIndex((item) => item.id === room.id);
        const next = [...current.classes];
        if (index >= 0) next[index] = room;
        else next.push(room);
        return { ...current, classes: next };
      });
    },
    deleteClass(classId: string) {
      update((current) => ({
        ...current,
        classes: current.classes.filter((item) => item.id !== classId),
        students: current.students.filter((item) => item.classId !== classId),
        attempts: current.attempts.filter((item) => item.classId !== classId),
        exams: current.exams.filter((item) => item.classId !== classId),
        payments: current.payments.filter((item) => item.classId !== classId),
        scores: Object.fromEntries(Object.entries(current.scores).filter(([key]) => !key.startsWith(`${classId}:`))),
        attendance: Object.fromEntries(Object.entries(current.attendance).filter(([key]) => !key.startsWith(`${classId}:`))),
      }));
    },
    deleteStudent(classId: string, studentId: string) {
      update((current) => ({
        ...current,
        students: current.students.filter((item) => !(item.classId === classId && item.id === studentId)),
        attempts: current.attempts.filter((item) => !(item.classId === classId && item.studentId === studentId)),
        attendance: Object.fromEntries(
          Object.entries(current.attendance).filter(([key]) => !key.startsWith(`${classId}:${studentId}:`) && key !== `${classId}:${studentId}`),
        ),
      }));
    },
    addStudents(classId: string, rows: { name: string; phone: string; note?: string }[]) {
      update((current) => ({
        ...current,
        students: [
          ...current.students,
          ...rows.map((row, index) => ({
            id: `st-${Date.now().toString(36)}-${index}`,
            classId,
            name: row.name,
            phone: row.phone,
            note: row.note ?? "",
            attended: 0,
            absent: 0,
            remainingSessions: 0,
          })),
        ],
      }));
    },
    loadSample() {
      update((current) => sampleRoom(current.profile));
    },
    setStatus(classId: string, studentId: string, date: string, status: TodayStatus) {
      const key = attendanceKey(classId, studentId, date);
      update((current) => ({
        ...current,
        attendance: { ...current.attendance, [key]: status },
      }));
    },
    setExamAccess(examId: string, patch: { accepting?: boolean; reveal?: boolean }) {
      update((current) => ({
        ...current,
        exams: current.exams.map((item) => (item.id === examId ? { ...item, ...patch } : item)),
      }));
    },
    markAll(classId: string, date: string, studentIds: string[], status: TodayStatus) {
      update((current) => {
        const attendance = { ...current.attendance };
        for (const studentId of studentIds) attendance[attendanceKey(classId, studentId, date)] = status;
        return { ...current, attendance };
      });
    },
    setScore(classId: string, studentId: string, score: number) {
      update((current) => ({
        ...current,
        scores: { ...current.scores, [`${classId}:${studentId}`]: score },
      }));
    },
    saveStudent(student: StoredStudent) {
      update((current) => {
        const index = current.students.findIndex((item) => item.classId === student.classId && item.id === student.id);
        const students = [...current.students];
        if (index >= 0) students[index] = student;
        else students.push(student);
        return { ...current, students };
      });
    },
    saveExam(exam: StoredExam) {
      update((current) => {
        const index = current.exams.findIndex((item) => item.id === exam.id);
        const exams = [...current.exams];
        if (index >= 0) exams[index] = exam;
        else exams.unshift(exam);
        return { ...current, exams };
      });
    },
    addAttempt(attempt: DemoAttempt) {
      update((current) => ({ ...current, attempts: [attempt, ...current.attempts.filter((item) => item.id !== attempt.id)] }));
    },
    markSent(classId: string, studentId: string, billingPeriod: string, sessionsCount: number, amount: number) {
      update((current) => {
        const id = paymentId(classId, studentId, billingPeriod);
        const existing = current.payments.find((item) => item.id === id);
        if (existing?.status === "paid" || existing?.status === "sent") return current;
        const next: PaymentRecord = {
          id,
          tenantId: "demo",
          classId,
          studentId,
          billingPeriod,
          sessionsCount: existing?.sessionsCount ?? sessionsCount,
          amount: existing?.amount ?? amount,
          status: "sent",
          paymentMethod: null,
          paidAt: null,
          note: existing?.note ?? "",
          previousStatus: "unsent",
        };
        const payments = existing ? current.payments.map((item) => (item.id === id ? next : item)) : [next, ...current.payments];
        return { ...current, payments };
      });
    },
    confirmPayment(input: {
      classId: string;
      studentId: string;
      billingPeriod: string;
      sessionsCount: number;
      amount: number;
      paymentMethod: PaymentMethod;
      note: string;
      packageCredit: number;
    }) {
      update((current) => {
        const id = paymentId(input.classId, input.studentId, input.billingPeriod);
        const existing = current.payments.find((item) => item.id === id);
        const alreadyPaid = existing?.status === "paid";
        const next: PaymentRecord = {
          id,
          tenantId: "demo",
          classId: input.classId,
          studentId: input.studentId,
          billingPeriod: input.billingPeriod,
          sessionsCount: input.sessionsCount,
          amount: input.amount,
          status: "paid",
          paymentMethod: input.paymentMethod,
          paidAt: alreadyPaid ? existing.paidAt : new Date().toISOString(),
          note: input.note,
          previousStatus: alreadyPaid ? existing.previousStatus : (existing?.status ?? "unsent"),
          packageCredit: alreadyPaid ? existing.packageCredit : input.packageCredit,
        };
        const payments = existing ? current.payments.map((item) => (item.id === id ? next : item)) : [next, ...current.payments];
        const credit = alreadyPaid ? 0 : input.packageCredit;
        const students =
          credit > 0
            ? current.students.map((student) =>
                student.classId === input.classId && student.id === input.studentId
                  ? { ...student, remainingSessions: student.remainingSessions + credit }
                  : student,
              )
            : current.students;
        return { ...current, payments, students };
      });
    },
    editPaymentNote(id: string, note: string) {
      update((current) => ({
        ...current,
        payments: current.payments.map((item) => (item.id === id ? { ...item, note } : item)),
      }));
    },
    togglePaid(input: {
      classId: string;
      studentId: string;
      billingPeriod: string;
      sessionsCount: number;
      amount: number;
      paid: boolean;
      packageCredit?: number;
    }) {
      update((current) => {
        const id = paymentId(input.classId, input.studentId, input.billingPeriod);
        const existing = current.payments.find((item) => item.id === id);
        const history = [...(existing?.paidHistory ?? [])];
        if (existing?.paidAt && !history.includes(existing.paidAt)) history.push(existing.paidAt);
        const now = new Date().toISOString();
        if (input.paid) history.push(now);
        const wasPaid = existing?.status === "paid";
        const applied = existing?.packageCredit ?? 0;
        const credit = input.paid ? input.packageCredit ?? applied : 0;
        const delta = input.paid && !wasPaid ? credit : !input.paid && wasPaid ? -applied : 0;
        const next: PaymentRecord = {
          id,
          tenantId: "demo",
          classId: input.classId,
          studentId: input.studentId,
          billingPeriod: input.billingPeriod,
          sessionsCount: input.sessionsCount,
          amount: input.amount,
          status: input.paid ? "paid" : "unsent",
          paymentMethod: input.paid ? existing?.paymentMethod ?? "transfer" : null,
          paidAt: input.paid ? now : null,
          note: existing?.note ?? "",
          previousStatus: existing?.status,
          packageCredit: credit,
          paidHistory: history,
        };
        const payments = existing ? current.payments.map((item) => (item.id === id ? next : item)) : [next, ...current.payments];
        const students =
          delta === 0
            ? current.students
            : current.students.map((student) =>
                student.classId === input.classId && student.id === input.studentId
                  ? { ...student, remainingSessions: Math.max(0, student.remainingSessions + delta) }
                  : student,
              );
        return { ...current, payments, students };
      });
    },
    setPaymentSetup(patch: Partial<PaymentSetup>) {
      update((current) => ({
        ...current,
        paymentSetup: { ...DEFAULT_PAYMENT_SETUP, ...current.paymentSetup, ...patch },
      }));
    },
    undoPayment(id: string) {
      update((current) => {
        const existing = current.payments.find((item) => item.id === id);
        if (!existing || existing.status !== "paid") return current;
        const credit = existing.packageCredit ?? 0;
        const restored: PaymentRecord = {
          ...existing,
          status: existing.previousStatus ?? "sent",
          paymentMethod: null,
          paidAt: null,
          note: "",
          packageCredit: 0,
          previousStatus: undefined,
        };
        return {
          ...current,
          payments: current.payments.map((item) => (item.id === id ? restored : item)),
          students:
            credit > 0
              ? current.students.map((student) =>
                  student.classId === existing.classId && student.id === existing.studentId
                    ? { ...student, remainingSessions: Math.max(0, student.remainingSessions - credit) }
                    : student,
                )
              : current.students,
        };
      });
    },
  };
}

async function syncSupabase(state: RoomState) {
  try {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;
    await pushWorkspace(supabase, state, userData.user.id);
  } catch {
    // Máy dùng thử vẫn giữ localStorage khi chưa đăng nhập hoặc bảng chưa khớp.
  }
}

async function pushWorkspace(supabase: NonNullable<ReturnType<typeof getSupabase>>, state: RoomState, userId: string) {
  const students = state.students.map((student) => ({
    id: `${student.classId}:${student.id}`,
    class_id: student.classId,
    full_name: student.name,
    parent_phone: student.phone,
    attended: student.attended,
    absent: student.absent,
    remaining_sessions: student.remainingSessions,
    owner_id: userId,
  }));
  await supabase.from("students").upsert(students);
  const attendance = Object.entries(state.attendance).flatMap(([key, status]) => {
    const next = normalizeStatus(status);
    if (!next) return [];
    const [classId, studentId, sessionDate] = key.split(":");
    const date = sessionDate ?? localISODate();
    return [{
      id: `${classId}:${studentId}:${date}`,
      class_id: classId,
      student_id: `${classId}:${studentId}`,
      session_date: date,
      status: next,
      owner_id: userId,
    }];
  });
  if (attendance.length) await supabase.from("attendance_records").upsert(attendance);
  const scores = Object.entries(state.scores).map(([key, score]) => {
    const [classId, studentId] = key.split(":");
    return {
      id: key,
      class_id: classId,
      student_id: `${classId}:${studentId}`,
      score,
      owner_id: userId,
    };
  });
  if (scores.length) await supabase.from("exam_results").upsert(scores);
  const payments = state.payments.map((item) => ({
    id: item.id,
    tenant_id: item.tenantId,
    class_id: item.classId,
    student_id: `${item.classId}:${item.studentId}`,
    billing_period: item.billingPeriod,
    sessions_count: item.sessionsCount,
    amount: item.amount,
    status: item.status,
    payment_method: item.paymentMethod,
    paid_at: item.paidAt,
    note: item.note,
    owner_id: userId,
  }));
  if (payments.length) await supabase.from("payment_records").upsert(payments);
  const { data } = await supabase.from("tenants").select("id").eq("owner_id", userId).limit(1);
  const tenantId = data?.[0]?.id;
  if (!tenantId) return;
  await supabase
    .from("tenants")
    .update({
      bank_bin: state.paymentSetup.bankBin,
      bank_account: state.paymentSetup.bankAccount,
      custom_qr_url: state.paymentSetup.customQrUrl,
    })
    .eq("id", tenantId);
}
