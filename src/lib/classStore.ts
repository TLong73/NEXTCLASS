"use client";

import { useEffect, useRef, useState } from "react";
import {
  classes as sampleClasses,
  exam as samplePaper,
  mockAttemptsFor,
  studentsIn,
  type DemoAttempt,
  type DemoStudent,
} from "@/data/mockDemoData";
import { normalizeStatus, type AttendanceBase, type BillingMode, type TodayStatus } from "@/lib/billing";
import { detectHonorific, type Honorific } from "@/lib/honorific";
import type { Choice } from "@/lib/grading";
import { stableUuid } from "@/lib/stable-id";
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
  trialEndsAt?: string;
  subscriptionEndsAt?: string;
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
  openAt?: string;
  closeAt?: string;
};

const VIETNAM_TZ = "Asia/Ho_Chi_Minh";
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const KEY = "nextclass-workspace-v2";
const EVENT = "nextclass-class";
const SYNC_DEBOUNCE_MS = 450;

export function examSlug(exam: { id: string; slug?: string }) {
  if (exam.slug) {
    const cleaned = exam.slug
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "")
      .replace(/-{2,}/g, "-")
      .replace(/^-+|-+$/g, "");
    if (cleaned) return cleaned.slice(0, 80);
  }
  const raw = exam.id.toLowerCase().replace(/[^a-z0-9]/g, "");
  return raw.slice(0, 24) || "bai";
}

// Lưu ý: hạn dùng thử thực tế cần khóa phía server qua cột trial_ends_at khi mở bán.
export function trialDaysLeft(profile: WorkspaceProfile | null, now = Date.now()) {
  if (!profile) return 30;
  const parsed = profile.trialStartedAt ? new Date(profile.trialStartedAt).getTime() : Number.NaN;
  const started = Number.isFinite(parsed) ? parsed : now;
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

export function canMutateWorkspace(profile: WorkspaceProfile | null, now = Date.now()) {
  if (!profile) return true;
  const trialEndsAt =
    profile.trialEndsAt ||
    (profile.trialStartedAt
      ? new Date(new Date(profile.trialStartedAt).getTime() + 30 * 24 * 60 * 60 * 1000).toISOString()
      : null);
  const paid = profile.planTier === "plus" || profile.planTier === "plus_yearly" || profile.planTier === "pro" || profile.planTier === "pro_yearly";
  const endIso = paid ? profile.subscriptionEndsAt || trialEndsAt : trialEndsAt;
  if (!endIso) return false;
  const end = new Date(endIso).getTime();
  if (Number.isNaN(end)) return false;
  return end > now;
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

function sanitizeCount(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
}

function sanitizeAmount(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
}

function randomToken(length = 6): string {
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const bytes = new Uint8Array(length);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => (b % 36).toString(36)).join("");
  }
  return Math.random().toString(36).slice(2, 2 + length).padEnd(length, "0");
}

function createLocalId(prefix: string, index = 0): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}-${index}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${randomToken(6)}-${index}`;
}

export function localISODate(date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: VIETNAM_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value ?? "";
  const month = parts.find((part) => part.type === "month")?.value ?? "";
  const day = parts.find((part) => part.type === "day")?.value ?? "";
  return `${year}-${month}-${day}`;
}

function getVietnamYearMonth(date = new Date()): { year: number; month: number } {
  const [yearStr, monthStr] = localISODate(date).split("-");
  return { year: Number(yearStr), month: Number(monthStr) };
}

function buildBillingPeriods(count = 3, baseDate = new Date()): string[] {
  const { year, month } = getVietnamYearMonth(baseDate);
  const periods: string[] = [];
  for (let offset = 0; offset < count; offset += 1) {
    const totalMonths = year * 12 + (month - 1) - offset;
    const targetYear = Math.floor(totalMonths / 12);
    const targetMonth = (totalMonths % 12) + 1;
    periods.push(`Tháng ${String(targetMonth).padStart(2, "0")}/${targetYear}`);
  }
  return periods;
}

export const BILLING_PERIODS: readonly string[] = buildBillingPeriods(3);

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
  bankAccountName?: string;
  customQrUrl: string | null;
  qrMode: QrDisplayMode;
  classes: Record<string, ClassSlipSettings>;
  overrides: Record<string, StudentFeeOverride>;
};

export const DEFAULT_CARD_TITLE = "PHIẾU BÁO HỌC PHÍ";
const LEGACY_CARD_TITLE = "THÔNG BÁO CHUYÊN CẦN & CHI PHÍ";
export const DEFAULT_NOTE_TEMPLATE = "[Ten Hoc Sinh] [Ma Lop]";

export const DEFAULT_PAYMENT_SETUP: PaymentSetup = {
  bankBin: "",
  bankAccount: "",
  bankAccountName: "",
  customQrUrl: null,
  qrMode: "auto",
  classes: {},
  overrides: {},
};

export function classSlipSettings(setup: PaymentSetup, classId: string, fallbackFee: number): ClassSlipSettings {
  const saved = setup.classes[classId];
  const feePerSession =
    typeof saved?.feePerSession === "number" && Number.isFinite(saved.feePerSession)
      ? Math.max(0, saved.feePerSession)
      : fallbackFee;
  return {
    feePerSession,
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

type SyncEventDetail = {
  sourceId?: string;
  state: RoomState;
};

type SaveOptions = {
  immediate?: boolean;
  beforeSync?: () => void;
};

export function attendanceKey(classId: string, studentId: string, date: string) {
  return `${classId}:${studentId}:${date}`;
}

export function parseAttendanceKey(key: string): { classId: string; studentId: string; date: string } | null {
  const last = key.lastIndexOf(":");
  if (last <= 0) return null;
  const date = key.slice(last + 1);
  if (!ISO_DATE_RE.test(date)) return null;
  const rest = key.slice(0, last);
  const mid = rest.indexOf(":");
  if (mid <= 0 || mid >= rest.length - 1) return null;
  return { classId: rest.slice(0, mid), studentId: rest.slice(mid + 1), date };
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
    .filter((item) => ISO_DATE_RE.test(item.date))
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function readStatus(
  attendance: Record<string, TodayStatus>,
  classId: string,
  studentId: string,
  date: string,
): TodayStatus | undefined {
  if (!ISO_DATE_RE.test(date)) return undefined;
  return normalizeStatus(attendance[attendanceKey(classId, studentId, date)]);
}

export function paymentId(classId: string, studentId: string, billingPeriod: string) {
  const match = billingPeriod.match(/(\d{1,2})\/(\d{4})/);
  const slug = match ? `${match[2]}-${match[1].padStart(2, "0")}` : billingPeriod;
  return `${classId}:${studentId}:${slug}`;
}

function periodPaidAt(label: string, isCurrent: boolean): string {
  const match = label.match(/(\d{1,2})\/(\d{4})/);
  if (!match) return new Date().toISOString();
  const month = match[1].padStart(2, "0");
  const year = match[2];
  if (isCurrent) return `${year}-${month}-02T18:15:00+07:00`;
  const lastDay = new Date(Number(year), Number(month), 0).getDate();
  const day = String(Math.min(28, lastDay)).padStart(2, "0");
  return `${year}-${month}-${day}T19:40:00+07:00`;
}

function seedPayments(): PaymentRecord[] {
  const [currentLabel, prevLabel, olderLabel] = buildBillingPeriods(3);
  const periods = [
    { label: olderLabel, paidAt: periodPaidAt(olderLabel, false), open: "paid" as const },
    { label: prevLabel, paidAt: periodPaidAt(prevLabel, false), open: "paid" as const },
    { label: currentLabel, paidAt: periodPaidAt(currentLabel, true), open: "current" as const },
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
        } else if (period.label === prevLabel && index >= 10) {
          status = "sent";
        }
        const paid = status === "paid";
        const note =
          paid && student.id === "s1" && period.label === olderLabel
            ? "Mẹ bé Khang CK"
            : paid && student.id === "s2" && period.label === prevLabel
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
    paymentSetup: { ...DEFAULT_PAYMENT_SETUP, classes: {}, overrides: {} },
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

function sampleAttendance(classId: string, student: DemoStudent, weekdays: number[]) {
  const marks: TodayStatus[] = [
    ...Array.from({ length: student.attended }, () => "present" as const),
    ...Array.from({ length: student.absent }, () => "absent" as const),
  ];
  const attendance: Record<string, TodayStatus> = {};
  const { year, month } = getVietnamYearMonth();
  const cursor = new Date(year, month - 1, 0, 12);
  const minYear = year - 1;
  let index = marks.length - 1;
  while (index >= 0 && cursor.getFullYear() >= minYear) {
    const weekday = cursor.getDay() === 0 ? 7 : cursor.getDay();
    if (weekdays.includes(weekday)) {
      attendance[attendanceKey(classId, student.id, localISODate(cursor))] = marks[index];
      index -= 1;
    }
    cursor.setDate(cursor.getDate() - 1);
  }
  return attendance;
}

function sampleExams(classId: string): StoredExam[] {
  const { year, month } = getVietnamYearMonth();
  const currentExamDate = `${year}-${String(month).padStart(2, "0")}-01`;
  const prevTotalMonths = year * 12 + (month - 1) - 1;
  const prevExamDate = `${Math.floor(prevTotalMonths / 12)}-${String((prevTotalMonths % 12) + 1).padStart(2, "0")}-15`;

  const key = {
    part1: samplePaper.part1.map((question) => question.answer),
    part2: samplePaper.part2.map((question) => [...question.answers] as [boolean, boolean, boolean, boolean]),
    part3: samplePaper.part3.map((question) => question.answer),
  };

  return [
    normalizeExam({
      id: `${classId}:ks01`,
      slug: examSlug({ id: `${classId}ks01${randomToken(6)}` }),
      classId,
      title: "Đề khảo sát Hàm số & Đạo hàm - Số 01",
      date: currentExamDate,
      ...key,
    }),
    normalizeExam({
      id: `${classId}:gk1`,
      slug: examSlug({ id: `${classId}gk1${randomToken(6)}` }),
      classId,
      title: "Đề giữa kỳ I - Hàm số",
      date: prevExamDate,
      ...key,
    }),
  ];
}

export function sampleRoom(profile: WorkspaceProfile | null, currentPaymentSetup?: PaymentSetup): RoomState {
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
  const students = classes.flatMap((item) =>
    studentsIn(item.id).map((student) => ({ ...student, classId: item.id, note: "" })),
  );
  const attendance = students.reduce<Record<string, TodayStatus>>((all, student) => {
    const weekdays = classes.find((item) => item.id === student.classId)?.sessions.map((session) => session.weekday) ?? [];
    return { ...all, ...sampleAttendance(student.classId, student, weekdays) };
  }, {});
  const nextPaymentSetup = currentPaymentSetup
    ? normalizePaymentSetup({ ...currentPaymentSetup, classes: {}, overrides: {} })
    : { ...DEFAULT_PAYMENT_SETUP, classes: {}, overrides: {} };

  return {
    profile: profile ?? {
      teacherName: "Thầy Minh Quân",
      subject: "Toán",
      trialStartedAt: new Date().toISOString(),
      planTier: "trial",
    },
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
    paymentSetup: nextPaymentSetup,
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
  const mode =
    room.billingMode === "prepaid_monthly" || room.billingMode === "session_package"
      ? room.billingMode
      : "postpaid";
  return {
    ...room,
    fee: sanitizeAmount(room.fee),
    billingMode: mode,
    sessions: room.sessions ?? [],
    plannedSessions: sanitizeCount(room.plannedSessions) || 8,
    packageSize: sanitizeCount(room.packageSize) || 8,
  };
}

function normalizeStudent(student: StoredStudent): StoredStudent {
  return {
    ...student,
    note: student.note ?? "",
    attended: sanitizeCount(student.attended),
    absent: sanitizeCount(student.absent),
    remainingSessions: sanitizeCount(student.remainingSessions),
  };
}

function normalizeProfile(profile?: WorkspaceProfile | null): WorkspaceProfile | null {
  const teacherName = profile?.teacherName?.trim() ?? "";
  if (!teacherName) return null;
  const planTier: PlanTier =
    profile?.planTier === "plus" ||
    profile?.planTier === "pro" ||
    profile?.planTier === "plus_yearly" ||
    profile?.planTier === "pro_yearly"
      ? profile.planTier
      : "trial";
  const honorific =
    profile?.honorific === "co" || profile?.honorific === "thay"
      ? profile.honorific
      : detectHonorific(teacherName) ?? undefined;
  const rawTrialStart = profile?.trialStartedAt;
  const trialStartedAt =
    rawTrialStart && Number.isFinite(new Date(rawTrialStart).getTime()) ? rawTrialStart : undefined;

  return {
    teacherName,
    subject: profile?.subject?.trim() || "Toán",
    trialStartedAt,
    trialEndsAt: profile?.trialEndsAt,
    subscriptionEndsAt: profile?.subscriptionEndsAt,
    planTier,
    honorific,
    email: profile?.email,
    phone: profile?.phone,
    avatarUrl: profile?.avatarUrl,
  };
}

function normalizeExam(exam: StoredExam): StoredExam {
  return { ...exam, slug: examSlug(exam), accepting: exam.accepting !== false, reveal: exam.reveal === true };
}

function normalizePaymentSetup(raw?: Partial<PaymentSetup>): PaymentSetup {
  const qrMode: QrDisplayMode =
    raw?.qrMode === "upload" || raw?.qrMode === "hidden" || raw?.qrMode === "auto"
      ? raw.qrMode
      : raw?.customQrUrl
        ? "upload"
        : "auto";
  return {
    bankBin: raw?.bankBin ?? DEFAULT_PAYMENT_SETUP.bankBin,
    bankAccount: raw?.bankAccount ?? DEFAULT_PAYMENT_SETUP.bankAccount,
    bankAccountName: raw?.bankAccountName ?? DEFAULT_PAYMENT_SETUP.bankAccountName,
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
      students: (parsed.students ?? []).map(normalizeStudent),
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
  honorific?: Honorific | null;
  email?: string;
  phone?: string;
  planTier?: PlanTier;
  bankBin?: string;
  bankAccount?: string;
  bankAccountName?: string;
}) {
  const current = loadRoom();
  const paymentSetup = normalizePaymentSetup({
    ...current.paymentSetup,
    bankBin: patch.bankBin ?? current.paymentSetup.bankBin,
    bankAccount: patch.bankAccount ?? current.paymentSetup.bankAccount,
    bankAccountName: patch.bankAccountName ?? current.paymentSetup.bankAccountName,
  });

  const patchedName = patch.teacherName?.trim() || "";
  let nextProfile = current.profile;
  if (current.profile) {
    nextProfile = {
      ...current.profile,
      teacherName: patchedName || current.profile.teacherName,
      subject: patch.subject?.trim() || current.profile.subject,
      honorific: "honorific" in patch ? (patch.honorific ?? undefined) : current.profile.honorific,
      email: patch.email ?? current.profile.email,
      phone: patch.phone ?? current.profile.phone,
      planTier: patch.planTier ?? current.profile.planTier,
    };
  } else if (patchedName) {
    nextProfile = {
      teacherName: patchedName,
      subject: patch.subject?.trim() || "Toán",
      honorific: patch.honorific ?? detectHonorific(patchedName) ?? undefined,
      email: patch.email,
      phone: patch.phone,
      planTier: patch.planTier ?? "trial",
      trialStartedAt: new Date().toISOString(),
    };
  }

  saveRoom({
    ...current,
    profile: nextProfile,
    paymentSetup,
  });
}

function saveRoom(next: RoomState, sourceId?: string, options?: SaveOptions): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch (err) {
    console.warn("[classStore] Không lưu được dữ liệu vào localStorage:", err);
    return false;
  }
  options?.beforeSync?.();
  window.dispatchEvent(new CustomEvent<SyncEventDetail>(EVENT, { detail: { sourceId, state: next } }));
  scheduleSupabaseSync(next, options?.immediate);
  return true;
}

export function useClassRoom() {
  const [state, setState] = useState<RoomState>(emptyRoom);
  const [ready, setReady] = useState(false);
  const stateRef = useRef(state);
  const instanceIdRef = useRef<string>("");
  stateRef.current = state;

  useEffect(() => {
    instanceIdRef.current = createLocalId("hook");

    const syncLocal = () => {
      const next = loadRoom();
      stateRef.current = next;
      setState(next);
    };

    const onCustomEvent = (event: Event) => {
      const detail = (event as CustomEvent<SyncEventDetail>).detail;
      if (detail?.sourceId && detail.sourceId === instanceIdRef.current) return;
      if (detail?.state) {
        stateRef.current = detail.state;
        setState(detail.state);
        return;
      }
      syncLocal();
    };

    const onStorageEvent = (event: StorageEvent) => {
      if (event.key !== KEY && event.key !== null) return;
      syncLocal();
    };

    syncLocal();
    setReady(true);
    window.addEventListener(EVENT, onCustomEvent);
    window.addEventListener("storage", onStorageEvent);
    return () => {
      window.removeEventListener(EVENT, onCustomEvent);
      window.removeEventListener("storage", onStorageEvent);
    };
  }, []);

  function update(recipe: (current: RoomState) => RoomState, options?: SaveOptions & { allowExpired?: boolean }): boolean {
    const previous = stateRef.current;
    const next = recipe(previous);
    if (next === previous) return true;
    const saved = saveRoom(next, instanceIdRef.current || undefined, options);
    if (!saved) return false;
    stateRef.current = next;
    setState(next);
    return true;
  }

  return {
    ready,
    state,
    studentsFor(classId: string) {
      return state.students.filter((student) => student.classId === classId);
    },
    setProfile(profile: WorkspaceProfile) {
      update((current) => {
        const teacherName = profile.teacherName?.trim() ?? "";
        if (!teacherName) return current;
        return {
          ...current,
          profile: {
            teacherName,
            subject: profile.subject?.trim() || current.profile?.subject || "Toán",
            trialStartedAt: profile.trialStartedAt ?? current.profile?.trialStartedAt ?? new Date().toISOString(),
            trialEndsAt: profile.trialEndsAt ?? current.profile?.trialEndsAt,
            subscriptionEndsAt: profile.subscriptionEndsAt ?? current.profile?.subscriptionEndsAt,
            planTier: profile.planTier ?? current.profile?.planTier ?? "trial",
            honorific: profile.honorific ?? current.profile?.honorific ?? detectHonorific(teacherName) ?? undefined,
            email: profile.email ?? current.profile?.email,
            phone: profile.phone ?? current.profile?.phone,
            avatarUrl: profile.avatarUrl ?? current.profile?.avatarUrl,
          },
        };
      }, { allowExpired: true });
    },
    dismissGuide(id: string) {
      update((current) => ({
        ...current,
        dismissedGuides: current.dismissedGuides.includes(id)
          ? current.dismissedGuides
          : [...current.dismissedGuides, id],
      }), { allowExpired: true });
    },
    saveClass(room: ClassRoom) {
      const normalized = normalizeClass(room);
      update((current) => {
        const index = current.classes.findIndex((item) => item.id === normalized.id);
        const next = [...current.classes];
        if (index >= 0) next[index] = normalized;
        else next.push(normalized);
        return { ...current, classes: next };
      });
    },
    deleteClass(classId: string) {
      update((current) => {
        const nextClassesSetup = { ...current.paymentSetup.classes };
        delete nextClassesSetup[classId];
        const nextOverrides = Object.fromEntries(
          Object.entries(current.paymentSetup.overrides).filter(([key]) => !key.startsWith(`${classId}:`)),
        );
        return {
          ...current,
          classes: current.classes.filter((item) => item.id !== classId),
          students: current.students.filter((item) => item.classId !== classId),
          attempts: current.attempts.filter((item) => item.classId !== classId),
          exams: current.exams.filter((item) => item.classId !== classId),
          payments: current.payments.filter((item) => item.classId !== classId),
          scores: Object.fromEntries(Object.entries(current.scores).filter(([key]) => !key.startsWith(`${classId}:`))),
          attendance: Object.fromEntries(
            Object.entries(current.attendance).filter(([key]) => !key.startsWith(`${classId}:`)),
          ),
          paymentSetup: {
            ...current.paymentSetup,
            classes: nextClassesSetup,
            overrides: nextOverrides,
          },
        };
      });
    },
    deleteStudent(classId: string, studentId: string) {
      update((current) => {
        const studentKey = `${classId}:${studentId}`;
        const nextOverrides = Object.fromEntries(
          Object.entries(current.paymentSetup.overrides).filter(
            ([key]) => key !== studentKey && !key.startsWith(`${studentKey}:`),
          ),
        );
        const nextScores = Object.fromEntries(
          Object.entries(current.scores).filter(([key]) => key !== studentKey),
        );
        return {
          ...current,
          students: current.students.filter((item) => !(item.classId === classId && item.id === studentId)),
          attempts: current.attempts.filter((item) => !(item.classId === classId && item.studentId === studentId)),
          payments: current.payments.filter((item) => !(item.classId === classId && item.studentId === studentId)),
          scores: nextScores,
          attendance: Object.fromEntries(
            Object.entries(current.attendance).filter(
              ([key]) => !key.startsWith(`${studentKey}:`) && key !== studentKey,
            ),
          ),
          paymentSetup: {
            ...current.paymentSetup,
            overrides: nextOverrides,
          },
        };
      });
    },
    addStudents(classId: string, rows: { name: string; phone: string; note?: string }[]) {
      update((current) => ({
        ...current,
        students: [
          ...current.students,
          ...rows.map((row, index) => ({
            id: createLocalId("st", index),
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
      update((current) => sampleRoom(current.profile, current.paymentSetup));
    },
    setStatus(classId: string, studentId: string, date: string, status: TodayStatus) {
      if (!ISO_DATE_RE.test(date)) return;
      const key = attendanceKey(classId, studentId, date);
      update(
        (current) => ({
          ...current,
          attendance: { ...current.attendance, [key]: status },
        }),
        {
          beforeSync: () => {
            pendingAttendanceDeletes.delete(key);
          },
        },
      );
    },
    clearStatus(classId: string, studentId: string, date: string): boolean {
      if (!ISO_DATE_RE.test(date)) return false;
      const key = attendanceKey(classId, studentId, date);
      return update(
        (current) => {
          if (!(key in current.attendance)) return current;
          const attendance = { ...current.attendance };
          delete attendance[key];
          return { ...current, attendance };
        },
        {
          beforeSync: () => {
            pendingAttendanceDeletes.add(key);
          },
        },
      );
    },
    clearSession(classId: string, date: string): { ok: boolean; removed: number } {
      if (!ISO_DATE_RE.test(date)) return { ok: false, removed: 0 };
      let removed = 0;
      const ok = update(
        (current) => {
          const attendance = { ...current.attendance };
          for (const key of Object.keys(attendance)) {
            const parsed = parseAttendanceKey(key);
            if (parsed && parsed.classId === classId && parsed.date === date) {
              delete attendance[key];
              removed += 1;
            }
          }
          if (removed === 0) return current;
          return { ...current, attendance };
        },
        {
          immediate: true,
          beforeSync: () => {
            pendingSessionDeletes.set(`${classId}\n${date}`, { classId, date });
            for (const key of Array.from(pendingAttendanceDeletes)) {
              const parsed = parseAttendanceKey(key);
              if (parsed && parsed.classId === classId && parsed.date === date) {
                pendingAttendanceDeletes.delete(key);
              }
            }
          },
        },
      );
      return { ok, removed: ok ? removed : 0 };
    },
    setExamAccess(
      examId: string,
      patch: { accepting?: boolean; reveal?: boolean; statusChoice?: StoredExam["statusChoice"] },
    ) {
      update((current) => ({
        ...current,
        exams: current.exams.map((item) => (item.id === examId ? { ...item, ...patch } : item)),
      }));
    },
    markAll(classId: string, date: string, studentIds: string[], status: TodayStatus) {
      if (!ISO_DATE_RE.test(date) || studentIds.length === 0) return;
      update(
        (current) => {
          const attendance = { ...current.attendance };
          for (const studentId of studentIds) attendance[attendanceKey(classId, studentId, date)] = status;
          return { ...current, attendance };
        },
        {
          beforeSync: () => {
            for (const studentId of studentIds) {
              pendingAttendanceDeletes.delete(attendanceKey(classId, studentId, date));
            }
          },
        },
      );
    },
    setScore(classId: string, studentId: string, score: number) {
      if (!Number.isFinite(score)) return;
      update((current) => ({
        ...current,
        scores: { ...current.scores, [`${classId}:${studentId}`]: score },
      }));
    },
    saveStudent(student: StoredStudent) {
      const normalized = normalizeStudent(student);
      update((current) => {
        const index = current.students.findIndex(
          (item) => item.classId === normalized.classId && item.id === normalized.id,
        );
        const students = [...current.students];
        if (index >= 0) students[index] = normalized;
        else students.push(normalized);
        return { ...current, students };
      });
    },
    saveExam(exam: StoredExam) {
      const normalized = normalizeExam(exam);
      update((current) => {
        const index = current.exams.findIndex((item) => item.id === normalized.id);
        const exams = [...current.exams];
        if (index >= 0) exams[index] = normalized;
        else exams.unshift(normalized);
        return { ...current, exams };
      });
    },
    deleteExam(examId: string): boolean {
      if (!examId) return false;
      return update((current) => ({
        ...current,
        exams: current.exams.filter((item) => item.id !== examId),
        attempts: current.attempts.filter((item) => item.examId !== examId),
      }));
    },
    addAttempt(attempt: DemoAttempt) {
      update((current) => ({
        ...current,
        attempts: [attempt, ...current.attempts.filter((item) => item.id !== attempt.id)],
      }));
    },
    deleteAttempt(examId: string, studentId: string) {
      if (!examId || !studentId) return;
      update((current) => ({
        ...current,
        attempts: current.attempts.filter(
          (item) => !(item.examId === examId && item.studentId === studentId),
        ),
      }));
    },
    markSent(classId: string, studentId: string, billingPeriod: string, sessionsCount: number, amount: number) {
      update((current) => {
        const id = paymentId(classId, studentId, billingPeriod);
        const existing = current.payments.find((item) => item.id === id);
        if (existing?.status === "paid" || existing?.status === "sent") return current;
        const next: PaymentRecord = {
          id,
          tenantId: existing?.tenantId ?? "demo",
          classId,
          studentId,
          billingPeriod,
          sessionsCount: sanitizeCount(sessionsCount),
          amount: sanitizeAmount(amount),
          status: "sent",
          paymentMethod: null,
          paidAt: null,
          note: existing?.note ?? "",
          previousStatus: "unsent",
          paidHistory: existing?.paidHistory,
        };
        const payments = existing
          ? current.payments.map((item) => (item.id === id ? next : item))
          : [next, ...current.payments];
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
        const safeCredit = sanitizeCount(input.packageCredit);
        const history = [...(existing?.paidHistory ?? [])];
        if (existing?.paidAt && !history.includes(existing.paidAt)) {
          history.push(existing.paidAt);
        }
        const now = new Date().toISOString();
        if (!alreadyPaid) history.push(now);

        const next: PaymentRecord = {
          id,
          tenantId: existing?.tenantId ?? "demo",
          classId: input.classId,
          studentId: input.studentId,
          billingPeriod: input.billingPeriod,
          sessionsCount: sanitizeCount(input.sessionsCount),
          amount: sanitizeAmount(input.amount),
          status: "paid",
          paymentMethod: input.paymentMethod,
          paidAt: alreadyPaid ? (existing.paidAt ?? now) : now,
          note: input.note,
          previousStatus: alreadyPaid
            ? existing.previousStatus
            : existing?.status === "unsent" || existing?.status === "sent"
              ? existing.status
              : "unsent",
          packageCredit: alreadyPaid ? sanitizeCount(existing.packageCredit ?? 0) : safeCredit,
          paidHistory: history,
        };
        const payments = existing
          ? current.payments.map((item) => (item.id === id ? next : item))
          : [next, ...current.payments];
        const creditDelta = alreadyPaid ? 0 : safeCredit;
        const students =
          creditDelta > 0
            ? current.students.map((student) =>
                student.classId === input.classId && student.id === input.studentId
                  ? { ...student, remainingSessions: student.remainingSessions + creditDelta }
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
        const wasPaid = existing?.status === "paid";
        const applied = sanitizeCount(existing?.packageCredit ?? 0);
        const requestedCredit =
          input.packageCredit === undefined ? undefined : sanitizeCount(input.packageCredit);

        const history = [...(existing?.paidHistory ?? [])];
        if (existing?.paidAt && !history.includes(existing.paidAt)) {
          history.push(existing.paidAt);
        }
        const now = new Date().toISOString();

        let nextStatus: PaymentStatus;
        let nextPaidAt: string | null;
        let nextMethod: PaymentMethod | null;
        let nextPreviousStatus: PaymentStatus | undefined;
        let nextCredit: number;
        let delta: number;

        if (input.paid) {
          nextStatus = "paid";
          nextMethod = existing?.paymentMethod ?? "transfer";
          if (wasPaid) {
            nextPaidAt = existing.paidAt ?? now;
            nextPreviousStatus = existing.previousStatus;
            nextCredit = applied;
            delta = 0;
          } else {
            history.push(now);
            nextPaidAt = now;
            nextPreviousStatus =
              existing?.status === "unsent" || existing?.status === "sent" ? existing.status : "unsent";
            nextCredit = requestedCredit ?? applied;
            delta = nextCredit;
          }
        } else {
          nextStatus =
            existing?.previousStatus === "unsent" || existing?.previousStatus === "sent"
              ? existing.previousStatus
              : "unsent";
          nextPaidAt = null;
          nextMethod = null;
          nextPreviousStatus = undefined;
          nextCredit = 0;
          delta = wasPaid ? -applied : 0;
        }

        const next: PaymentRecord = {
          id,
          tenantId: existing?.tenantId ?? "demo",
          classId: input.classId,
          studentId: input.studentId,
          billingPeriod: input.billingPeriod,
          sessionsCount: sanitizeCount(input.sessionsCount),
          amount: sanitizeAmount(input.amount),
          status: nextStatus,
          paymentMethod: nextMethod,
          paidAt: nextPaidAt,
          note: existing?.note ?? "",
          previousStatus: nextPreviousStatus,
          packageCredit: nextCredit,
          paidHistory: history,
        };
        const payments = existing
          ? current.payments.map((item) => (item.id === id ? next : item))
          : [next, ...current.payments];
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
        paymentSetup: normalizePaymentSetup({ ...current.paymentSetup, ...patch }),
      }));
    },
    undoPayment(id: string) {
      update((current) => {
        const existing = current.payments.find((item) => item.id === id);
        if (!existing || existing.status !== "paid") return current;
        const credit = sanitizeCount(existing.packageCredit ?? 0);
        const restoredStatus: PaymentStatus =
          existing.previousStatus === "unsent" || existing.previousStatus === "sent"
            ? existing.previousStatus
            : "sent";
        const restored: PaymentRecord = {
          ...existing,
          status: restoredStatus,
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

let syncTimer: number | null = null;
let syncInFlight = false;
let queuedState: RoomState | null = null;
let lastSyncedTenantId: string | null = null;
let lastSyncedQr: string | null | undefined = undefined;
const pendingAttendanceDeletes = new Set<string>();
const pendingSessionDeletes = new Map<string, { classId: string; date: string }>();

function scheduleSupabaseSync(state: RoomState, immediate = false) {
  if (typeof window === "undefined") return;
  queuedState = state;
  if (syncTimer !== null) {
    window.clearTimeout(syncTimer);
    syncTimer = null;
  }
  if (immediate) {
    void flushSupabaseSync();
    return;
  }
  syncTimer = window.setTimeout(() => {
    syncTimer = null;
    void flushSupabaseSync();
  }, SYNC_DEBOUNCE_MS);
}

async function flushSupabaseSync() {
  if (syncInFlight || !queuedState) return;
  syncInFlight = true;
  try {
    while (queuedState) {
      const snapshot = queuedState;
      queuedState = null;
      await syncSupabase(snapshot);
    }
  } finally {
    syncInFlight = false;
  }
}

async function syncSupabase(state: RoomState): Promise<boolean> {
  try {
    const supabase = getSupabase();
    if (!supabase) return false;
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return false;
    return await pushWorkspace(supabase, state, userData.user.id);
  } catch (err) {
    console.warn("[classStore] Đồng bộ Supabase gặp lỗi:", err);
    return false;
  }
}

function sleep(ms: number) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

/** Đẩy ngay lớp, học sinh và đề lên Supabase. Dùng khi Copy link. */
export async function flushWorkspaceToServer(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  queuedState = loadRoom();
  if (syncTimer !== null) {
    window.clearTimeout(syncTimer);
    syncTimer = null;
  }
  const started = Date.now();
  while (syncInFlight && Date.now() - started < 8000) {
    await sleep(40);
  }
  const latest = loadRoom();
  queuedState = latest;
  return syncSupabase(latest);
}

function toTimestamptz(value?: string): string | null {
  if (!value) return null;
  const parsed = new Date(value);
  if (!Number.isFinite(parsed.getTime())) return null;
  return parsed.toISOString();
}

/** is_open trên máy chủ: chỉ false khi thầy cô đóng đề. Đề hẹn giờ vẫn true để open_at tự mở. */
export function examServerIsOpen(exam: {
  accepting?: boolean;
  statusChoice?: "scheduled" | "open" | "closed";
  openAt?: string;
}): boolean {
  if (exam.statusChoice === "closed") return false;
  if (exam.statusChoice === "open" || exam.statusChoice === "scheduled") return true;
  if (exam.accepting === false) {
    if (exam.openAt) {
      const openMs = new Date(exam.openAt).getTime();
      if (Number.isFinite(openMs) && openMs > Date.now()) return true;
    }
    return false;
  }
  return true;
}

async function pushWorkspace(
  supabase: NonNullable<ReturnType<typeof getSupabase>>,
  state: RoomState,
  userId: string,
): Promise<boolean> {
  const { data, error } = await supabase.from("tenants").select("id").eq("owner_id", userId).limit(1);
  if (error) {
    console.warn("[classStore] Không đọc được tenants:", error.message);
    return false;
  }
  const tenantId = data?.[0]?.id;
  if (!tenantId) return false;

  const tenantPatch: Record<string, string | null> = {
    bank_bin: state.paymentSetup.bankBin,
    bank_account: state.paymentSetup.bankAccount,
  };
  const qrChanged = tenantId !== lastSyncedTenantId || state.paymentSetup.customQrUrl !== lastSyncedQr;
  if (qrChanged) {
    tenantPatch.custom_qr_url = state.paymentSetup.customQrUrl;
  }
  if (state.profile?.teacherName) tenantPatch.name = state.profile.teacherName;
  if (state.profile?.subject) tenantPatch.subject = state.profile.subject;
  if (state.profile?.phone) tenantPatch.phone = state.profile.phone;
  if (state.profile?.email) tenantPatch.email = state.profile.email;

  const { error: tenantError } = await supabase.from("tenants").update(tenantPatch).eq("id", tenantId);
  if (tenantError) {
    console.warn("[classStore] Cập nhật tenants thất bại:", tenantError.message);
  } else {
    lastSyncedTenantId = tenantId;
    if (qrChanged) {
      lastSyncedQr = state.paymentSetup.customQrUrl;
    }
  }

  return syncWorkspaceTables(supabase, state, userId);
}

async function tryUpsert(
  supabase: NonNullable<ReturnType<typeof getSupabase>>,
  table: string,
  rows: object[],
): Promise<boolean> {
  if (!rows.length) return true;
  const { error } = await supabase.from(table).upsert(rows);
  if (error) {
    console.warn(`[classStore] Đồng bộ bảng "${table}" thất bại:`, error.message);
    return false;
  }
  return true;
}

async function syncWorkspaceTables(
  supabase: NonNullable<ReturnType<typeof getSupabase>>,
  state: RoomState,
  userId: string,
): Promise<boolean> {
  const classId = (localId: string) => stableUuid(`${userId}:class:${localId}`);
  const studentId = (localClassId: string, localStudentId: string) =>
    stableUuid(`${userId}:student:${localClassId}:${localStudentId}`);

  const classIds = new Set(state.classes.map((room) => room.id));
  const studentKeys = new Set(
    state.students
      .filter((student) => classIds.has(student.classId))
      .map((student) => `${student.classId}:${student.id}`),
  );

  const classesOk = await tryUpsert(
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
  if (!classesOk) return false;

  const studentsOk = await tryUpsert(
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

  if (!studentsOk) return false;

  if (studentsOk) {
    const sessionsToDelete = Array.from(pendingSessionDeletes.entries());
    pendingSessionDeletes.clear();
    for (const [mapKey, entry] of sessionsToDelete) {
      const { error } = await supabase
        .from("attendance")
        .delete()
        .eq("owner_id", userId)
        .eq("class_id", classId(entry.classId))
        .eq("session_date", entry.date);
      if (error) {
        console.warn("[classStore] Xóa buổi điểm danh thất bại:", error.message);
        if (classIds.has(entry.classId)) {
          pendingSessionDeletes.set(mapKey, entry);
        }
      }
    }

    const keysToDelete = Array.from(pendingAttendanceDeletes);
    pendingAttendanceDeletes.clear();
    for (const key of keysToDelete) {
      if (key in state.attendance) continue;
      const parsed = parseAttendanceKey(key);
      if (!parsed) continue;
      const { error } = await supabase
        .from("attendance")
        .delete()
        .eq("owner_id", userId)
        .eq("class_id", classId(parsed.classId))
        .eq("student_id", studentId(parsed.classId, parsed.studentId))
        .eq("session_date", parsed.date);
      if (error) {
        console.warn("[classStore] Xóa bản ghi điểm danh thất bại:", error.message);
        if (!(key in state.attendance) && classIds.has(parsed.classId)) {
          pendingAttendanceDeletes.add(key);
        }
      }
    }

    const attendance = Object.entries(state.attendance).flatMap(([key, status]) => {
      const next = normalizeStatus(status);
      if (!next) return [];
      const parsed = parseAttendanceKey(key);
      if (
        !parsed ||
        !classIds.has(parsed.classId) ||
        !studentKeys.has(`${parsed.classId}:${parsed.studentId}`)
      ) {
        return [];
      }
      // Không gửi cột note rỗng để tránh ghi đè ghi chú điểm danh đang có trên DB.
      return [
        {
          id: stableUuid(`${userId}:attendance:${key}`),
          owner_id: userId,
          class_id: classId(parsed.classId),
          student_id: studentId(parsed.classId, parsed.studentId),
          session_date: parsed.date,
          status: next,
        },
      ];
    });
    await tryUpsert(supabase, "attendance", attendance);
  }

  return tryUpsert(
    supabase,
    "exams",
    state.exams
      .filter((exam) => classIds.has(exam.classId))
      .map((exam) => ({
        id: stableUuid(`${userId}:exam:${exam.id}`),
        owner_id: userId,
        class_id: classId(exam.classId),
        slug: examSlug(exam),
        title: exam.title,
        exam_date: exam.date,
        part1: exam.part1,
        part2: exam.part2,
        part3: exam.part3,
        is_open: examServerIsOpen(exam),
        reveal_answers: exam.reveal === true,
        exam_file_url: exam.examFileUrl || null,
        exam_file_name: exam.examFileName || null,
        exam_file_type: exam.examFileType || null,
        essay: exam.essay ?? [],
        open_at: toTimestamptz(exam.openAt),
        close_at: toTimestamptz(exam.closeAt),
      })),
  );

  // Không upsert exam_submissions và tuition_invoices từ classStore vì dữ liệu cục bộ
  // ở đây thiếu điểm từng phần, số buổi nghỉ và miễn giảm/phụ thu thật — ghi lên sẽ
  // làm mất dữ liệu chấm bài/học phí thật trên Supabase. Hai bảng này nên ghi qua luồng
  // API/store chuyên trách khi nối backend.
}
