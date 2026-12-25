"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileText,
  RotateCcw,
  Settings2,
  Wallet,
  X,
} from "lucide-react";
import { NextClassLogo } from "@/components/NextClassLogo";
import { CardExportActions } from "@/components/demo/CardExportActions";
import { useSentMarks } from "@/components/demo/StudentPickList";
import { PortraitStage, usePreviewScale } from "@/components/demo/PortraitCard";
import { MonthYearPicker } from "@/components/demo/TuitionMonthSummary";
import type { DemoStudent } from "@/data/mockDemoData";
import {
  classSlipSettings,
  DEFAULT_CARD_TITLE,
  DEFAULT_NOTE_TEMPLATE,
  paymentId,
  sessionMarks,
  type ClassRoom,
  type ClassSlipSettings,
  type PaymentRecord,
  type PaymentSetup,
  type QrDisplayMode,
  type StudentFeeOverride,
} from "@/lib/classStore";
import {
  currentTuitionMonth,
  quoteClassPeriod,
  type TodayStatus,
  type TuitionQuote,
} from "@/lib/billing";
import { fileSlug, formatVnd, stripVietnamese, vietQrUrl } from "@/lib/format";
import { BANKS, bankByBin } from "@/lib/banks";
import { MenuSelect } from "@/components/ui/MenuSelect";

const VIETNAM_TZ = "Asia/Ho_Chi_Minh";

const SLIP_THEMES = [
  {
    id: "blue",
    name: "Xanh NextClass",
    swatch: "#2563EB",
    surface: "#F2F6FF",
    border: "#DBEAFE",
    dividerLine: "#93C5FD",
    qrBorder: "#93C5FD",
    qrBoxBorder: "#BFDBFE",
    chipBg: "#EFF6FF",
    chipBorder: "#BFDBFE",
    chipText: "#1D4ED8",
    accentText: "#1D4ED8",
    subText: "rgba(255, 255, 255, 0.92)",
    pillBg: "rgba(15, 23, 42, 0.22)",
    headerGrad: "linear-gradient(135deg, #1E3A8A 0%, #1D4ED8 55%, #2563EB 100%)",
    totalGrad: "linear-gradient(90deg, #1E3A8A 0%, #1D4ED8 100%)",
  },
  {
    id: "teal",
    name: "Xanh ngọc",
    swatch: "#0D9488",
    surface: "#F0FDFA",
    border: "#CCFBF1",
    dividerLine: "#5EEAD4",
    qrBorder: "#5EEAD4",
    qrBoxBorder: "#99F6E4",
    chipBg: "#F0FDFA",
    chipBorder: "#99F6E4",
    chipText: "#0F766E",
    accentText: "#0F766E",
    subText: "rgba(255, 255, 255, 0.92)",
    pillBg: "rgba(15, 23, 42, 0.22)",
    headerGrad: "linear-gradient(135deg, #115E59 0%, #0F766E 55%, #0D9488 100%)",
    totalGrad: "linear-gradient(90deg, #115E59 0%, #0F766E 100%)",
  },
  {
    id: "indigo",
    name: "Tím indigo",
    swatch: "#4F46E5",
    surface: "#EEF2FF",
    border: "#E0E7FF",
    dividerLine: "#A5B4FC",
    qrBorder: "#A5B4FC",
    qrBoxBorder: "#C7D2FE",
    chipBg: "#EEF2FF",
    chipBorder: "#C7D2FE",
    chipText: "#3730A3",
    accentText: "#3730A3",
    subText: "rgba(255, 255, 255, 0.92)",
    pillBg: "rgba(15, 23, 42, 0.22)",
    headerGrad: "linear-gradient(135deg, #312E81 0%, #3730A3 55%, #4F46E5 100%)",
    totalGrad: "linear-gradient(90deg, #312E81 0%, #3730A3 100%)",
  },
  {
    id: "emerald",
    name: "Xanh rêu",
    swatch: "#15803D",
    surface: "#F0FDF4",
    border: "#DCFCE7",
    dividerLine: "#86EFAC",
    qrBorder: "#86EFAC",
    qrBoxBorder: "#BBF7D0",
    chipBg: "#F0FDF4",
    chipBorder: "#BBF7D0",
    chipText: "#166534",
    accentText: "#166534",
    subText: "rgba(255, 255, 255, 0.92)",
    pillBg: "rgba(15, 23, 42, 0.22)",
    headerGrad: "linear-gradient(135deg, #14532D 0%, #166534 55%, #15803D 100%)",
    totalGrad: "linear-gradient(90deg, #14532D 0%, #166534 100%)",
  },
  {
    id: "crimson",
    name: "Đỏ đô",
    swatch: "#BE123C",
    surface: "#FFF1F2",
    border: "#FFE4E6",
    dividerLine: "#FDA4AF",
    qrBorder: "#FDA4AF",
    qrBoxBorder: "#FECDD3",
    chipBg: "#FFF1F2",
    chipBorder: "#FECDD3",
    chipText: "#9F1239",
    accentText: "#9F1239",
    subText: "rgba(255, 255, 255, 0.92)",
    pillBg: "rgba(15, 23, 42, 0.22)",
    headerGrad: "linear-gradient(135deg, #881337 0%, #9F1239 55%, #BE123C 100%)",
    totalGrad: "linear-gradient(90deg, #881337 0%, #9F1239 100%)",
  },
] as const;

type SlipTheme = (typeof SLIP_THEMES)[number];
type Quote = TuitionQuote;
type SafePaymentSetup = PaymentSetup & { bankAccountName?: string };

interface UndoToggleState {
  studentId: string;
  studentName: string;
  billingPeriod: string;
  sessionsCount: number;
  amount: number;
  prevPaid: boolean;
  isPackageClass: boolean;
  packageSize: number;
}

export function TuitionPanel({
  classId,
  classes,
  onSaveClass,
  teacher,
  attendance,
  students,
  payments,
  paymentSetup,
  period: controlledPeriod,
  onPeriodChange,
  initialFilter,
  onPaymentSetup,
  onTogglePaid,
  onMarkSent,
}: {
  classId: string;
  classes: ClassRoom[];
  onSaveClass: (room: ClassRoom) => void;
  teacher: string;
  attendance: Record<string, TodayStatus>;
  students: DemoStudent[];
  payments: PaymentRecord[];
  paymentSetup: PaymentSetup;
  period?: string;
  onPeriodChange?: (next: string) => void;
  initialFilter?: "all" | "open" | "paid";
  onPaymentSetup: (patch: Partial<PaymentSetup>) => void;
  onTogglePaid: (input: {
    studentId: string;
    billingPeriod: string;
    sessionsCount: number;
    amount: number;
    paid: boolean;
    packageCredit?: number;
  }) => void;
  onMarkSent?: (input: {
    studentId: string;
    billingPeriod: string;
    sessionsCount: number;
    amount: number;
  }) => void;
}) {
  const room = classes.find((item) => item.id === classId) ?? classes[0];
  const [internalPeriod, setInternalPeriod] = useState(currentTuitionMonth);
  const period = controlledPeriod ?? internalPeriod;
  const setPeriod = (next: string) => {
    if (onPeriodChange) onPeriodChange(next);
    else setInternalPeriod(next);
  };
  const sentMarks = useSentMarks();
  const [filter, setFilter] = useState<"all" | "open" | "paid">(initialFilter ?? "all");
  const [query, setQuery] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [slipId, setSlipId] = useState<string | null>(null);
  const [themeId, setThemeId] = useState<string>("blue");
  const [undoState, setUndoState] = useState<UndoToggleState | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (initialFilter) setFilter(initialFilter);
  }, [initialFilter]);

  useEffect(() => {
    setSlipId(null);
    setUndoState(null);
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
  }, [classId]);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
      }
    };
  }, []);

  const paymentById = useMemo(
    () => new Map(payments.map((item) => [item.id, item])),
    [payments],
  );

  if (!room) return null;

  const isPackageClass = room.billingMode === "session_package";
  const settings = classSlipSettings(paymentSetup, room.id, room.fee);
  // Dùng room.fee làm nguồn đơn giá duy nhất để khớp khi sửa học phí ở tab Lớp học.
  const effectiveFee =
    typeof room.fee === "number" && Number.isFinite(room.fee) && room.fee >= 0
      ? room.fee
      : settings.feePerSession;

  const quoted = quoteClassPeriod({
    mode: room.billingMode || "postpaid",
    fee: effectiveFee,
    plannedSessions: room.plannedSessions || 8,
    packageSize: room.packageSize || 8,
    period,
    students: students.map((student) => {
      const scopedKey = paymentId(room.id, student.id, period);
      const override = paymentSetup.overrides[scopedKey];
      const record = paymentById.get(scopedKey);
      return {
        id: student.id,
        toppedUp: student.remainingSessions,
        marks: sessionMarks(attendance, room.id, student.id),
        adjustment: override?.adjustment ?? 0,
        billableOverride: override?.billableSessions ?? null,
        paid: record?.status === "paid",
      };
    }),
  });

  const rows = students.flatMap((student) => {
    const line = quoted.rows.find((item) => item.id === student.id);
    if (!line) return [];
    const scopedKey = paymentId(room.id, student.id, period);
    const override = paymentSetup.overrides[scopedKey];
    const record = paymentById.get(scopedKey);
    const quotedTotal = Math.max(0, line.quote.total);
    const hasLockedAmount =
      line.paid && typeof record?.amount === "number" && Number.isFinite(record.amount);
    const displayAmount = hasLockedAmount ? Math.max(0, record.amount) : quotedTotal;
    return [
      {
        student,
        override,
        quote: { ...line.quote, total: quotedTotal },
        record,
        paid: line.paid,
        displayAmount,
        hasAmountDiff: hasLockedAmount && Math.max(0, record.amount) !== quotedTotal,
      },
    ];
  });

  const collected = rows.filter((row) => row.paid).reduce((sum, row) => sum + row.displayAmount, 0);
  const outstanding = rows
    .filter((row) => !row.paid)
    .reduce((sum, row) => sum + row.displayAmount, 0);
  const expected = collected + outstanding;

  const needle = query.trim().toLowerCase();
  const listed = rows.filter((row) => {
    if (filter === "paid" && !row.paid) return false;
    if (filter === "open" && row.paid) return false;
    return `${row.student.name} ${row.student.phone}`.toLowerCase().includes(needle);
  });

  const navPool = listed.length > 0 ? listed : rows;
  const slipIndex = slipId ? navPool.findIndex((row) => row.student.id === slipId) : -1;
  const openSlip = slipIndex >= 0 ? navPool[slipIndex] : null;
  const prevStudentId = slipIndex > 0 ? navPool[slipIndex - 1].student.id : null;
  const nextStudentId =
    slipIndex >= 0 && slipIndex < navPool.length - 1 ? navPool[slipIndex + 1].student.id : null;

  const activeTheme = SLIP_THEMES.find((item) => item.id === themeId) ?? SLIP_THEMES[0];
  const cleanRoomName = room.name.replace(/^lớp\s+/i, "").trim();
  const classCode =
    stripVietnamese(cleanRoomName).replace(/[^A-Za-z0-9]/g, "").slice(0, 12).toUpperCase() ||
    room.id.replace(/[^A-Za-z0-9]/g, "").slice(0, 12).toUpperCase() ||
    "LOP";
  const heading = teacher.startsWith("Lớp") ? teacher : room.name;

  function clearUndoToast() {
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    setUndoState(null);
  }

  function saveOverride(studentId: string, patch: Partial<StudentFeeOverride>) {
    const key = paymentId(room.id, studentId, period);
    const current = paymentSetup.overrides[key] ?? {
      billableSessions: null,
      adjustment: 0,
      reason: "",
    };
    onPaymentSetup({
      overrides: {
        ...paymentSetup.overrides,
        [key]: { ...current, ...patch },
      },
    });
  }

  function handleToggleRowPaid(row: (typeof rows)[number]) {
    const sessionsCount = row.paid
      ? row.record?.sessionsCount ?? row.quote.billable
      : row.quote.billable;
    const packageSize = Math.max(0, room.packageSize || 8);

    onTogglePaid({
      studentId: row.student.id,
      billingPeriod: period,
      sessionsCount,
      amount: row.displayAmount,
      paid: !row.paid,
      packageCredit: !row.paid && isPackageClass ? packageSize : undefined,
    });

    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
    }
    setUndoState({
      studentId: row.student.id,
      studentName: row.student.name,
      billingPeriod: period,
      sessionsCount,
      amount: row.displayAmount,
      prevPaid: row.paid,
      isPackageClass,
      packageSize,
    });
    undoTimerRef.current = window.setTimeout(() => {
      setUndoState(null);
      undoTimerRef.current = null;
    }, 5000);
  }

  function handleUndoToggle() {
    if (!undoState) return;
    const snapshot = undoState;
    clearUndoToast();
    onTogglePaid({
      studentId: snapshot.studentId,
      billingPeriod: snapshot.billingPeriod,
      sessionsCount: snapshot.sessionsCount,
      amount: snapshot.amount,
      paid: snapshot.prevPaid,
      packageCredit:
        snapshot.prevPaid && snapshot.isPackageClass ? snapshot.packageSize : undefined,
    });
  }

  function renderAttendanceSummary(row: (typeof rows)[number]) {
    if (isPackageClass) {
      return (
        <span>
          Gói{" "}
          <strong className="font-semibold text-[#0F172A]">
            {room.packageSize || row.quote.billable}
          </strong>{" "}
          buổi · Còn{" "}
          <strong className="font-semibold text-[#0F172A]">
            {row.student.remainingSessions}
          </strong>{" "}
          buổi
        </span>
      );
    }
    return (
      <span>
        Có mặt{" "}
        <strong className="font-semibold text-[#0F172A]">{row.quote.present}</strong>
        {" · "}
        Nghỉ{" "}
        <strong className="font-semibold text-[#0F172A]">{row.quote.absent}</strong>
        {row.quote.billable !== row.quote.present ? (
          <>
            {" · "}
            Tính phí{" "}
            <strong className="font-semibold text-[#0F172A]">{row.quote.billable}</strong>{" "}
            buổi
          </>
        ) : null}
      </span>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-heading text-lg font-extrabold tracking-tight text-[#0F172A]">
          Học phí
        </h2>

        <div className="flex flex-wrap items-center gap-2">
          <MonthYearPicker value={period} onChange={setPeriod} />
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-xs font-semibold text-[#0F172A] hover:border-[#2563EB] hover:text-[#2563EB]"
          >
            <Settings2 className="h-3.5 w-3.5 text-[#2563EB]" />
            <span>Cài đặt học phí &amp; QR</span>
          </button>
          <button
            type="button"
            onClick={() => downloadLedger(cleanRoomName, period, rows)}
            className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-xs font-semibold text-[#334155] hover:border-[#2563EB] hover:text-[#2563EB]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Xuất Excel (CSV)</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-3">
        <Stat
          icon={Wallet}
          iconBg="#EFF6FF"
          iconColor="#2563EB"
          label="Doanh thu"
          value={formatVnd(expected)}
          tone="#0F172A"
        />
        <Stat
          icon={CheckCircle2}
          iconBg="#DCFCE7"
          iconColor="#15803D"
          label="Đã thu"
          value={formatVnd(collected)}
          tone="#15803D"
        />
        <Stat
          icon={Clock}
          iconBg="#FFEDD5"
          iconColor="#C2410C"
          label="Chưa thu"
          value={formatVnd(outstanding)}
          tone="#C2410C"
        />
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="grid grid-cols-3 rounded-xl border border-[#E2E8F0] bg-white p-1 sm:flex">
          {(
            [
              ["all", "Tất cả"],
              ["open", "Chưa thu"],
              ["paid", "Đã thu"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`h-9 cursor-pointer rounded-lg px-3 text-xs font-semibold sm:h-8 ${
                filter === id ? "bg-[#EFF6FF] text-[#2563EB]" : "text-[#475569]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Tên hoặc SĐT"
          className="h-10 min-w-0 flex-1 rounded-xl border border-[#E2E8F0] bg-white px-3 text-base outline-none focus:border-[#2563EB] sm:text-sm"
        />
      </div>

      {/* Danh sách thẻ gọn trên điện thoại */}
      <div className="space-y-2.5 md:hidden">
        {listed.length === 0 ? (
          <div className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-6 text-sm text-[#64748B]">
            Không có học sinh khớp.
          </div>
        ) : (
          listed.map((row) => {
            const isSent =
              !row.paid &&
              (Boolean(sentMarks.sent[`tuition:${room.id}:${row.student.id}:${period}`]) ||
                row.record?.status === "sent");
            return (
              <div
                key={row.student.id}
                className="rounded-xl border border-[#E2E8F0] bg-white p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#0F172A]">
                      <span className="inline-flex flex-wrap items-center gap-1.5">
                        <span className="break-words">{row.student.name}</span>
                        {isSent ? (
                          <span className="rounded-full bg-[#DCFCE7] px-1.5 py-0.5 text-[10px] font-semibold text-[#15803D]">
                            Đã gửi
                          </span>
                        ) : null}
                      </span>
                    </p>
                    <p className="text-xs text-[#64748B]">
                      {row.student.phone ? (
                        <a href={`tel:${phoneTelHref(row.student.phone)}`} className="inline-flex min-h-8 items-center -my-2 py-2 font-medium text-[#2563EB]">
                          {row.student.phone}
                        </a>
                      ) : (
                        "Chưa có SĐT"
                      )}
                    </p>
                  </div>
                  <div className="shrink-0 text-right tabular-nums">
                    <p className="font-heading text-base font-bold text-[#0F172A]">
                      {formatVnd(row.displayAmount)}
                    </p>
                    {row.hasAmountDiff ? (
                      <p className="text-[11px] font-medium text-[#64748B]">
                        Tính lại: {formatVnd(row.quote.total)}
                      </p>
                    ) : row.override?.adjustment ? (
                      <p
                        className={`text-[11px] font-medium ${
                          row.override.adjustment < 0 ? "text-[#15803D]" : "text-[#B45309]"
                        }`}
                      >
                        {formatSignedVnd(row.override.adjustment)}
                      </p>
                    ) : null}
                  </div>
                </div>

                <p className="mt-2 text-xs text-[#334155] tabular-nums">
                  {renderAttendanceSummary(row)}
                </p>

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#F1F5F9] pt-2.5">
                  <div>
                    <button
                      type="button"
                      onClick={() => handleToggleRowPaid(row)}
                      className={`inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition active:scale-[0.98] ${
                        row.paid
                          ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#15803D]"
                          : "border-[#FED7AA] bg-[#FFF7ED] text-[#C2410C]"
                      }`}
                    >
                      {row.paid ? (
                        <Check className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <Clock className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span>{row.paid ? "Đã thu" : "Chưa thu"}</span>
                    </button>
                    {row.paid && row.record?.paidAt ? (
                      <p className="mt-1 text-[11px] text-[#64748B]">
                        {formatPaidAt(row.record.paidAt)}
                      </p>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    onClick={() => setSlipId(row.student.id)}
                    className="inline-flex h-10 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#2563EB] px-3.5 text-xs font-semibold text-white transition hover:bg-[#1D4ED8]"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>Phiếu học phí</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Bảng đầy đủ trên tablet / desktop */}
      <div className="hidden overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white md:block">
        <table className="w-full min-w-[700px] border-collapse text-left text-sm">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#64748B]">
            <tr className="h-11">
              <th className="w-12 px-3 font-medium">STT</th>
              <th className="px-3 font-medium">Học sinh &amp; SĐT phụ huynh</th>
              <th className="px-3 font-medium">Chuyên cần tháng này</th>
              <th className="px-3 font-medium">Tổng tiền</th>
              <th className="w-40 px-3 font-medium">Trạng thái</th>
              <th className="w-40 px-3 text-right font-medium">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {listed.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-3 py-6 text-[#64748B]">
                  Không có học sinh khớp.
                </td>
              </tr>
            ) : (
              listed.map((row, index) => {
                const isSent =
                  !row.paid &&
                  (Boolean(sentMarks.sent[`tuition:${room.id}:${row.student.id}:${period}`]) ||
                    row.record?.status === "sent");
                return (
                  <tr
                    key={row.student.id}
                    className="border-b border-[#E2E8F0] last:border-0 hover:bg-[#F8FAFC]"
                  >
                    <td className="px-3 py-3 text-[#64748B] tabular-nums">{index + 1}</td>
                    <td className="px-3 py-3">
                      <p className="font-medium">
                        <span className="inline-flex items-center gap-2">
                          {row.student.name}
                          {isSent ? (
                            <span className="rounded-full bg-[#DCFCE7] px-1.5 py-0.5 text-[10px] font-semibold text-[#15803D]">
                              Đã gửi
                            </span>
                          ) : null}
                        </span>
                      </p>
                      <p className="text-xs text-[#64748B]">
                        {row.student.phone ? (
                          <a href={`tel:${phoneTelHref(row.student.phone)}`} className="font-medium text-[#2563EB]">
                            {row.student.phone}
                          </a>
                        ) : (
                          "Chưa có SĐT"
                        )}
                      </p>
                    </td>
                    <td className="px-3 py-3 text-xs text-[#334155] tabular-nums">
                      {renderAttendanceSummary(row)}
                    </td>
                    <td className="px-3 py-3 tabular-nums">
                      <p className="font-heading font-bold text-[#0F172A]">
                        {formatVnd(row.displayAmount)}
                      </p>
                      {row.hasAmountDiff ? (
                        <p className="mt-0.5 text-[11px] font-medium text-[#64748B]">
                          Tính lại hiện tại: {formatVnd(row.quote.total)}
                        </p>
                      ) : row.override?.adjustment ? (
                        <p
                          className={`mt-0.5 text-[11px] font-medium ${
                            row.override.adjustment < 0 ? "text-[#15803D]" : "text-[#B45309]"
                          }`}
                        >
                          Điều chỉnh: {formatSignedVnd(row.override.adjustment)}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-3 py-3">
                      <button
                        type="button"
                        title={
                          row.paid
                            ? "Bấm để chuyển về Chưa thu"
                            : "Bấm để đánh dấu Đã thu"
                        }
                        onClick={() => handleToggleRowPaid(row)}
                        className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition active:scale-[0.98] ${
                          row.paid
                            ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#15803D] hover:border-[#6EE7B7] hover:bg-[#D1FAE5]"
                            : "border-[#FED7AA] bg-[#FFF7ED] text-[#C2410C] hover:border-[#FDBA74] hover:bg-[#FFEDD5]"
                        }`}
                      >
                        {row.paid ? (
                          <Check className="h-3.5 w-3.5 shrink-0" />
                        ) : (
                          <Clock className="h-3.5 w-3.5 shrink-0" />
                        )}
                        <span>{row.paid ? "Đã thu" : "Chưa thu"}</span>
                      </button>
                      {row.paid && row.record?.paidAt ? (
                        <p className="mt-1 text-[11px] text-[#64748B]">
                          {formatPaidAt(row.record.paidAt)}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSlipId(row.student.id)}
                        className="inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#2563EB] px-3 text-xs font-semibold text-white transition hover:bg-[#1D4ED8]"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        <span>Phiếu học phí</span>
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {settingsOpen ? (
        <SettingsModal
          room={room}
          effectiveFee={effectiveFee}
          settings={settings}
          setup={paymentSetup as SafePaymentSetup}
          onClose={() => setSettingsOpen(false)}
          onSave={(next) => {
            onSaveClass({ ...room, fee: next.feePerSession });
            onPaymentSetup({
              bankBin: next.bankBin,
              bankAccount: next.bankAccount,
              bankAccountName: next.bankAccountName,
              customQrUrl: next.customQrUrl,
              qrMode: next.qrMode,
              classes: {
                ...paymentSetup.classes,
                [room.id]: {
                  ...settings,
                  feePerSession: next.feePerSession,
                  cardTitle: next.cardTitle,
                  noteTemplate: next.noteTemplate,
                },
              },
            } as Partial<PaymentSetup>);
            setSettingsOpen(false);
          }}
        />
      ) : null}

      {openSlip ? (
        <SlipDrawer
          teacher={teacher}
          heading={heading}
          room={room}
          cleanRoomName={cleanRoomName}
          effectiveFee={effectiveFee}
          period={period}
          classCode={classCode}
          settings={settings}
          setup={paymentSetup as SafePaymentSetup}
          attendance={attendance}
          student={openSlip.student}
          quote={openSlip.quote}
          displayAmount={openSlip.displayAmount}
          paid={openSlip.paid}
          override={openSlip.override}
          theme={activeTheme}
          modalOpen={settingsOpen}
          onSelectTheme={setThemeId}
          positionLabel={`${slipIndex + 1}/${navPool.length}`}
          onPrev={prevStudentId ? () => setSlipId(prevStudentId) : undefined}
          onNext={nextStudentId ? () => setSlipId(nextStudentId) : undefined}
          onClose={() => setSlipId(null)}
          onOverride={(patch) => saveOverride(openSlip.student.id, patch)}
          onOpenSettings={() => setSettingsOpen(true)}
          onCopied={() => {
            sentMarks.mark(`tuition:${room.id}:${openSlip.student.id}:${period}`);
            onMarkSent?.({
              studentId: openSlip.student.id,
              billingPeriod: period,
              sessionsCount: openSlip.quote.billable,
              amount: openSlip.displayAmount,
            });
          }}
        />
      ) : null}

      {undoState ? (
        <div
          role="status"
          className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-1/2 z-[60] flex w-[min(94vw,28rem)] -translate-x-1/2 items-center justify-between gap-2 rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] shadow-lg md:bottom-6"
        >
          <p className="min-w-0 truncate text-xs font-medium text-[#334155] sm:text-sm">
            Đã chuyển <strong className="font-semibold text-[#0F172A]">{undoState.studentName}</strong>{" "}
            sang{" "}
            <strong className={undoState.prevPaid ? "text-[#C2410C]" : "text-[#15803D]"}>
              {undoState.prevPaid ? "Chưa thu" : "Đã thu"}
            </strong>
          </p>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={handleUndoToggle}
              className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg bg-[#EFF6FF] px-3 text-xs font-bold text-[#1D4ED8] transition hover:bg-[#DBEAFE]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Hoàn tác</span>
            </button>
            <button
              type="button"
              aria-label="Đóng thông báo"
              onClick={clearUndoToast}
              className="grid h-9 w-9 cursor-pointer place-items-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function Stat({
  icon: Icon,
  iconBg,
  iconColor,
  label,
  value,
  tone,
}: {
  icon: typeof Wallet;
  iconBg: string;
  iconColor: string;
  label: string;
  value: string;
  tone: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white p-3 sm:block sm:p-3.5">
      <div className="flex min-w-0 items-center gap-2.5">
        <span
          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg"
          style={{ backgroundColor: iconBg, color: iconColor }}
        >
          <Icon className="h-4 w-4" />
        </span>
        <p className="text-xs font-semibold text-[#475569]">{label}</p>
      </div>
      <p
        className="shrink-0 font-heading text-lg font-extrabold tracking-tight tabular-nums sm:mt-2.5 sm:text-2xl"
        style={{ color: tone }}
      >
        {value}
      </p>
    </div>
  );
}

function SettingsModal({
  room,
  effectiveFee,
  settings,
  setup,
  onClose,
  onSave,
}: {
  room: ClassRoom;
  effectiveFee: number;
  settings: ClassSlipSettings;
  setup: SafePaymentSetup;
  onClose: () => void;
  onSave: (next: {
    feePerSession: number;
    cardTitle: string;
    noteTemplate: string;
    bankBin: string;
    bankAccount: string;
    bankAccountName: string;
    customQrUrl: string | null;
    qrMode: QrDisplayMode;
  }) => void;
}) {
  const uploadRef = useRef<HTMLInputElement>(null);
  const initialFee = Number.isFinite(effectiveFee)
    ? Math.max(0, effectiveFee)
    : Number.isFinite(room.fee)
      ? Math.max(0, room.fee)
      : 0;
  const [feeText, setFeeText] = useState(() => formatFeeInput(initialFee));
  const [title, setTitle] = useState(settings.cardTitle);
  const [note, setNote] = useState(settings.noteTemplate);
  const [bankBin, setBankBin] = useState(setup.bankBin || "");
  const [account, setAccount] = useState((setup.bankAccount ?? "").replace(/\D/g, ""));
  const [accountName, setAccountName] = useState(setup.bankAccountName ?? "");
  const [qr, setQr] = useState<string | null>(setup.customQrUrl ?? null);
  const [qrMode, setQrMode] = useState<QrDisplayMode>(() => {
    if (setup.qrMode === "hidden" || setup.qrMode === "upload" || setup.qrMode === "auto") {
      return setup.qrMode;
    }
    return setup.customQrUrl ? "upload" : "auto";
  });
  const [error, setError] = useState("");
  const backdropDownRef = useRef(false);
  const initialRef = useRef({
    feeText: formatFeeInput(initialFee),
    title: settings.cardTitle,
    note: settings.noteTemplate,
    bankBin: setup.bankBin || "",
    account: (setup.bankAccount ?? "").replace(/\D/g, ""),
    accountName: setup.bankAccountName ?? "",
    qr: setup.customQrUrl ?? null,
    qrMode: (setup.qrMode === "hidden" || setup.qrMode === "upload" || setup.qrMode === "auto"
      ? setup.qrMode
      : setup.customQrUrl
        ? "upload"
        : "auto") as QrDisplayMode,
  });

  function isDirty() {
    const initial = initialRef.current;
    return (
      feeText !== initial.feeText ||
      title !== initial.title ||
      note !== initial.note ||
      bankBin !== initial.bankBin ||
      account !== initial.account ||
      accountName !== initial.accountName ||
      qr !== initial.qr ||
      qrMode !== initial.qrMode
    );
  }

  function requestClose() {
    if (isDirty() && !window.confirm("Bỏ các thay đổi chưa lưu?")) return;
    onClose();
  }

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") requestClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/i.test(file.type)) {
      setError("Vui lòng chọn ảnh PNG, JPEG hoặc WebP.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("Ảnh QR quá lớn (tối đa 10 MB).");
      return;
    }
    try {
      const normalized = await normalizeQrFile(file);
      setQr(normalized);
      setQrMode("upload");
      setError("");
    } catch {
      setError("Không đọc được ảnh QR.");
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0F172A]/40 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:items-center sm:pb-3"
      onPointerDown={(event) => {
        backdropDownRef.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (backdropDownRef.current && event.target === event.currentTarget) requestClose();
        backdropDownRef.current = false;
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-label="Cài đặt học phí và QR"
        className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-4"
        onSubmit={(event) => {
          event.preventDefault();
          const cleanedNote = note.trim() || DEFAULT_NOTE_TEMPLATE;
          if (containsForbiddenTuitionWord(cleanedNote)) {
            setError('Nội dung chuyển khoản không được ghi chữ "Học phí" (kể cả không dấu).');
            return;
          }
          const cleanAccount = account.replace(/\D/g, "");
          const cleanBin = bankBin.replace(/\D/g, "");
          if (cleanAccount.length > 0 && !/^\d{6}$/.test(cleanBin)) {
            setError("Vui lòng chọn đúng ngân hàng tương ứng với số tài khoản.");
            return;
          }
          if (cleanAccount.length > 0 && (cleanAccount.length < 6 || cleanAccount.length > 19)) {
            setError("Số tài khoản hợp lệ gồm 6–19 chữ số.");
            return;
          }
          if (qrMode === "upload" && !qr) {
            setError("Bạn đang chọn dùng ảnh QR cá nhân nhưng chưa tải ảnh lên.");
            return;
          }
          const parsedFee = feeText.trim() ? Number(feeText.replace(/\D/g, "")) : 0;
          onSave({
            feePerSession: Number.isFinite(parsedFee) ? Math.max(0, parsedFee) : 0,
            cardTitle: title.trim() || DEFAULT_CARD_TITLE,
            noteTemplate: cleanedNote,
            bankBin: cleanBin,
            bankAccount: cleanAccount,
            bankAccountName: accountName.replace(/\s+/g, " ").trim().toUpperCase(),
            customQrUrl: qr,
            qrMode,
          });
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <p className="font-heading text-lg font-bold">Cài đặt học phí &amp; QR</p>
          <button
            type="button"
            aria-label="Đóng"
            onClick={requestClose}
            className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <label className="mt-3 block text-xs font-medium text-[#475569]">
          Đơn giá mỗi buổi (VNĐ)
          <input
            value={feeText}
            onChange={(event) => {
              const digits = event.target.value.replace(/\D/g, "");
              setFeeText(digits ? new Intl.NumberFormat("vi-VN").format(Number(digits)) : "");
            }}
            placeholder="0"
            inputMode="numeric"
            className="mt-1 h-11 w-full rounded-xl border border-[#E2E8F0] px-3 text-base tabular-nums outline-none focus:border-[#2563EB] sm:h-10 sm:text-sm"
          />
        </label>

        <label className="mt-3 block text-xs font-medium text-[#475569]">
          Tiêu đề phiếu
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className="mt-1 h-11 w-full rounded-xl border border-[#E2E8F0] px-3 text-base outline-none focus:border-[#2563EB] sm:h-10 sm:text-sm"
          />
        </label>

        <label className="mt-3 block text-xs font-medium text-[#475569]">
          Mẫu nội dung chuyển khoản
          <input
            value={note}
            onChange={(event) => setNote(event.target.value)}
            className="mt-1 h-11 w-full rounded-xl border border-[#E2E8F0] px-3 text-base outline-none focus:border-[#2563EB] sm:h-10 sm:text-sm"
          />
        </label>

        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <label className="text-xs font-medium text-[#475569]">
            Ngân hàng
            <div className="mt-1">
              <MenuSelect
                ariaLabel="Ngân hàng VietQR"
                searchable
                searchPlaceholder="Tìm tên hoặc mã, ví dụ VCB, MB"
                value={bankBin}
                onChange={setBankBin}
                options={[
                  {
                    value: "",
                    label: "— Chọn ngân hàng —",
                    hint: "",
                    search: "chua chon khong",
                  },
                  ...BANKS.map((bank) => ({
                    value: bank.bin,
                    label: `${bank.code} · ${bank.name}`,
                    hint: bank.bin,
                    search: `${bank.code} ${bank.name} ${bank.bin}`,
                  })),
                ]}
              />
            </div>
          </label>
          <label className="text-xs font-medium text-[#475569]">
            Số tài khoản
            <input
              value={account}
              onChange={(event) => setAccount(event.target.value.replace(/\D/g, "").slice(0, 19))}
              inputMode="numeric"
              className="mt-1 h-11 w-full rounded-xl border border-[#E2E8F0] px-3 text-base tabular-nums outline-none focus:border-[#2563EB] sm:h-10 sm:text-sm"
            />
          </label>
        </div>

        <label className="mt-3 block text-xs font-medium text-[#475569]">
          Tên chủ tài khoản
          <input
            value={accountName}
            onChange={(event) => setAccountName(event.target.value)}
            placeholder="NGUYEN MINH QUAN"
            className="mt-1 h-11 w-full rounded-xl border border-[#E2E8F0] px-3 text-base uppercase outline-none focus:border-[#2563EB] sm:h-10 sm:text-sm"
          />
        </label>

        <div className="mt-3 rounded-xl border border-[#E2E8F0] p-3">
          <p className="text-xs font-semibold text-[#334155]">Chế độ hiển thị mã QR trên phiếu</p>
          <div className="mt-2 grid grid-cols-3 gap-1 rounded-lg bg-[#F1F5F9] p-1">
            {(
              [
                ["auto", "VietQR tự động"],
                ["upload", "QR cá nhân"],
                ["hidden", "Ẩn mã QR"],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  setQrMode(mode);
                  setError("");
                }}
                className={`min-h-10 cursor-pointer rounded-md px-1.5 py-1 text-[11px] leading-tight font-semibold transition sm:min-h-9 sm:px-2 sm:text-xs ${
                  qrMode === mode
                    ? "bg-white text-[#2563EB] shadow-sm"
                    : "text-[#475569] hover:text-[#0F172A]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <input
            ref={uploadRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(event) => {
              void onFile(event.target.files?.[0]);
              event.target.value = "";
            }}
          />

          {qrMode === "upload" ? (
            <div className="mt-2.5">
              <button
                type="button"
                onClick={() => uploadRef.current?.click()}
                className="h-10 cursor-pointer rounded-xl border border-[#E2E8F0] px-3 text-xs font-semibold hover:border-[#2563EB] hover:text-[#2563EB]"
              >
                {qr ? "Đổi ảnh QR cá nhân" : "Tải ảnh QR"}
              </button>
              {qr ? (
                <div className="mt-2 flex items-center gap-3">
                  <img
                    src={qr}
                    alt="QR cá nhân"
                    className="h-16 w-16 rounded-md border border-[#E2E8F0] object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setQr(null);
                      setQrMode("auto");
                    }}
                    className="min-h-10 cursor-pointer px-2 text-xs font-semibold text-[#B91C1C]"
                  >
                    Gỡ ảnh QR cá nhân
                  </button>
                </div>
              ) : (
                <p className="mt-1.5 text-xs text-[#64748B]">Chưa có ảnh QR cá nhân được tải lên.</p>
              )}
            </div>
          ) : qrMode === "auto" ? (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[#15803D]">
                Đang dùng VietQR tự động theo số tiền từng học sinh.
              </p>
              <button
                type="button"
                onClick={() => uploadRef.current?.click()}
                className="min-h-10 cursor-pointer text-xs font-semibold text-[#2563EB] hover:underline sm:min-h-0"
              >
                Hoặc tải ảnh QR riêng
              </button>
            </div>
          ) : (
            <p className="mt-2 text-xs text-[#64748B]">
              Mã QR sẽ được ẩn khỏi phiếu; thông tin chuyển khoản vẫn hiển thị nếu đã nhập STK.
            </p>
          )}
        </div>

        {error ? <p className="mt-2 text-sm text-[#B91C1C]">{error}</p> : null}
        <button
          type="submit"
          className="mt-4 h-11 w-full cursor-pointer rounded-xl bg-[#2563EB] text-sm font-semibold text-white hover:bg-[#1D4ED8]"
        >
          Lưu cài đặt
        </button>
      </form>
    </div>
  );
}

// Chỉ lấy tên từ prop `teacher`, không quét DOM hay localStorage.
function formatTeacherShortLabel(teacher: string): string {
  const cleaned = teacher.replace(/\s+/g, " ").trim();
  if (!cleaned || /^lớp\b/i.test(cleaned)) return "";

  const honorificMatch = cleaned.match(/^(thầy|cô)\s+(.+)$/i);
  if (honorificMatch) {
    const role = honorificMatch[1].charAt(0).toUpperCase() + honorificMatch[1].slice(1).toLowerCase();
    const nameParts = honorificMatch[2].split(/\s+/).filter(Boolean);
    const givenName = nameParts.pop() ?? "";
    if (!givenName) return role;
    return `${role} ${givenName.charAt(0).toUpperCase() + givenName.slice(1).toLowerCase()}`;
  }

  return cleaned.length <= 32 ? cleaned : cleaned.split(/\s+/).pop() ?? "";
}

function containsWholePhrase(text: string, phrase: string): boolean {
  const escaped = phrase.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (!escaped) return false;
  const pattern = new RegExp(`(?:^|[^\\p{L}\\p{N}])(${escaped})(?:$|[^\\p{L}\\p{N}])`, "iu");
  return pattern.test(text);
}

function containsForbiddenTuitionWord(text: string): boolean {
  const normalized = stripVietnamese(text).toLowerCase().replace(/[\s._-]+/g, "");
  return normalized.includes("hocphi");
}

function resolveTransferNote(template: string, studentName: string, classCode: string): string {
  const cleanStudent = stripVietnamese(studentName).replace(/\s+/g, " ").trim();
  return (template || DEFAULT_NOTE_TEMPLATE)
    .replace(/\[ten\s*hoc\s*sinh\]/gi, cleanStudent)
    .replace(/\[tên\s*học\s*sinh\]/gi, cleanStudent)
    .replace(/\[ma\s*lop\]/gi, classCode)
    .replace(/\[mã\s*lớp\]/gi, classCode)
    .replace(/\s+/g, " ")
    .trim();
}

function withQrOnlyTemplate(rawUrl: string): string {
  if (!rawUrl) return "";
  try {
    const isRelative = rawUrl.startsWith("/");
    const parsed = new URL(rawUrl, isRelative ? "https://nextclass.local" : undefined);
    parsed.searchParams.set("template", "qr_only");
    return isRelative ? `${parsed.pathname}${parsed.search}${parsed.hash}` : parsed.toString();
  } catch {
    if (/([?&])template=/.test(rawUrl)) {
      return rawUrl.replace(/([?&])template=[^&]*/, "$1template=qr_only");
    }
    return `${rawUrl}${rawUrl.includes("?") ? "&" : "?"}template=qr_only`;
  }
}

function SlipDrawer({
  teacher,
  heading,
  room,
  cleanRoomName,
  effectiveFee,
  period,
  classCode,
  settings,
  setup,
  attendance,
  student,
  quote,
  displayAmount,
  paid,
  override,
  theme,
  modalOpen,
  onSelectTheme,
  positionLabel,
  onPrev,
  onNext,
  onClose,
  onOverride,
  onOpenSettings,
  onCopied,
}: {
  teacher: string;
  heading: string;
  room: ClassRoom;
  cleanRoomName: string;
  effectiveFee: number;
  period: string;
  classCode: string;
  settings: ClassSlipSettings;
  setup: SafePaymentSetup;
  attendance: Record<string, TodayStatus>;
  student: DemoStudent;
  quote: Quote;
  displayAmount: number;
  paid: boolean;
  override?: StudentFeeOverride;
  theme: SlipTheme;
  modalOpen: boolean;
  onSelectTheme: (id: string) => void;
  positionLabel: string;
  onPrev?: () => void;
  onNext?: () => void;
  onClose: () => void;
  onOverride: (patch: Partial<StudentFeeOverride>) => void;
  onOpenSettings: () => void;
  onCopied?: () => void;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const { frameRef, scale } = usePreviewScale(440);
  const [showDates, setShowDates] = useState(true);
  const [adjText, setAdjText] = useState(() =>
    override?.adjustment ? formatSignedInput(override.adjustment) : "",
  );

  useEffect(() => {
    setAdjText(override?.adjustment ? formatSignedInput(override.adjustment) : "");
    // Chỉ reset ô nhập khi đổi lớp/học sinh/kỳ để không cắt dấu "-" đang gõ.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.id, student.id, period]);

  useEffect(() => {
    if (modalOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen, onClose]);

  const isPackage = quote.mode === "session_package";
  const reason = override?.reason?.trim() ?? "";
  const adjustment = override?.adjustment ?? 0;
  const note = resolveTransferNote(settings.noteTemplate, student.name, classCode);
  const noteHasForbidden = containsForbiddenTuitionWord(note);

  const cleanBin = (setup.bankBin ?? "").replace(/\D/g, "");
  const cleanAccount = (setup.bankAccount ?? "").replace(/\D/g, "");
  const qrMode: QrDisplayMode =
    setup.qrMode === "hidden" || setup.qrMode === "upload" || setup.qrMode === "auto"
      ? setup.qrMode
      : setup.customQrUrl
        ? "upload"
        : "auto";
  const accountReady = /^\d{6,19}$/.test(cleanAccount) && /^\d{6}$/.test(cleanBin);
  const bankName = bankByBin(cleanBin)?.name ?? "";
  const accountHolder = (setup.bankAccountName ?? "").trim();
  const hasBankText = Boolean(bankName || cleanAccount || accountHolder);

  const qrUrl =
    qrMode === "auto" && accountReady && displayAmount > 0
      ? withQrOnlyTemplate(vietQrUrl(displayAmount, note, cleanBin, cleanAccount))
      : "";
  const activeQrUrl =
    qrMode === "upload" ? setup.customQrUrl || "" : qrMode === "auto" ? qrUrl : "";

  const attendedDates = useMemo(
    () => (isPackage ? [] : extractAttendedDates(attendance, room.id, student.id, period)),
    [attendance, room.id, student.id, period, isPackage],
  );
  const compactChips = attendedDates.length > 6;
  const maxVisibleChips = compactChips ? 9 : 6;
  const visibleDates = attendedDates.slice(0, maxVisibleChips);
  const hiddenDatesCount = Math.max(0, attendedDates.length - visibleDates.length);

  const displayTeacher = useMemo(() => formatTeacherShortLabel(teacher), [teacher]);
  const issuedDateLabel = formatPaidAt(new Date().toISOString());

  const headerTopLabel =
    displayTeacher && !containsWholePhrase(cleanRoomName, displayTeacher)
      ? `Lớp ${cleanRoomName} - ${displayTeacher}`
      : `Lớp ${cleanRoomName}`;
  const footerOwnerLabel = displayTeacher || `lớp ${cleanRoomName}`;

  const headerPillLabel = isPackage
    ? heading === room.name
      ? `Gói ${room.packageSize || quote.billable} buổi`
      : `Lớp ${cleanRoomName} · Gói ${room.packageSize || quote.billable} buổi`
    : heading === room.name
      ? period
      : `Lớp ${cleanRoomName} · ${period}`;

  const showDetailedAttendanceLine =
    !isPackage && (quote.present !== quote.billable || quote.absent > 0);
  const wordsText = vndToWords(displayAmount);

  const estimatedBaseHeight = useMemo(() => {
    const nameWrapExtra = student.name.length > 22 ? 26 : 0;
    const wordsWrapExtra = wordsText.length > 52 ? 16 : 0;
    const calcRowCount = isPackage
      ? 2 + (adjustment !== 0 ? 1 : 0)
      : (showDetailedAttendanceLine ? 1 + (quote.absent > 0 ? 1 : 0) : 0) +
        2 +
        (adjustment !== 0 ? 1 : 0);
    const chipTotal = visibleDates.length + (hiddenDatesCount > 0 ? 1 : 0);
    const chipRows = Math.ceil(chipTotal / (compactChips ? 5 : 4));
    const datesHeight =
      !isPackage && showDates && attendedDates.length > 0
        ? 34 + chipRows * (compactChips ? 20 : 26)
        : 0;
    const qrHeight =
      qrMode === "hidden" && !hasBankText
        ? 0
        : qrMode === "hidden"
          ? 155
          : displayAmount <= 0
            ? 64
            : activeQrUrl
              ? 255 + (accountHolder.length > 18 ? 16 : 0)
              : 74;

    return Math.max(
      420,
      Math.round(360 + nameWrapExtra + calcRowCount * 27 + datesHeight + wordsWrapExtra + qrHeight),
    );
  }, [
    student.name.length,
    wordsText.length,
    isPackage,
    adjustment,
    showDetailedAttendanceLine,
    quote.absent,
    visibleDates.length,
    hiddenDatesCount,
    compactChips,
    showDates,
    attendedDates.length,
    qrMode,
    hasBankText,
    displayAmount,
    activeQrUrl,
    accountHolder.length,
  ]);

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-[#0F172A]/40"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Phiếu học phí ${student.name}`}
        className="grid h-full w-full grid-cols-1 grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden bg-[#F1F5F9] md:w-auto md:grid-cols-[minmax(0,auto)_18rem] md:grid-rows-[auto_minmax(0,1fr)_auto]"
      >
        {/* Thanh tiêu đề & nút đóng luôn ở đầu (mobile & desktop) */}
        <div className="flex shrink-0 items-start justify-between gap-2 border-b border-[#E2E8F0] bg-white px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 md:col-start-2 md:row-start-1 md:border-l md:pt-4">
          <div className="min-w-0">
            <p className="font-heading truncate text-base font-bold text-[#0F172A]">
              {student.name}
            </p>
            <p className="truncate text-xs text-[#64748B]">
              {period} · {positionLabel}
            </p>
          </div>
          <button
            type="button"
            aria-label="Đóng"
            onClick={onClose}
            className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mobile: cuộn chung xem trước + tùy chỉnh; Desktop: tách 2 cột riêng */}
        <div className="min-h-0 overflow-y-auto md:contents">
          {/* Cột xem trước bên trái */}
          <div className="flex shrink-0 flex-col items-center p-3 sm:p-4 md:col-start-1 md:row-span-3 md:row-start-1 md:h-full md:max-w-[calc(100vw-18rem)] md:overflow-auto md:p-4">
            <div className="my-auto flex w-full justify-center">
              <PortraitStage
                cardRef={cardRef}
                frameRef={frameRef}
                scale={scale}
                baseWidth={440}
                baseHeight={estimatedBaseHeight}
              >
                <div
                  className="flex w-full flex-1 flex-col justify-between"
                  style={{ backgroundColor: theme.surface }}
                >
                  <div>
                    {/* Header bo sóng màu tùy chọn */}
                    <div
                      className="relative overflow-hidden pt-4"
                      style={{ background: theme.headerGrad }}
                    >
                      <span className="pointer-events-none absolute -top-6 -left-6 h-24 w-24 rounded-full bg-white/10" />
                      <span className="pointer-events-none absolute top-4 -right-5 h-20 w-20 rounded-full bg-white/10" />
                      <DotGrid className="top-3 right-4" />
                      <DotGrid className="bottom-4 left-4" />

                      <div className="relative z-10 px-6 text-center">
                        <p
                          className="truncate text-[11px] font-bold tracking-[0.08em] uppercase"
                          style={{ color: theme.subText }}
                        >
                          {headerTopLabel}
                        </p>
                        <h3
                          className="font-heading mt-0.5 text-[20px] font-extrabold leading-tight tracking-tight text-white uppercase"
                          style={{ textShadow: "0 1px 2px rgba(15, 23, 42, 0.25)" }}
                        >
                          {settings.cardTitle}
                        </h3>
                        <span
                          className="mt-1.5 inline-flex items-center rounded-full border border-white/25 px-3.5 py-0.5 text-[11.5px] font-semibold text-white"
                          style={{ backgroundColor: theme.pillBg }}
                        >
                          {headerPillLabel}
                        </span>
                      </div>

                      <svg
                        viewBox="0 0 440 16"
                        preserveAspectRatio="none"
                        className="relative z-10 mt-2 block h-[12px] w-full"
                      >
                        <path
                          d="M0,5 C120,16 320,-4 440,9 L440,16 L0,16 Z"
                          fill={theme.surface}
                        />
                      </svg>
                    </div>

                    {/* Tên học sinh */}
                    <div
                      className="mx-4 mt-2 rounded-2xl border bg-white px-4 py-2.5"
                      style={{ borderColor: theme.border }}
                    >
                      <p className="text-[11px] font-bold tracking-wider text-[#334155] uppercase">
                        Học sinh
                      </p>
                      <p className="font-heading mt-0.5 line-clamp-2 break-words text-[20px] font-extrabold leading-snug text-[#0F172A]">
                        {student.name}
                      </p>
                    </div>

                    {/* 1. Bảng kê phép tính */}
                    <SectionDivider
                      title={isPackage ? "Chi tiết gói học" : "Chi tiết buổi học"}
                      theme={theme}
                    />

                    <div
                      className="mx-4 mt-1.5 rounded-2xl border bg-white px-4 py-2.5"
                      style={{ borderColor: theme.border }}
                    >
                      {isPackage ? (
                        <dl className="text-[13px]">
                          <Line
                            label="Gói đăng ký"
                            value={`Gói ${room.packageSize || quote.billable} buổi`}
                          />
                          <Line
                            label="Còn lại"
                            value={`${student.remainingSessions} buổi`}
                            isLast={adjustment === 0}
                          />
                          {adjustment !== 0 ? (
                            <Line
                              label={reason ? `Điều chỉnh (${reason})` : "Điều chỉnh"}
                              value={formatSignedVnd(adjustment)}
                              valueTone={adjustment < 0 ? "text-[#15803D]" : "text-[#B45309]"}
                              isLast
                            />
                          ) : null}
                        </dl>
                      ) : (
                        <>
                          <dl className="text-[13px]">
                            {showDetailedAttendanceLine ? (
                              <>
                                <Line label="Đi học" value={`${quote.present} buổi`} />
                                {quote.absent > 0 ? (
                                  <Line label="Nghỉ" value={`${quote.absent} buổi`} />
                                ) : null}
                              </>
                            ) : null}
                            <Line label="Số buổi tính phí" value={`${quote.billable} buổi`} />
                            <Line
                              label="Đơn giá"
                              value={`${formatVnd(effectiveFee)}/buổi`}
                              isLast={adjustment === 0}
                            />
                            {adjustment !== 0 ? (
                              <Line
                                label={reason ? `Điều chỉnh (${reason})` : "Điều chỉnh"}
                                value={formatSignedVnd(adjustment)}
                                valueTone={adjustment < 0 ? "text-[#15803D]" : "text-[#B45309]"}
                                isLast
                              />
                            ) : null}
                          </dl>

                          {showDates && attendedDates.length > 0 ? (
                            <div className="mt-2 border-t border-[#E2E8F0] pt-2">
                              <p className="text-[11px] font-bold text-[#334155]">
                                Ngày đi học ({attendedDates.length} buổi):
                              </p>
                              <div
                                className={`mt-1 flex flex-wrap ${
                                  compactChips ? "gap-1" : "gap-1.5"
                                }`}
                              >
                                {visibleDates.map((d) => (
                                  <span
                                    key={d}
                                    style={{
                                      backgroundColor: theme.chipBg,
                                      borderColor: theme.chipBorder,
                                      color: theme.chipText,
                                    }}
                                    className={
                                      compactChips
                                        ? "rounded border px-1.5 py-[1px] text-[9.5px] font-bold leading-tight tabular-nums"
                                        : "rounded-md border px-2 py-0.5 text-[11px] font-bold tabular-nums"
                                    }
                                  >
                                    {d}
                                  </span>
                                ))}
                                {hiddenDatesCount > 0 ? (
                                  <span
                                    style={{
                                      backgroundColor: theme.chipBg,
                                      borderColor: theme.chipBorder,
                                      color: theme.chipText,
                                    }}
                                    className="rounded border px-1.5 py-[1px] text-[9.5px] font-extrabold leading-tight tabular-nums"
                                  >
                                    +{hiddenDatesCount} buổi
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          ) : null}
                        </>
                      )}
                    </div>

                    {/* 2. Khối Tổng số tiền */}
                    <div
                      className="mx-4 mt-2.5 rounded-2xl px-4 py-2.5 text-center text-white"
                      style={{ background: theme.totalGrad }}
                    >
                      <p
                        className="text-[11px] font-bold tracking-[0.08em] uppercase"
                        style={{ color: theme.subText }}
                      >
                        Tổng số tiền
                      </p>
                      <p
                        className="font-heading mt-0.5 text-[26px] font-extrabold leading-none tracking-tight tabular-nums"
                        style={{ textShadow: "0 1px 2px rgba(15, 23, 42, 0.25)" }}
                      >
                        {formatVnd(displayAmount)}
                      </p>
                    </div>
                    <p className="mt-1 px-4 text-center text-[11px] font-semibold italic text-[#1E293B]">
                      (Bằng chữ: {wordsText})
                    </p>

                    {/* 3. Khối mã QR thanh toán */}
                    {qrMode === "hidden" && !hasBankText ? null : (
                      <div
                        className="mx-4 mt-2.5 rounded-2xl border-[1.5px] border-dashed bg-white p-3"
                        style={{ borderColor: theme.qrBorder }}
                      >
                        {qrMode === "hidden" ? (
                          <>
                            <div className="space-y-1.5 text-[11.5px]">
                              <p
                                className="text-[10.5px] font-extrabold tracking-wider uppercase"
                                style={{ color: theme.accentText }}
                              >
                                Thông tin chuyển khoản
                              </p>
                              {bankName ? (
                                <p className="font-bold text-[#0F172A]">Ngân hàng: {bankName}</p>
                              ) : null}
                              {cleanAccount ? (
                                <p className="font-heading text-[13px] font-extrabold text-[#0F172A] tabular-nums">
                                  STK: {cleanAccount}
                                </p>
                              ) : null}
                              {accountHolder ? (
                                <p className="font-bold text-[#0F172A] uppercase">
                                  Chủ TK: {accountHolder}
                                </p>
                              ) : null}
                              {note ? (
                                <p className="font-bold" style={{ color: theme.accentText }}>
                                  Nội dung CK: {note}
                                </p>
                              ) : null}
                            </div>
                            <p className="mt-2 border-t border-[#E2E8F0] pt-1.5 text-center text-[11px] font-semibold text-[#1E293B]">
                              Cảm ơn quý phụ huynh đã tin tưởng và đồng hành cùng lớp
                            </p>
                          </>
                        ) : displayAmount <= 0 ? (
                          <p className="py-4 text-center text-[12.5px] font-semibold text-[#15803D]">
                            Không phát sinh số tiền cần thanh toán trong kỳ này.
                          </p>
                        ) : activeQrUrl ? (
                          <>
                            <div className="flex items-center gap-3">
                              <div
                                className="flex h-[196px] w-[196px] shrink-0 items-center justify-center rounded-xl border bg-white p-1"
                                style={{ borderColor: theme.qrBoxBorder }}
                              >
                                <img
                                  src={activeQrUrl}
                                  alt="Mã QR chuyển khoản"
                                  className="h-full w-full object-contain"
                                />
                              </div>

                              <div className="min-w-0 flex-1 space-y-1.5 text-[11.5px]">
                                <p
                                  className="text-[10.5px] font-extrabold tracking-wider uppercase"
                                  style={{ color: theme.accentText }}
                                >
                                  Mã thanh toán
                                </p>
                                {bankName ? (
                                  <div>
                                    <p className="text-[10px] font-semibold text-[#475569]">
                                      Ngân hàng
                                    </p>
                                    <p className="truncate font-extrabold text-[#0F172A]">
                                      {bankName}
                                    </p>
                                  </div>
                                ) : null}
                                {cleanAccount ? (
                                  <div>
                                    <p className="text-[10px] font-semibold text-[#475569]">
                                      Số tài khoản
                                    </p>
                                    <p className="font-heading text-[13px] font-extrabold tracking-wide text-[#0F172A] tabular-nums">
                                      {cleanAccount}
                                    </p>
                                  </div>
                                ) : null}
                                {accountHolder ? (
                                  <div>
                                    <p className="text-[10px] font-semibold text-[#475569]">
                                      Chủ tài khoản
                                    </p>
                                    <p className="break-words text-[12px] font-extrabold leading-tight text-[#0F172A] uppercase">
                                      {accountHolder}
                                    </p>
                                  </div>
                                ) : null}
                                <div>
                                  <p className="text-[10px] font-semibold text-[#475569]">
                                    Nội dung CK
                                  </p>
                                  <p
                                    className="break-words text-[12px] font-extrabold leading-tight"
                                    style={{ color: theme.accentText }}
                                  >
                                    {note}
                                  </p>
                                </div>
                              </div>
                            </div>

                            <p className="mt-2 border-t border-[#E2E8F0] pt-1.5 text-center text-[11px] font-semibold text-[#1E293B]">
                              Cảm ơn quý phụ huynh đã tin tưởng và đồng hành cùng lớp
                            </p>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={onOpenSettings}
                            className="w-full cursor-pointer rounded-xl border border-[#2563EB] py-3 text-center text-[12.5px] font-semibold text-[#2563EB] hover:bg-[#EFF6FF]"
                          >
                            {qrMode === "upload"
                              ? "Chưa có ảnh QR cá nhân. Mở cài đặt học phí & QR"
                              : "Chưa chọn ngân hàng hoặc số tài khoản. Mở cài đặt học phí & QR"}
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Chân phiếu watermark đơn sắc 2 dòng + ngày lập phiếu */}
                  <footer
                    className="mt-2.5 flex shrink-0 items-center justify-between gap-2 border-t px-4 py-2.5"
                    style={{ borderColor: theme.border }}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <NextClassLogo variant="mono" size="sm" showText={false} />
                      <div className="min-w-0 leading-snug">
                        <p className="truncate text-[11px] font-bold text-[#0F172A]">
                          Hệ thống quản lý lớp học của {footerOwnerLabel}
                        </p>
                        <p className="text-[10.5px] font-semibold text-[#334155]">
                          Vận hành bởi NextClass
                        </p>
                      </div>
                    </div>
                    <div className="shrink-0 text-right leading-snug">
                      <p className="text-[10.5px] font-semibold text-[#334155]">Ngày lập phiếu</p>
                      <p className="text-[11px] font-bold text-[#0F172A] tabular-nums">
                        {issuedDateLabel}
                      </p>
                    </div>
                  </footer>
                </div>
              </PortraitStage>
            </div>
          </div>

          {/* Điều khiển */}
          <aside className="w-full shrink-0 border-t border-[#E2E8F0] bg-white p-4 md:col-start-2 md:row-start-2 md:min-h-0 md:overflow-y-auto md:border-t-0 md:border-l">
            {/* Điều hướng học sinh trước / tiếp theo */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!onPrev}
                onClick={onPrev}
                className="inline-flex h-10 cursor-pointer items-center justify-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-2.5 text-xs font-semibold text-[#0F172A] transition hover:border-[#2563EB] hover:text-[#2563EB] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>HS trước</span>
              </button>
              <button
                type="button"
                disabled={!onNext}
                onClick={onNext}
                className="inline-flex h-10 cursor-pointer items-center justify-center gap-1 rounded-xl border border-[#2563EB] bg-[#EFF6FF] px-2.5 text-xs font-semibold text-[#1D4ED8] transition hover:bg-[#DBEAFE] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <span>HS tiếp theo</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Bảng màu tùy chọn phiếu (5 màu) */}
            <div className="mt-4">
              <p className="text-xs font-medium text-[#475569]">Màu sắc phiếu</p>
              <div className="mt-1.5 flex items-center gap-2">
                {SLIP_THEMES.map((item) => {
                  const selected = item.id === theme.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      title={item.name}
                      aria-label={item.name}
                      onClick={() => onSelectTheme(item.id)}
                      className={`grid h-10 w-10 cursor-pointer items-center justify-center rounded-full border-2 transition ${
                        selected ? "scale-105 border-[#0F172A]" : "border-white hover:scale-105"
                      }`}
                      style={{ backgroundColor: item.swatch }}
                    >
                      {selected ? <Check className="h-3.5 w-3.5 text-white" /> : null}
                    </button>
                  );
                })}
              </div>
            </div>

            {paid ? (
              <p className="mt-4 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2 text-xs text-[#166534]">
                Đã khóa số tiền đã thu ({formatVnd(displayAmount)}). Chuyển về <strong>Chưa thu</strong> nếu muốn chỉnh lại.
              </p>
            ) : null}

            <label className="mt-4 block text-xs font-medium text-[#475569]">
              Điều chỉnh (+/- VNĐ)
              <input
                value={adjText}
                disabled={paid}
                placeholder="0 (VD: -100.000)"
                onChange={(event) => {
                  const raw = event.target.value;
                  const trimmed = raw.trim();
                  const sign = /^[-−–]/.test(trimmed)
                    ? "-"
                    : trimmed.startsWith("+")
                      ? "+"
                      : "";
                  const digits = raw.replace(/\D/g, "");
                  const formatted = digits
                    ? `${sign}${new Intl.NumberFormat("vi-VN").format(Number(digits))}`
                    : sign;
                  setAdjText(formatted);
                  onOverride({ adjustment: parseSignedVnd(formatted) });
                }}
                className="mt-1 h-11 w-full rounded-xl border border-[#E2E8F0] px-3 text-base tabular-nums outline-none focus:border-[#2563EB] disabled:cursor-not-allowed disabled:bg-[#F8FAFC] disabled:text-[#94A3B8] md:h-10 md:text-sm"
              />
            </label>

            <label className="mt-3 block text-xs font-medium text-[#475569]">
              Lý do điều chỉnh
              <input
                value={override?.reason ?? ""}
                disabled={paid}
                placeholder="Giảm 1 buổi anh em ruột"
                onChange={(event) => onOverride({ reason: event.target.value })}
                className="mt-1 h-11 w-full rounded-xl border border-[#E2E8F0] px-3 text-base outline-none focus:border-[#2563EB] disabled:cursor-not-allowed disabled:bg-[#F8FAFC] disabled:text-[#94A3B8] md:h-10 md:text-sm"
              />
            </label>

            {noteHasForbidden ? (
              <p className="mt-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]">
                Mẫu nội dung CK đang chứa chữ &quot;Học phí&quot;. Hãy sửa trong Cài đặt học phí &amp; QR.
              </p>
            ) : null}

            {!isPackage ? (
              <label className="mt-3 flex min-h-11 cursor-pointer items-center justify-between rounded-xl border border-[#E2E8F0] px-3 py-2.5 text-xs font-semibold text-[#334155]">
                <span>Hiện danh sách ngày đi học</span>
                <input
                  type="checkbox"
                  checked={showDates}
                  onChange={(event) => setShowDates(event.target.checked)}
                  className="h-4 w-4 cursor-pointer accent-[#2563EB]"
                />
              </label>
            ) : null}
          </aside>
        </div>

        {/* Thanh Copy / Chia sẻ / Tải ảnh cố định ở đáy (mobile) / cuối cột phải (desktop) */}
        <div className="shrink-0 border-t border-[#E2E8F0] bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-4px_12px_rgba(15,23,42,0.06)] md:col-start-2 md:row-start-3 md:border-l md:pb-4 md:shadow-none [&_button]:cursor-pointer">
          <CardExportActions
            key={`${room.id}:${student.id}:${period}`}
            cardRef={cardRef}
            fileName={`Phieu-hoc-phi-${fileSlug(student.name)}.png`}
            onCopied={onCopied}
          />
        </div>
      </div>
    </div>
  );
}

function SectionDivider({ title, theme }: { title: string; theme: SlipTheme }) {
  return (
    <div className="mx-4 mt-2 flex items-center justify-center gap-2">
      <span className="h-px w-6" style={{ backgroundColor: theme.dividerLine }} />
      <span
        className="text-[10.5px] font-extrabold tracking-[0.14em] uppercase"
        style={{ color: theme.accentText }}
      >
        {title}
      </span>
      <span className="h-px w-6" style={{ backgroundColor: theme.dividerLine }} />
    </div>
  );
}

function DotGrid({ className }: { className: string }) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute grid grid-cols-3 gap-[3px] opacity-35 ${className}`}
    >
      {Array.from({ length: 9 }).map((_, idx) => (
        <span key={idx} className="h-[3px] w-[3px] rounded-full bg-white" />
      ))}
    </div>
  );
}

function Line({
  label,
  value,
  valueTone = "text-[#0F172A]",
  isLast = false,
}: {
  label: string;
  value: string;
  valueTone?: string;
  isLast?: boolean;
}) {
  return (
    <div
      className={`flex items-center justify-between gap-3 py-1 ${
        isLast ? "" : "border-b border-[#F1F5F9]"
      }`}
    >
      <dt className="min-w-0 truncate font-semibold text-[#1E293B]">{label}</dt>
      <dd className={`shrink-0 text-right font-heading font-extrabold tabular-nums ${valueTone}`}>
        {value}
      </dd>
    </div>
  );
}

function extractAttendedDates(
  attendance: Record<string, TodayStatus>,
  classId: string,
  studentId: string,
  period: string,
) {
  const monthMatch = period.match(/(\d{1,2})\/(\d{4})/) ?? period.match(/(\d{4})-(\d{1,2})/);
  let yearPrefix = "";
  if (monthMatch) {
    if (monthMatch[1].length === 4) {
      yearPrefix = `${monthMatch[1]}-${monthMatch[2].padStart(2, "0")}`;
    } else {
      yearPrefix = `${monthMatch[2]}-${monthMatch[1].padStart(2, "0")}`;
    }
  }

  return sessionMarks(attendance, classId, studentId)
    .filter((item) => item.status === "present")
    .filter((item) => !yearPrefix || item.date.startsWith(yearPrefix))
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((item) => {
      const [, month, day] = item.date.split("-");
      return `${day}/${month}`;
    });
}

const DIGITS = ["không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín"];
const UNITS = ["", "nghìn", "triệu", "tỷ"];

function readThreeDigits(num: number, full: boolean) {
  const hundreds = Math.floor(num / 100);
  const tens = Math.floor((num % 100) / 10);
  const ones = num % 10;
  const parts: string[] = [];

  if (hundreds > 0 || full) {
    parts.push(`${DIGITS[hundreds]} trăm`);
  }
  if (tens > 1) {
    parts.push(`${DIGITS[tens]} mươi`);
    if (ones === 1) parts.push("mốt");
    else if (ones === 5) parts.push("lăm");
    else if (ones > 0) parts.push(DIGITS[ones]);
  } else if (tens === 1) {
    parts.push("mười");
    if (ones === 5) parts.push("lăm");
    else if (ones > 0) parts.push(DIGITS[ones]);
  } else if (ones > 0) {
    if (hundreds > 0 || full) parts.push("lẻ");
    parts.push(DIGITS[ones]);
  }

  return parts.join(" ");
}

function vndToWords(amount: number) {
  const clean = Math.max(0, Math.round(amount));
  if (clean === 0) return "Không đồng";

  const groups: number[] = [];
  let temp = clean;
  while (temp > 0) {
    groups.push(temp % 1000);
    temp = Math.floor(temp / 1000);
  }

  const parts: string[] = [];
  for (let i = groups.length - 1; i >= 0; i -= 1) {
    const group = groups[i];
    if (group === 0) continue;
    const isFirst = i === groups.length - 1;
    const text = readThreeDigits(group, !isFirst);
    const unit = UNITS[i] ?? "";
    parts.push(unit ? `${text} ${unit}` : text);
  }

  const sentence = `${parts.join(" ").trim()} đồng`;
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
}

function formatFeeInput(value: number) {
  if (!Number.isFinite(value) || value < 0) return "";
  return value === 0 ? "0" : new Intl.NumberFormat("vi-VN").format(value);
}

function formatSignedInput(value: number) {
  const sign = value < 0 ? "-" : "";
  return `${sign}${new Intl.NumberFormat("vi-VN").format(Math.abs(value))}`;
}

function formatSignedVnd(value: number) {
  const sign = value > 0 ? "+" : value < 0 ? "-" : "";
  return `${sign}${formatVnd(Math.abs(value))}`;
}

function parseSignedVnd(raw: string) {
  const negative = /^[-−–]/.test(raw.trim());
  const amount = Number(raw.replace(/\D/g, "")) || 0;
  return negative && amount > 0 ? -amount : amount;
}

function formatPaidAt(iso: string) {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: VIETNAM_TZ,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(date);
  const day = parts.find((part) => part.type === "day")?.value ?? "";
  const month = parts.find((part) => part.type === "month")?.value ?? "";
  const year = parts.find((part) => part.type === "year")?.value ?? "";
  return `${day}/${month}/${year}`;
}

function safeFileToken(raw: string): string {
  return fileSlug(raw)
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function phoneTelHref(phone: string) {
  return phone.replace(/[^\d+]/g, "");
}

function excelTextCell(raw: string): string {
  const text = String(raw);
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

function excelPhoneCell(raw: string): string {
  const cleaned = raw.replace(/[\r\n]+/g, " ").replaceAll('"', "").trim();
  if (!cleaned) return '""';
  return `"=""${cleaned}"""`;
}

function downloadLedger(
  roomName: string,
  period: string,
  rows: {
    student: DemoStudent;
    quote: Quote;
    override?: StudentFeeOverride;
    paid: boolean;
    displayAmount: number;
    record?: PaymentRecord;
  }[],
) {
  const header = [
    "Họ tên",
    "SĐT",
    "Kỳ",
    "Tổng buổi",
    "Đi học",
    "Nghỉ",
    "Số buổi tính phí",
    "Điều chỉnh",
    "Lý do điều chỉnh",
    "Số tiền",
    "Trạng thái",
    "Ngày thu",
  ];
  const lines = rows.map((row) =>
    [
      excelTextCell(row.student.name),
      excelPhoneCell(row.student.phone),
      excelTextCell(period),
      `"${row.quote.periodCount}"`,
      `"${row.quote.present}"`,
      `"${row.quote.absent}"`,
      `"${row.quote.billable}"`,
      `"${row.override?.adjustment ?? 0}"`,
      excelTextCell(row.override?.reason ?? ""),
      `"${row.displayAmount}"`,
      `"${row.paid ? "Đã thu" : "Chưa thu"}"`,
      `"${row.record?.paidAt ? formatPaidAt(row.record.paidAt) : ""}"`,
    ].join(","),
  );
  const blob = new Blob([`\uFEFF${header.join(",")}\n${lines.join("\n")}`], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const safeRoom = safeFileToken(roomName) || "lop";
  const safePeriod = safeFileToken(period) || "ky-hoc-phi";
  const link = document.createElement("a");
  link.href = url;
  link.download = `doi-soat-${safeRoom}-${safePeriod}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function normalizeQrFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      try {
        if (!image.width || !image.height) {
          reject(new Error("Kích thước ảnh QR không hợp lệ"));
          return;
        }
        const size = 360;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const context = canvas.getContext("2d");
        if (!context) {
          reject(new Error("Không tạo được ảnh QR"));
          return;
        }
        context.fillStyle = "#FFFFFF";
        context.fillRect(0, 0, size, size);
        const scale = Math.min(size / image.width, size / image.height);
        const w = image.width * scale;
        const h = image.height * scale;
        context.imageSmoothingEnabled = false;
        context.drawImage(image, (size - w) / 2, (size - h) / 2, w, h);
        resolve(canvas.toDataURL("image/png"));
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Không đọc được ảnh QR"));
    };
    image.src = objectUrl;
  });
}
