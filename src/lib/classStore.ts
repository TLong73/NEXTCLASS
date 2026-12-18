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
  phone?: string;
  avatarUrl?: string;
};

export type StoredExam = {
  id: string;
  slug: string;
  classId: string;
  title: string;
  date: string;
  part1Point?: number;
part2Point?: number;
part3Point?: number;
  part1: Choice[];
  part2: [boolean, boolean, boolean, boolean][];
  part3: string[];
  accepting?: boolean;
  statusChoice?: "scheduled" | "open" | "closed";
  reveal?: boolean;
  examFileUrl?: string;
  examFileName?: string;
  examFileType?: "pdf" | "image";
  essay?: unknown;
};

export function examSlug(exam: { id: string; slug?: string }) {
  const raw = (exam.slug || exam.id).toLowerCase().replace(/[^a-z0-9]/g, "");
  return raw.slice(0, 24) || "bai";
}

export function trialDaysLeft(profile: WorkspaceProfile | null, now = Date.now()) {
  if (!profile) return 30;
  const started = profile.trialStartedAt ? new Date(profile.trialStartedAt).getTime() : now;
  const left = Math.ceil((started + 30 * 24 * 60 * 60 * 1000 - now) / (24 * 60 * 60 * 1000));
  return Math.max(0, Math.min(30, left));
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
    phone: profile.phone,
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

export function applyAccountPatch(patch: {
  teacherName?: string;
  subject?: string;
  email?: string;
  phone?: string;
  planTier?: PlanTier;
  bankBin?: string;
  bankAccount?: string;
  bankAccountName?: string;
}) {
  const current = loadRoom();
  const paymentSetup = {
    ...current.paymentSetup,
    bankBin: patch.bankBin ?? current.paymentSetup.bankBin,
    bankAccount: patch.bankAccount ?? current.paymentSetup.bankAccount,
  } as PaymentSetup & { bankAccountName?: string };
  if (patch.bankAccountName !== undefined) paymentSetup.bankAccountName = patch.bankAccountName;
  const next: RoomState = {
    ...current,
    profile: current.profile
      ? {
          ...current.profile,
          teacherName: patch.teacherName || current.profile.teacherName,
          subject: patch.subject || current.profile.subject,
          email: patch.email ?? current.profile.email,
          phone: patch.phone ?? current.profile.phone,
          planTier: patch.planTier ?? current.profile.planTier,
        }
      : {
          teacherName: patch.teacherName || "",
          subject: patch.subject || "Toán",
          email: patch.email,
          phone: patch.phone,
          planTier: patch.planTier ?? "trial",
          trialStartedAt: new Date().toISOString(),
        },
    paymentSetup,
  };
  saveRoom(next);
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
          trialStartedAt: profile.trialStartedAt ?? current.profile?.trialStartedAt ?? new Date().toISOString(),
          planTier: profile.planTier ?? current.profile?.planTier ?? "trial",
          honorific: profile.honorific ?? current.profile?.honorific ?? detectHonorific(profile.teacherName) ?? undefined,
          email: profile.email ?? current.profile?.email,
          phone: profile.phone ?? current.profile?.phone,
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
    setExamAccess(examId: string, patch: { accepting?: boolean; reveal?: boolean; statusChoice?: StoredExam["statusChoice"] }) {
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
  const profilePatch: Record<string, string> = {};
  if (state.profile?.teacherName) profilePatch.name = state.profile.teacherName;
  if (state.profile?.subject) profilePatch.subject = state.profile.subject;
  if (state.profile?.phone) profilePatch.phone = state.profile.phone;
  if (state.profile?.email) profilePatch.email = state.profile.email;
  if (Object.keys(profilePatch).length) await supabase.from("tenants").update(profilePatch).eq("owner_id", userId);
  await syncWorkspaceTables(supabase, state, userId);
}

const skippedTables = new Set<string>();

function stableUuid(value: string) {
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193);
    h2 = Math.imul(h2 ^ code, 0x01000193);
  }
  const hex = (n: number) => (n >>> 0).toString(16).padStart(8, "0");
  const raw = `${hex(h1)}${hex(h2)}${hex(h1 ^ h2)}${hex(h2 ^ 0x9e3779b9)}`.slice(0, 32);
  return `${raw.slice(0, 8)}-${raw.slice(8, 12)}-4${raw.slice(13, 16)}-a${raw.slice(17, 20)}-${raw.slice(20, 32)}`;
}

async function tryUpsert(supabase: NonNullable<ReturnType<typeof getSupabase>>, table: string, rows: object[]) {
  if (!rows.length || skippedTables.has(table)) return;
  const { error } = await supabase.from(table).upsert(rows);
  if (error) skippedTables.add(table);
}

async function syncWorkspaceTables(
  supabase: NonNullable<ReturnType<typeof getSupabase>>,
  state: RoomState,
  userId: string,
) {
  const classId = (localId: string) => stableUuid(`${userId}:class:${localId}`);
  const studentId = (localClassId: string, localStudentId: string) => stableUuid(`${userId}:student:${localClassId}:${localStudentId}`);
  const classIds = new Set(state.classes.map((room) => room.id));

  await tryUpsert(
    supabase,
    "classes",
    state.classes.map((room) => ({
      id: classId(room.id),
      owner_id: userId,
      name: room.name,
      subject: room.subject || state.profile?.subject || "Toán",
      grade: "",
      schedule: room.sessions ?? [],
      price_per_session: room.fee,
      billing_mode: room.billingMode,
      package_size: room.packageSize || 8,
    })),
  );
  await tryUpsert(
    supabase,
    "students",
    state.students
      .filter((student) => classIds.has(student.classId))
      .map((student) => ({
        id: studentId(student.classId, student.id),
        owner_id: userId,
        class_id: classId(student.classId),
        name: student.name,
        parent_phone: student.phone || "",
        note: student.note || "",
        remaining_sessions: student.remainingSessions || 0,
      })),
  );
  const attendance = Object.entries(state.attendance).flatMap(([key, status]) => {
    const next = normalizeStatus(status);
    if (!next) return [];
    const [localClassId, localStudentId, sessionDate] = key.split(":");
    if (!localClassId || !localStudentId || !classIds.has(localClassId)) return [];
    return [{
      id: stableUuid(`${userId}:attendance:${key}`),
      owner_id: userId,
      class_id: classId(localClassId),
      student_id: studentId(localClassId, localStudentId),
      session_date: sessionDate ?? localISODate(),
      status: next,
      note: "",
    }];
  });
  await tryUpsert(supabase, "attendance", attendance);
  await tryUpsert(
    supabase,
    "exams",
    state.exams
      .filter((exam) => classIds.has(exam.classId))
      .map((exam) => ({
        id: stableUuid(`${userId}:exam:${exam.id}`),
        owner_id: userId,
        class_id: classId(exam.classId),
        slug: exam.slug,
        title: exam.title,
        exam_date: exam.date,
        part1: exam.part1,
        part2: exam.part2,
        part3: exam.part3,
        is_open: exam.accepting !== false,
        reveal_answers: exam.reveal === true,
        exam_file_url: exam.examFileUrl || null,
        exam_file_name: exam.examFileName || null,
        exam_file_type: exam.examFileType || null,
        essay: exam.essay ?? [],
      })),
  );
  await tryUpsert(
    supabase,
    "exam_submissions",
    state.attempts
      .filter((attempt) => classIds.has(attempt.classId))
      .map((attempt) => ({
        id: stableUuid(`${userId}:submission:${attempt.id}`),
        exam_id: stableUuid(`${userId}:exam:${attempt.examId}`),
        student_id: studentId(attempt.classId, attempt.studentId),
        part1_score: 0,
        part2_score: 0,
        part3_score: 0,
        total_score: 0,
        answers: attempt,
        question_grades: [],
        status: "submitted",
        teacher_comment: attempt.comment || "",
        submitted_at: new Date().toISOString(),
      })),
  );
  await tryUpsert(
    supabase,
    "tuition_invoices",
    state.payments
      .filter((item) => classIds.has(item.classId))
      .map((item) => ({
        id: stableUuid(`${userId}:invoice:${item.id}`),
        owner_id: userId,
        class_id: classId(item.classId),
        student_id: studentId(item.classId, item.studentId),
        billing_month: item.billingPeriod,
        total_sessions: item.sessionsCount,
        excused_sessions: 0,
        unexcused_sessions: 0,
        billable_sessions: item.sessionsCount,
        price_per_session: state.classes.find((room) => room.id === item.classId)?.fee ?? 0,
        adjustment_amount: 0,
        adjustment_reason: item.note || "",
        total_amount: item.amount,
        status: item.status,
        paid_at: item.paidAt,
      })),
  );
}
