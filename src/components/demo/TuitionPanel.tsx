"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileText,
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
  type StudentFeeOverride,
} from "@/lib/classStore";
import { currentTuitionMonth, quoteClassPeriod, type TodayStatus, type TuitionQuote } from "@/lib/billing";
import { fileSlug, formatVnd, stripVietnamese, vietQrUrl } from "@/lib/format";

const BANKS = [
  { bin: "970422", name: "MB Bank" },
  { bin: "970436", name: "Vietcombank" },
  { bin: "970415", name: "VietinBank" },
  { bin: "970418", name: "BIDV" },
  { bin: "970405", name: "Agribank" },
  { bin: "970407", name: "Techcombank" },
  { bin: "970416", name: "ACB" },
  { bin: "970423", name: "TPBank" },
  { bin: "970432", name: "VPBank" },
  { bin: "970403", name: "Sacombank" },
] as const;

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

export function TuitionPanel({
  classId,
  classes,
  onSaveClass,
  teacher,
  attendance,
  students,
  payments,
  paymentSetup,
  initialFilter,
  onPaymentSetup,
  onTogglePaid,
}: {
  classId: string;
  classes: ClassRoom[];
  onSaveClass: (room: ClassRoom) => void;
  teacher: string;
  attendance: Record<string, TodayStatus>;
  students: DemoStudent[];
  payments: PaymentRecord[];
  paymentSetup: PaymentSetup;
  initialFilter?: "all" | "open" | "paid";
  onPaymentSetup: (patch: Partial<PaymentSetup>) => void;
  onTogglePaid: (input: { studentId: string; billingPeriod: string; sessionsCount: number; amount: number; paid: boolean; packageCredit?: number }) => void;
}) {
  const room = classes.find((item) => item.id === classId) ?? classes[0];
  const [period, setPeriod] = useState(currentTuitionMonth);
  const sentMarks = useSentMarks();
  const [filter, setFilter] = useState<"all" | "open" | "paid">(initialFilter ?? "all");
  const [query, setQuery] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [slipId, setSlipId] = useState<string | null>(null);
  const [themeId, setThemeId] = useState<string>("blue");

  useEffect(() => {
    if (initialFilter) setFilter(initialFilter);
  }, [initialFilter]);

  if (!room) return null;

  const settings = classSlipSettings(paymentSetup, room.id, room.fee);
  const quoted = quoteClassPeriod({
    mode: room.billingMode || "postpaid",
    fee: settings.feePerSession,
    plannedSessions: room.plannedSessions || 8,
    packageSize: room.packageSize || 8,
    period,
    students: students.map((student) => {
      const override = paymentSetup.overrides[`${room.id}:${student.id}`];
      const record = payments.find((item) => item.id === paymentId(room.id, student.id, period));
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
    const override = paymentSetup.overrides[`${room.id}:${student.id}`];
    const record = payments.find((item) => item.id === paymentId(room.id, student.id, period));
    return [{ student, override, quote: line.quote, record, paid: line.paid }];
  });
  const expected = rows.reduce((sum, row) => sum + row.quote.total, 0);
  const collected = rows.filter((row) => row.paid).reduce((sum, row) => sum + row.quote.total, 0);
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
  const nextStudentId = slipIndex >= 0 && slipIndex < navPool.length - 1 ? navPool[slipIndex + 1].student.id : null;

  const activeTheme = SLIP_THEMES.find((item) => item.id === themeId) ?? SLIP_THEMES[0];
  const classCode = stripVietnamese(room.name).replace(/[^A-Za-z0-9]/g, "").slice(0, 12).toUpperCase() || room.id.toUpperCase();
  const heading = teacher.startsWith("Lớp") ? teacher : room.name;

  function saveOverride(studentId: string, patch: Partial<StudentFeeOverride>) {
    const key = `${room.id}:${studentId}`;
    const current = paymentSetup.overrides[key] ?? { billableSessions: null, adjustment: 0, reason: "" };
    onPaymentSetup({ overrides: { ...paymentSetup.overrides, [key]: { ...current, ...patch } } });
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-heading text-lg font-extrabold tracking-tight text-[#0F172A]">Học phí</h2>

        <div className="flex flex-wrap items-center gap-2">
          <MonthYearPicker value={period} onChange={setPeriod} />
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-xs font-semibold text-[#0F172A] hover:border-[#2563EB] hover:text-[#2563EB]"
          >
            <Settings2 className="h-3.5 w-3.5 text-[#2563EB]" />
            <span>Cài đặt học phí &amp; QR</span>
          </button>
          <button
            type="button"
            onClick={() => downloadLedger(period, rows)}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-xs font-semibold text-[#334155] hover:border-[#2563EB] hover:text-[#2563EB]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Xuất Excel</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
          value={formatVnd(Math.max(0, expected - collected))}
          tone="#C2410C"
        />
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="flex rounded-xl border border-[#E2E8F0] bg-white p-1">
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
              className={`h-8 cursor-pointer rounded-lg px-3 text-xs font-semibold ${filter === id ? "bg-[#EFF6FF] text-[#2563EB]" : "text-[#475569]"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Tên hoặc SĐT"
          className="h-10 min-w-0 flex-1 rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm outline-none focus:border-[#2563EB]"
        />
      </div>

      <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white">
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
              listed.map((row, index) => (
                <tr key={row.student.id} className="border-b border-[#E2E8F0] last:border-0 hover:bg-[#F8FAFC]">
                  <td className="px-3 py-3 text-[#64748B] tabular-nums">{index + 1}</td>
                  <td className="px-3 py-3">
                    <p className="font-medium">
                      <span className="inline-flex items-center gap-2">
                        {row.student.name}
                        {sentMarks.sent[`tuition:${room.id}:${row.student.id}:${period}`] ? (
                          <span className="rounded-full bg-[#DCFCE7] px-1.5 py-0.5 text-[10px] font-semibold text-[#15803D]">Đã gửi</span>
                        ) : null}
                      </span>
                    </p>
                    <p className="text-xs text-[#64748B]">{row.student.phone || "Chưa có SĐT"}</p>
                  </td>
                  <td className="px-3 py-3 text-xs text-[#334155] tabular-nums">
                    <div className="inline-flex flex-wrap items-center gap-1.5">
                      <span>
                        Có mặt <strong className="font-semibold text-[#0F172A]">{row.quote.present}</strong>
                        {" · "}
                        Nghỉ <strong className="font-semibold text-[#0F172A]">{row.quote.absent}</strong>
                      </span>
                      <span className="rounded-md bg-[#F1F5F9] px-1.5 py-0.5 text-[11px] font-semibold text-[#475569]">
                   
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-3 tabular-nums">
                    <p className="font-heading font-bold text-[#0F172A]">{formatVnd(row.quote.total)}</p>
                    {row.override?.adjustment ? (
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
                      title={row.paid ? "Bấm để chuyển về Chưa thu" : "Bấm để đánh dấu Đã thu"}
                      onClick={() =>
                        onTogglePaid({
                          studentId: row.student.id,
                          billingPeriod: period,
                          sessionsCount: row.quote.billable,
                          amount: row.quote.total,
                          paid: !row.paid,
                          packageCredit: room.billingMode === "session_package" ? room.packageSize : 0,
                        })
                      }
                      className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition active:scale-[0.98] ${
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
                      <ChevronDown className="h-3 w-3 opacity-70" />
                    </button>
                    {row.paid && row.record?.paidAt ? <p className="mt-1 text-[11px] text-[#64748B]">{formatPaidAt(row.record.paidAt)}</p> : null}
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
              ))
            )}
          </tbody>
        </table>
      </div>

      {settingsOpen ? (
        <SettingsModal
          room={room}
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
              qrMode: next.customQrUrl ? "upload" : "auto",
              classes: {
                ...paymentSetup.classes,
                [room.id]: { ...settings, feePerSession: next.feePerSession, cardTitle: next.cardTitle, noteTemplate: next.noteTemplate },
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
          period={period}
          classCode={classCode}
          settings={settings}
          setup={paymentSetup as SafePaymentSetup}
          attendance={attendance}
          student={openSlip.student}
          quote={openSlip.quote}
          override={openSlip.override}
          theme={activeTheme}
          onSelectTheme={setThemeId}
          positionLabel={`${slipIndex + 1}/${navPool.length}`}
          onPrev={prevStudentId ? () => setSlipId(prevStudentId) : undefined}
          onNext={nextStudentId ? () => setSlipId(nextStudentId) : undefined}
          onClose={() => setSlipId(null)}
          onOverride={(patch) => saveOverride(openSlip.student.id, patch)}
          onOpenSettings={() => setSettingsOpen(true)}
          onCopied={() => sentMarks.mark(`tuition:${room.id}:${openSlip.student.id}:${period}`)}
        />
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
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
      <div className="flex items-center gap-2.5">
        <span
          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg"
          style={{ backgroundColor: iconBg, color: iconColor }}
        >
          <Icon className="h-4 w-4" />
        </span>
        <p className="text-xs font-semibold text-[#475569]">{label}</p>
      </div>
      <p className="mt-2.5 font-heading text-xl font-extrabold tracking-tight tabular-nums sm:text-2xl" style={{ color: tone }}>
        {value}
      </p>
    </div>
  );
}

function SettingsModal({
  room,
  settings,
  setup,
  onClose,
  onSave,
}: {
  room: ClassRoom;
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
  }) => void;
}) {
  const uploadRef = useRef<HTMLInputElement>(null);
  const [fee, setFee] = useState(settings.feePerSession || room.fee || 150000);
  const [title, setTitle] = useState(settings.cardTitle);
  const [note, setNote] = useState(settings.noteTemplate);
  const [bankBin, setBankBin] = useState(setup.bankBin || "970422");
  const [account, setAccount] = useState(setup.bankAccount);
  const [accountName, setAccountName] = useState(setup.bankAccountName ?? "");
  const [qr, setQr] = useState(setup.customQrUrl);
  const [error, setError] = useState("");

  async function onFile(file: File | undefined) {
    if (!file) return;
    try {
      setQr(await normalizeQrFile(file));
      setError("");
    } catch {
      setError("Không đọc được ảnh QR.");
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0F172A]/40 p-3 sm:items-center">
      <form
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (/học\s*phí/i.test(note)) {
            setError("Nội dung chuyển khoản không ghi từ Học phí.");
            return;
          }
          onSave({
            feePerSession: fee,
            cardTitle: title.trim() || DEFAULT_CARD_TITLE,
            noteTemplate: note.trim() || DEFAULT_NOTE_TEMPLATE,
            bankBin,
            bankAccount: account.replace(/\D/g, ""),
            bankAccountName: accountName.trim().toUpperCase(),
            customQrUrl: qr,
          });
        }}
      >
        <div className="flex items-center justify-between">
          <p className="font-heading text-lg font-bold">Cài đặt học phí &amp; QR</p>
          <button type="button" aria-label="Đóng" onClick={onClose} className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]">
            <X className="h-5 w-5" />
          </button>
        </div>
        <label className="mt-3 block text-xs font-medium text-[#475569]">
          Đơn giá mỗi buổi (VNĐ)
          <input value={formatFeeInput(fee)} onChange={(event) => setFee(Number(event.target.value.replace(/\D/g, "")) || 0)} inputMode="numeric" className="mt-1 h-10 w-full rounded-xl border border-[#E2E8F0] px-3 text-sm" />
        </label>
        <label className="mt-3 block text-xs font-medium text-[#475569]">
          Tiêu đề phiếu
          <input value={title} onChange={(event) => setTitle(event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#E2E8F0] px-3 text-sm" />
        </label>
        <label className="mt-3 block text-xs font-medium text-[#475569]">
          Mẫu nội dung chuyển khoản
          <input value={note} onChange={(event) => setNote(event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#E2E8F0] px-3 text-sm" />
        </label>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <label className="text-xs font-medium text-[#475569]">
            Ngân hàng
            <select value={bankBin} onChange={(event) => setBankBin(event.target.value)} className="mt-1 h-10 w-full cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-2 text-sm">
              {BANKS.map((bank) => (
                <option key={bank.bin} value={bank.bin}>
                  {bank.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-[#475569]">
            Số tài khoản
            <input value={account} onChange={(event) => setAccount(event.target.value.replace(/\D/g, "").slice(0, 19))} inputMode="numeric" className="mt-1 h-10 w-full rounded-xl border border-[#E2E8F0] px-3 text-sm" />
          </label>
        </div>
        <label className="mt-3 block text-xs font-medium text-[#475569]">
          Tên chủ tài khoản
          <input
            value={accountName}
            onChange={(event) => setAccountName(event.target.value)}
            placeholder="NGUYEN MINH QUAN"
            className="mt-1 h-10 w-full rounded-xl border border-[#E2E8F0] px-3 text-sm uppercase"
          />
        </label>
        <div className="mt-3 rounded-xl border border-[#E2E8F0] p-3">
          <p className="text-sm font-semibold">Hoặc tải ảnh mã QR cá nhân lên</p>
          <input ref={uploadRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(event) => void onFile(event.target.files?.[0])} />
          <button type="button" onClick={() => uploadRef.current?.click()} className="mt-2 h-9 cursor-pointer rounded-xl border border-[#E2E8F0] px-3 text-xs font-semibold hover:border-[#2563EB] hover:text-[#2563EB]">
            Tải ảnh QR
          </button>
          {qr ? (
            <div className="mt-2 flex items-center gap-3">
              <img src={qr} alt="QR cá nhân" className="h-16 w-16 rounded-md border border-[#E2E8F0] object-contain" />
              <button type="button" onClick={() => setQr(null)} className="cursor-pointer text-xs font-semibold text-[#B91C1C]">
                Gỡ ảnh QR cá nhân
              </button>
            </div>
          ) : (
            <p className="mt-2 text-xs text-[#15803D]">Đang dùng VietQR tự động.</p>
          )}
        </div>
        {error ? <p className="mt-2 text-sm text-[#B91C1C]">{error}</p> : null}
        <button type="submit" className="mt-4 h-10 w-full cursor-pointer rounded-xl bg-[#2563EB] text-sm font-semibold text-white hover:bg-[#1D4ED8]">
          Lưu cài đặt
        </button>
      </form>
    </div>
  );
}

function resolveTeacherShortLabel(teacher: string): string {
  const extractFromText = (source: string): string => {
    const match = source.match(/\b(thầy|cô)\s+([a-zA-ZÀ-ỹĐđ]+)/i);
    if (!match) return "";
    const role = match[1].charAt(0).toUpperCase() + match[1].slice(1).toLowerCase();
    const name = match[2].charAt(0).toUpperCase() + match[2].slice(1).toLowerCase();
    return `${role} ${name}`;
  };

  if (typeof document !== "undefined") {
    const bodyText = document.body?.innerText ?? "";
    const greetingMatch = bodyText.match(/xin\s+chào[^\n\r,]*,\s*([^\n\r]+)/i);
    if (greetingMatch?.[1]) {
      const fromGreeting = extractFromText(greetingMatch[1]);
      if (fromGreeting) return fromGreeting;
    }
    const fromBody = extractFromText(bodyText);
    if (fromBody) return fromBody;
  }

  const fromProp = extractFromText(teacher);
  if (fromProp) return fromProp;

  if (typeof window !== "undefined") {
    try {
      let role = "";
      let name = "";
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const key = window.localStorage.key(i);
        const raw = key ? window.localStorage.getItem(key) : null;
        if (!key || !raw) continue;
        const val = raw.replace(/^"|"$/g, "").trim();
        const combined = extractFromText(val);
        if (combined) return combined;
        if (!role && /^(thầy|cô)$/i.test(val)) {
          role = val.charAt(0).toUpperCase() + val.slice(1).toLowerCase();
        }
        if (
          !name &&
          /name|teacher|user|profile|account/i.test(key) &&
          val.length > 0 &&
          val.length <= 60 &&
          !val.startsWith("{") &&
          !val.startsWith("[")
        ) {
          const parts = val.replace(/\b(thầy|cô)\b/gi, "").trim().split(/\s+/).filter(Boolean);
          const last = parts.pop() ?? "";
          if (last) {
            name = last.charAt(0).toUpperCase() + last.slice(1).toLowerCase();
          }
        }
      }
      if (name) return role ? `${role} ${name}` : name;
    } catch {
      // Bỏ qua lỗi truy cập localStorage
    }
  }

  const fallbackParts = teacher
    .replace(/^lớp\s+/i, "")
    .replace(/\b(thầy|cô)\b/gi, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const fallbackLast = fallbackParts.pop() ?? "";
  return fallbackLast
    ? fallbackLast.charAt(0).toUpperCase() + fallbackLast.slice(1).toLowerCase()
    : "";
}

function SlipDrawer({
  teacher,
  heading,
  room,
  period,
  classCode,
  settings,
  setup,
  attendance,
  student,
  quote,
  override,
  theme,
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
  period: string;
  classCode: string;
  settings: ClassSlipSettings;
  setup: SafePaymentSetup;
  attendance: Record<string, TodayStatus>;
  student: DemoStudent;
  quote: Quote;
  override?: StudentFeeOverride;
  theme: SlipTheme;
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
  }, [student.id, period]);

  const isPackage = quote.mode === "session_package";
  const reason = override?.reason?.trim() ?? "";
  const adjustment = override?.adjustment ?? 0;
  const note = settings.noteTemplate
    .replaceAll("[Ten Hoc Sinh]", stripVietnamese(student.name))
    .replaceAll("[Ma Lop]", classCode)
    .replace(/\s+/g, " ")
    .trim();

  const accountReady = /^\d{6,19}$/.test(setup.bankAccount) && /^\d{6}$/.test(setup.bankBin);
  const rawQrUrl = !setup.customQrUrl && accountReady ? vietQrUrl(quote.total, note, setup.bankBin, setup.bankAccount) : "";
  const qrUrl = rawQrUrl && !rawQrUrl.includes("template=qr_only")
    ? `${rawQrUrl}${rawQrUrl.includes("?") ? "&" : "?"}template=qr_only`
    : rawQrUrl;
  const activeQrUrl = setup.customQrUrl || qrUrl;

  const bankName = BANKS.find((bank) => bank.bin === setup.bankBin)?.name ?? "";
  const accountHolder = (setup.bankAccountName ?? "").trim();

  const attendedDates = useMemo(
    () => (isPackage ? [] : extractAttendedDates(attendance, room.id, student.id, period)),
    [attendance, room.id, student.id, period, isPackage],
  );
  const compactChips = attendedDates.length > 6;

  const cleanRoomName = room.name.replace(/^lớp\s+/i, "").trim();
  const displayTeacher = useMemo(() => resolveTeacherShortLabel(teacher), [teacher]);

  const headerTopLabel = displayTeacher
    ? `Lớp ${cleanRoomName} - ${displayTeacher}`
    : `Lớp ${cleanRoomName}`;
  const footerOwnerLabel = displayTeacher || cleanRoomName;

  const headerPillLabel = isPackage
    ? heading === room.name
      ? `Gói ${room.packageSize || quote.billable} buổi`
      : `Lớp ${room.name} · Gói ${room.packageSize || quote.billable} buổi`
    : heading === room.name
      ? period
      : `Lớp ${room.name} · ${period}`;

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-[#0F172A]/40">
      <div className="flex h-full w-full flex-col overflow-y-auto bg-[#F1F5F9] md:w-auto md:flex-row md:overflow-hidden">
        {/* Cột xem trước bên trái */}
        <div className="flex shrink-0 items-center justify-center p-4 md:h-full">
          <PortraitStage cardRef={cardRef} frameRef={frameRef} scale={scale} baseWidth={440} baseHeight={680}>
            <div className="flex w-full flex-1 flex-col justify-between" style={{ backgroundColor: theme.surface }}>
              <div>
                {/* Header bo sóng màu tùy chọn */}
                <div className="relative overflow-hidden pt-4" style={{ background: theme.headerGrad }}>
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

                  <svg viewBox="0 0 440 16" preserveAspectRatio="none" className="relative z-10 mt-2 block h-[12px] w-full">
                    <path d="M0,5 C120,16 320,-4 440,9 L440,16 L0,16 Z" fill={theme.surface} />
                  </svg>
                </div>

                {/* Tên học sinh */}
                <div
                  className="mx-4 mt-2 rounded-2xl border bg-white px-4 py-2.5"
                  style={{ borderColor: theme.border }}
                >
                  <p className="text-[11px] font-bold tracking-wider text-[#334155] uppercase">Học sinh</p>
                  <p className="font-heading mt-0.5 line-clamp-2 break-words text-[20px] font-extrabold leading-snug text-[#0F172A]">
                    {student.name}
                  </p>
                </div>

                {/* 1. Bảng kê phép tính */}
                <SectionDivider title={isPackage ? "Chi tiết gói học" : "Chi tiết buổi học"} theme={theme} />

                <div
                  className="mx-4 mt-1.5 rounded-2xl border bg-white px-4 py-2.5"
                  style={{ borderColor: theme.border }}
                >
                  {isPackage ? (
                    <dl className="text-[13px]">
                      <Line label="Gói đăng ký" value={`Gói ${room.packageSize || quote.billable} buổi`} />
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
                        <Line label="Đi học" value={`${quote.billable} buổi`} />
                        <Line
                          label="Đơn giá"
                          value={`${formatVnd(settings.feePerSession)}/buổi`}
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
                          <p className="text-[11px] font-bold text-[#334155]">Ngày đi học:</p>
                          <div
                            className={`mt-1 flex max-h-[42px] flex-wrap overflow-hidden ${
                              compactChips ? "gap-1" : "gap-1.5"
                            }`}
                          >
                            {attendedDates.map((d) => (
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
                    {formatVnd(quote.total)}
                  </p>
                </div>
                <p className="mt-1 px-4 text-center text-[11px] font-semibold italic text-[#1E293B]">
                  (Bằng chữ: {vndToWords(quote.total)})
                </p>

                {/* 3. Khối mã QR thanh toán */}
                <div
                  className="mx-4 mt-2.5 rounded-2xl border-[1.5px] border-dashed bg-white p-3"
                  style={{ borderColor: theme.qrBorder }}
                >
                  {activeQrUrl ? (
                    <>
                      <div className="flex items-center gap-3">
                        <div
                          className="flex h-[224px] w-[224px] shrink-0 items-center justify-center rounded-xl border bg-white p-1"
                          style={{ borderColor: theme.qrBoxBorder }}
                        >
                          <img
                            src={activeQrUrl}
                            alt="Mã QR chuyển khoản"
                            className="h-full w-full object-contain"
                          />
                        </div>

                        <div className="min-w-0 flex-1 space-y-2 text-[11.5px]">
                          <p
                            className="text-[10.5px] font-extrabold tracking-wider uppercase"
                            style={{ color: theme.accentText }}
                          >
                            Mã thanh toán
                          </p>
                          {bankName ? (
                            <div>
                              <p className="text-[10px] font-semibold text-[#475569]">Ngân hàng</p>
                              <p className="truncate font-extrabold text-[#0F172A]">{bankName}</p>
                            </div>
                          ) : null}
                          {setup.bankAccount ? (
                            <div>
                              <p className="text-[10px] font-semibold text-[#475569]">Số tài khoản</p>
                              <p className="font-heading text-[13.5px] font-extrabold tracking-wide text-[#0F172A] tabular-nums">
                                {setup.bankAccount}
                              </p>
                            </div>
                          ) : null}
                          {accountHolder ? (
                            <div>
                              <p className="text-[10px] font-semibold text-[#475569]">Chủ tài khoản</p>
                              <p className="break-words text-[12px] font-extrabold leading-tight text-[#0F172A] uppercase">
                                {accountHolder}
                              </p>
                            </div>
                          ) : null}
                          <div>
                            <p className="text-[10px] font-semibold text-[#475569]">Nội dung CK</p>
                            <p className="break-words text-[12px] font-extrabold leading-tight" style={{ color: theme.accentText }}>
                              {note}
                            </p>
                          </div>
                        </div>
                      </div>

                      <p className="mt-2.5 border-t border-[#E2E8F0] pt-1.5 text-center text-[11px] font-semibold text-[#1E293B]">
                        Cảm ơn quý phụ huynh đã tin tưởng và đồng hành cùng lớp
                      </p>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={onOpenSettings}
                      className="w-full cursor-pointer rounded-xl border border-[#2563EB] py-3 text-center text-[12.5px] font-semibold text-[#2563EB] hover:bg-[#EFF6FF]"
                    >
                      Chưa có số tài khoản. Mở cài đặt học phí &amp; QR
                    </button>
                  )}
                </div>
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
                    <p className="text-[10.5px] font-semibold text-[#334155]">Vận hành bởi NextClass</p>
                  </div>
                </div>
                <div className="shrink-0 text-right leading-snug">
                  <p className="text-[10.5px] font-semibold text-[#334155]">Ngày lập phiếu</p>
                  <p className="text-[11px] font-bold text-[#0F172A] tabular-nums">{formatPaidAt(new Date().toISOString())}</p>
                </div>
              </footer>
            </div>
          </PortraitStage>
        </div>

        {/* Cột điều khiển bên phải */}
        <aside className="w-full shrink-0 border-t border-[#E2E8F0] bg-white p-4 md:h-full md:w-72 md:overflow-y-auto md:border-t-0 md:border-l">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-heading truncate text-base font-bold text-[#0F172A]">{student.name}</p>
              <p className="text-xs text-[#64748B]">
                {period} · {positionLabel}
              </p>
            </div>
            <button
              type="button"
              aria-label="Đóng"
              onClick={onClose}
              className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Điều hướng học sinh trước / tiếp theo */}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!onPrev}
              onClick={onPrev}
              className="inline-flex h-9 cursor-pointer items-center justify-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-2.5 text-xs font-semibold text-[#0F172A] transition hover:border-[#2563EB] hover:text-[#2563EB] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>HS trước</span>
            </button>
            <button
              type="button"
              disabled={!onNext}
              onClick={onNext}
              className="inline-flex h-9 cursor-pointer items-center justify-center gap-1 rounded-xl border border-[#2563EB] bg-[#EFF6FF] px-2.5 text-xs font-semibold text-[#1D4ED8] transition hover:bg-[#DBEAFE] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <span>HS tiếp theo</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Bảng màu tùy chọn phiếu */}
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
                    className={`grid h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 transition ${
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

          <label className="mt-4 block text-xs font-medium text-[#475569]">
            Điều chỉnh (+/- VNĐ)
            <input
              value={adjText}
              placeholder="0 (VD: -100.000)"
              onChange={(event) => {
                const raw = event.target.value;
                const trimmed = raw.trim();
                const sign = trimmed.startsWith("-") ? "-" : trimmed.startsWith("+") ? "+" : "";
                const digits = raw.replace(/\D/g, "");
                const formatted = digits
                  ? `${sign}${new Intl.NumberFormat("vi-VN").format(Number(digits))}`
                  : sign;
                setAdjText(formatted);
                onOverride({ adjustment: parseSignedVnd(formatted) });
              }}
              className="mt-1 h-10 w-full rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums"
            />
          </label>

          <label className="mt-3 block text-xs font-medium text-[#475569]">
            Lý do điều chỉnh
            <input
              value={override?.reason ?? ""}
              placeholder="Giảm 1 buổi anh em ruột"
              onChange={(event) => onOverride({ reason: event.target.value })}
              className="mt-1 h-10 w-full rounded-xl border border-[#E2E8F0] px-3 text-sm"
            />
          </label>

          {!isPackage ? (
            <label className="mt-3 flex cursor-pointer items-center justify-between rounded-xl border border-[#E2E8F0] px-3 py-2.5 text-xs font-semibold text-[#334155]">
              <span>Hiện danh sách ngày đi học</span>
              <input
                type="checkbox"
                checked={showDates}
                onChange={(event) => setShowDates(event.target.checked)}
                className="h-4 w-4 cursor-pointer accent-[#2563EB]"
              />
            </label>
          ) : null}

          <div className="mt-4 [&_button]:cursor-pointer">
            <CardExportActions cardRef={cardRef} fileName={`Phieu-hoc-phi-${fileSlug(student.name)}.png`} onCopied={onCopied} />
          </div>
        </aside>
      </div>
    </div>
  );
}

function SectionDivider({ title, theme }: { title: string; theme: SlipTheme }) {
  return (
    <div className="mx-4 mt-2 flex items-center justify-center gap-2">
      <span className="h-px w-6" style={{ backgroundColor: theme.dividerLine }} />
      <span className="text-[10.5px] font-extrabold tracking-[0.14em] uppercase" style={{ color: theme.accentText }}>
        {title}
      </span>
      <span className="h-px w-6" style={{ backgroundColor: theme.dividerLine }} />
    </div>
  );
}

function DotGrid({ className }: { className: string }) {
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute grid grid-cols-3 gap-[3px] opacity-35 ${className}`}>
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
      <dd className={`shrink-0 text-right font-heading font-extrabold tabular-nums ${valueTone}`}>{value}</dd>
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

  const prefix = `${classId}:${studentId}:`;
  const dates: string[] = [];
  for (const [key, status] of Object.entries(attendance)) {
    if (!key.startsWith(prefix)) continue;
    if (status !== "present") continue;
    const iso = key.slice(prefix.length);
    if (yearPrefix && !iso.startsWith(yearPrefix)) continue;
    const [, month, day] = iso.split("-");
    if (day && month) dates.push(`${day}/${month}`);
  }
  return dates.sort((a, b) => {
    const [d1, m1] = a.split("/").map(Number);
    const [d2, m2] = b.split("/").map(Number);
    return m1 !== m2 ? m1 - m2 : d1 - d2;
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
  return value ? new Intl.NumberFormat("vi-VN").format(value) : "";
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
  const negative = raw.trim().startsWith("-");
  const amount = Number(raw.replace(/\D/g, "")) || 0;
  return negative ? -amount : amount;
}

function formatPaidAt(iso: string) {
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

function downloadLedger(period: string, rows: { student: DemoStudent; quote: Quote; override?: StudentFeeOverride; paid: boolean; record?: PaymentRecord }[]) {
  const header = ["Họ tên", "SĐT", "Kỳ", "Tổng buổi", "Nghỉ", "Số buổi tính phí", "Điều chỉnh", "Số tiền", "Trạng thái", "Ngày thu"];
  const lines = rows.map((row) =>
    [row.student.name, row.student.phone, period, row.quote.periodCount, row.quote.absent, row.quote.billable, row.override?.adjustment ?? 0, row.quote.total, row.paid ? "Đã thu" : "Chưa thu", row.record?.paidAt ? formatPaidAt(row.record.paidAt) : ""]
      .map((cell) => `"${String(cell).replaceAll('"', '""')}"`)
      .join(","),
  );
  const blob = new Blob([`\uFEFF${header.join(",")}\n${lines.join("\n")}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `doi-soat-${period.replace(/\s+/g, "-")}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function normalizeQrFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const size = 400;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const context = canvas.getContext("2d");
      if (!context) {
        URL.revokeObjectURL(objectUrl);
        reject(new Error("Không tạo được ảnh QR"));
        return;
      }
      context.fillStyle = "#FFFFFF";
      context.fillRect(0, 0, size, size);
      const scale = Math.min(size / image.width, size / image.height);
      context.imageSmoothingEnabled = false;
      context.drawImage(image, (size - width(image, scale)) / 2, (size - height(image, scale)) / 2, width(image, scale), height(image, scale));
      URL.revokeObjectURL(objectUrl);
      resolve(canvas.toDataURL("image/png"));
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Không đọc được ảnh QR"));
    };
    image.src = objectUrl;
  });
}

function width(image: HTMLImageElement, scale: number) {
  return image.width * scale;
}
function height(image: HTMLImageElement, scale: number) {
  return image.height * scale;
}