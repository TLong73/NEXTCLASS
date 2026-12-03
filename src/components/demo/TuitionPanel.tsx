"use client";

import { useRef, useState } from "react";
import { CardWatermark } from "@/components/CardWatermark";
import { CardExportActions } from "@/components/demo/CardExportActions";
import { PortraitStage, usePreviewScale } from "@/components/demo/PortraitCard";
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
import type { TodayStatus } from "@/lib/billing";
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

type Quote = {
  periodCount: number;
  excused: number;
  unexcused: number;
  billable: number;
  computedBillable: number;
  total: number;
};

export function TuitionPanel({
  classId,
  classes,
  onClassId,
  onSaveClass,
  teacher,
  attendance,
  students,
  payments,
  paymentSetup,
  onPaymentSetup,
  onTogglePaid,
}: {
  classId: string;
  classes: ClassRoom[];
  onClassId: (classId: string) => void;
  onSaveClass: (room: ClassRoom) => void;
  teacher: string;
  attendance: Record<string, TodayStatus>;
  students: DemoStudent[];
  payments: PaymentRecord[];
  paymentSetup: PaymentSetup;
  onPaymentSetup: (patch: Partial<PaymentSetup>) => void;
  onTogglePaid: (input: { studentId: string; billingPeriod: string; sessionsCount: number; amount: number; paid: boolean }) => void;
}) {
  const room = classes.find((item) => item.id === classId) ?? classes[0];
  const [period, setPeriod] = useState(() => monthOptions()[0]);
  const [filter, setFilter] = useState<"all" | "open" | "paid">("all");
  const [query, setQuery] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [slipId, setSlipId] = useState<string | null>(null);
  if (!room) return null;

  const settings = classSlipSettings(paymentSetup, room.id, room.fee);
  const rows = students.map((student) => {
    const override = paymentSetup.overrides[`${room.id}:${student.id}`];
    const quote = quoteStudent(attendance, room.id, student.id, period, settings.feePerSession, override);
    const record = payments.find((item) => item.id === paymentId(room.id, student.id, period));
    const paid = record?.status === "paid";
    return { student, override, quote, record, paid };
  });
  const expected = rows.reduce((sum, row) => sum + row.quote.total, 0);
  const collected = rows.filter((row) => row.paid).reduce((sum, row) => sum + row.quote.total, 0);
  const needle = query.trim().toLowerCase();
  const listed = rows.filter((row) => {
    if (filter === "paid" && !row.paid) return false;
    if (filter === "open" && row.paid) return false;
    return `${row.student.name} ${row.student.phone}`.toLowerCase().includes(needle);
  });
  const openSlip = rows.find((row) => row.student.id === slipId) ?? null;
  const classCode = stripVietnamese(room.name).replace(/[^A-Za-z0-9]/g, "").slice(0, 12).toUpperCase() || room.id.toUpperCase();
  const heading = teacher.startsWith("Lớp") ? teacher : room.name;

  function saveOverride(studentId: string, patch: Partial<StudentFeeOverride>) {
    const key = `${room.id}:${studentId}`;
    const current = paymentSetup.overrides[key] ?? { billableSessions: null, adjustment: 0, reason: "" };
    onPaymentSetup({ overrides: { ...paymentSetup.overrides, [key]: { ...current, ...patch } } });
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="font-heading text-lg font-bold">Học phí</h2>
        <p className="mt-1 text-sm text-[#64748B]">Tính theo buổi đã điểm danh trong tháng. Bấm một lần để đánh dấu đã thu.</p>
      </div>

      <div className="flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-end">
        <label className="text-xs font-medium text-[#475569]">
          Lớp
          <select value={room.id} onChange={(event) => onClassId(event.target.value)} className="mt-1 block h-10 rounded-lg border border-[#E2E8F0] bg-white px-2 text-sm">
            {classes.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-[#475569]">
          Tháng
          <select value={period} onChange={(event) => setPeriod(event.target.value)} className="mt-1 block h-10 rounded-lg border border-[#E2E8F0] bg-white px-2 text-sm">
            {monthOptions().map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        <button type="button" onClick={() => setSettingsOpen(true)} className="h-10 rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm font-semibold">
          Cài đặt học phí & QR
        </button>
        <button
          type="button"
          onClick={() => downloadLedger(period, rows)}
          className="h-10 rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm font-semibold"
        >
          Xuất CSV đối soát
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Stat label="Tổng dự kiến kỳ này" value={formatVnd(expected)} tone="#0F172A" />
        <Stat label="Đã thu" value={formatVnd(collected)} tone="#15803D" />
        <Stat label="Chưa thu" value={formatVnd(Math.max(0, expected - collected))} tone="#C2410C" />
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="flex rounded-lg border border-[#E2E8F0] bg-white p-1">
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
              className="h-8 rounded-md px-3 text-xs font-semibold"
              style={filter === id ? { backgroundColor: "#0F172A", color: "#FFFFFF" } : { color: "#475569" }}
            >
              {label}
            </button>
          ))}
        </div>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Tên hoặc SĐT"
          className="h-10 min-w-0 flex-1 rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm"
        />
      </div>

      <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white">
        <table className="w-full min-w-[860px] border-collapse text-left text-sm">
          <thead className="border-b border-[#E2E8F0] text-xs text-[#64748B]">
            <tr className="h-11">
              <th className="px-3 font-medium">STT</th>
              <th className="px-3 font-medium">Học sinh & SĐT phụ huynh</th>
              <th className="px-3 font-medium">Chuyên cần kỳ này</th>
              <th className="px-3 font-medium">Điều chỉnh</th>
              <th className="px-3 font-medium">Tổng tiền</th>
              <th className="px-3 font-medium">Trạng thái</th>
              <th className="px-3 font-medium">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {listed.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-3 py-6 text-[#64748B]">
                  Không có học sinh khớp.
                </td>
              </tr>
            ) : (
              listed.map((row, index) => (
                <tr key={row.student.id} className="border-b border-[#E2E8F0] last:border-0">
                  <td className="px-3 py-3 text-[#64748B]">{index + 1}</td>
                  <td className="px-3 py-3">
                    <p className="font-medium">{row.student.name}</p>
                    <p className="text-xs text-[#64748B]">{row.student.phone || "Chưa có SĐT"}</p>
                  </td>
                  <td className="px-3 py-3 text-xs leading-5 text-[#334155]">
                    Tổng {row.quote.periodCount} buổi
                    <br />
                    Nghỉ phép {row.quote.excused}
                    <br />
                    Tính phí {row.quote.billable}
                  </td>
                  <td className="px-3 py-3">{row.override?.adjustment ? formatSignedVnd(row.override.adjustment) : "—"}</td>
                  <td className="px-3 py-3 font-heading font-bold">{formatVnd(row.quote.total)}</td>
                  <td className="px-3 py-3">
                    <button
                      type="button"
                      onClick={() =>
                        onTogglePaid({
                          studentId: row.student.id,
                          billingPeriod: period,
                          sessionsCount: row.quote.billable,
                          amount: row.quote.total,
                          paid: !row.paid,
                        })
                      }
                      className="rounded-full px-2.5 py-1 text-xs font-semibold"
                      style={row.paid ? { backgroundColor: "#DCFCE7", color: "#15803D" } : { backgroundColor: "#FFEDD5", color: "#C2410C" }}
                    >
                      {row.paid ? "Đã thu" : "Chưa thu"}
                    </button>
                    {row.paid && row.record?.paidAt ? <p className="mt-1 text-[11px] text-[#64748B]">{formatPaidAt(row.record.paidAt)}</p> : null}
                  </td>
                  <td className="px-3 py-3">
                    <button type="button" onClick={() => setSlipId(row.student.id)} className="h-9 whitespace-nowrap rounded-lg bg-[#2563EB] px-3 text-xs font-semibold text-white hover:bg-[#1D4ED8]">
                      Xem & Gửi phiếu VietQR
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
          setup={paymentSetup}
          onClose={() => setSettingsOpen(false)}
          onSave={(next) => {
            onSaveClass({ ...room, fee: next.feePerSession });
            onPaymentSetup({
              bankBin: next.bankBin,
              bankAccount: next.bankAccount,
              customQrUrl: next.customQrUrl,
              qrMode: next.customQrUrl ? "upload" : "auto",
              classes: {
                ...paymentSetup.classes,
                [room.id]: { ...settings, feePerSession: next.feePerSession, cardTitle: next.cardTitle, noteTemplate: next.noteTemplate },
              },
            });
            setSettingsOpen(false);
          }}
        />
      ) : null}

      {openSlip ? (
        <SlipDrawer
          heading={heading}
          period={period}
          classCode={classCode}
          settings={settings}
          setup={paymentSetup}
          student={openSlip.student}
          quote={openSlip.quote}
          override={openSlip.override}
          paid={openSlip.paid}
          onClose={() => setSlipId(null)}
          onOverride={(patch) => saveOverride(openSlip.student.id, patch)}
          onMarkPaid={() =>
            onTogglePaid({
              studentId: openSlip.student.id,
              billingPeriod: period,
              sessionsCount: openSlip.quote.billable,
              amount: openSlip.quote.total,
              paid: true,
            })
          }
        />
      ) : null}
    </section>
  );
}

function quoteStudent(
  attendance: Record<string, TodayStatus>,
  classId: string,
  studentId: string,
  period: string,
  fee: number,
  override?: StudentFeeOverride,
): Quote {
  const month = period.match(/(\d{1,2})\/(\d{4})/);
  const marks = sessionMarks(attendance, classId, studentId).filter((mark) => {
    if (!month) return true;
    const [year, mon] = mark.date.split("-");
    return Number(mon) === Number(month[1]) && Number(year) === Number(month[2]);
  });
  let present = 0;
  let excused = 0;
  let unexcused = 0;
  for (const mark of marks) {
    if (mark.status === "present") present += 1;
    else if (mark.status === "excused") excused += 1;
    else if (mark.status === "unexcused") unexcused += 1;
  }
  const computedBillable = present + unexcused;
  const billable = override?.billableSessions ?? computedBillable;
  const adjustment = override?.adjustment ?? 0;
  return {
    periodCount: marks.length,
    excused,
    unexcused,
    billable,
    computedBillable,
    total: Math.max(0, billable * fee + adjustment),
  };
}

function monthOptions() {
  const cursor = new Date();
  cursor.setDate(1);
  return Array.from({ length: 8 }, () => {
    const label = `Tháng ${cursor.getMonth() + 1}/${cursor.getFullYear()}`;
    cursor.setMonth(cursor.getMonth() - 1);
    return label;
  });
}

function Stat({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-3">
      <p className="text-[11px] text-[#64748B]">{label}</p>
      <p className="font-heading text-base font-bold sm:text-lg" style={{ color: tone }}>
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
  setup: PaymentSetup;
  onClose: () => void;
  onSave: (next: { feePerSession: number; cardTitle: string; noteTemplate: string; bankBin: string; bankAccount: string; customQrUrl: string | null }) => void;
}) {
  const uploadRef = useRef<HTMLInputElement>(null);
  const [fee, setFee] = useState(settings.feePerSession || room.fee || 150000);
  const [title, setTitle] = useState(settings.cardTitle);
  const [note, setNote] = useState(settings.noteTemplate);
  const [bankBin, setBankBin] = useState(setup.bankBin || "970422");
  const [account, setAccount] = useState(setup.bankAccount);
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
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-[#0F172A]/40 p-3 sm:items-center">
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
            customQrUrl: qr,
          });
        }}
      >
        <div className="flex items-center justify-between">
          <p className="font-heading text-lg font-bold">Cài đặt học phí & QR</p>
          <button type="button" onClick={onClose} className="text-sm text-[#64748B]">
            Đóng
          </button>
        </div>
        <p className="mt-1 text-sm text-[#64748B]">Lưu một lần. Các tháng sau dùng lại.</p>
        <label className="mt-3 block text-xs font-medium text-[#475569]">
          Đơn giá mỗi buổi (VNĐ)
          <input value={formatFeeInput(fee)} onChange={(event) => setFee(Number(event.target.value.replace(/\D/g, "")) || 0)} inputMode="numeric" className="mt-1 h-10 w-full rounded-lg border border-[#E2E8F0] px-3 text-sm" />
        </label>
        <label className="mt-3 block text-xs font-medium text-[#475569]">
          Tiêu đề phiếu
          <input value={title} onChange={(event) => setTitle(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[#E2E8F0] px-3 text-sm" />
        </label>
        <label className="mt-3 block text-xs font-medium text-[#475569]">
          Mẫu nội dung chuyển khoản
          <input value={note} onChange={(event) => setNote(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[#E2E8F0] px-3 text-sm" />
        </label>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <label className="text-xs font-medium text-[#475569]">
            Ngân hàng
            <select value={bankBin} onChange={(event) => setBankBin(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-2 text-sm">
              {BANKS.map((bank) => (
                <option key={bank.bin} value={bank.bin}>
                  {bank.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-[#475569]">
            Số tài khoản
            <input value={account} onChange={(event) => setAccount(event.target.value.replace(/\D/g, "").slice(0, 19))} inputMode="numeric" className="mt-1 h-10 w-full rounded-lg border border-[#E2E8F0] px-3 text-sm" />
          </label>
        </div>
        <div className="mt-3 rounded-xl border border-[#E2E8F0] p-3">
          <p className="text-sm font-semibold">Hoặc tải ảnh mã QR cá nhân lên</p>
          <p className="mt-1 text-xs text-[#64748B]">Tải 1 lần, áp dụng mãi cho cả lớp.</p>
          <input ref={uploadRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(event) => void onFile(event.target.files?.[0])} />
          <button type="button" onClick={() => uploadRef.current?.click()} className="mt-2 h-9 rounded-lg border border-[#E2E8F0] px-3 text-xs font-semibold">
            Tải ảnh QR
          </button>
          {qr ? (
            <div className="mt-2 flex items-center gap-3">
              <img src={qr} alt="QR cá nhân" className="h-16 w-16 rounded-md border border-[#E2E8F0] object-contain" />
              <button type="button" onClick={() => setQr(null)} className="text-xs font-semibold text-[#B91C1C]">
                Gỡ ảnh QR cá nhân
              </button>
            </div>
          ) : (
            <p className="mt-2 text-xs text-[#15803D]">Đang dùng VietQR tự động.</p>
          )}
        </div>
        {error ? <p className="mt-2 text-sm text-[#B91C1C]">{error}</p> : null}
        <button type="submit" className="mt-4 h-10 w-full rounded-lg bg-[#2563EB] text-sm font-semibold text-white">
          Lưu cài đặt
        </button>
      </form>
    </div>
  );
}

function SlipDrawer({
  heading,
  period,
  classCode,
  settings,
  setup,
  student,
  quote,
  override,
  paid,
  onClose,
  onOverride,
  onMarkPaid,
}: {
  heading: string;
  period: string;
  classCode: string;
  settings: ClassSlipSettings;
  setup: PaymentSetup;
  student: DemoStudent;
  quote: Quote;
  override?: StudentFeeOverride;
  paid: boolean;
  onClose: () => void;
  onOverride: (patch: Partial<StudentFeeOverride>) => void;
  onMarkPaid: () => void;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const { frameRef, scale } = usePreviewScale(400);
  const reason = override?.reason?.trim() ?? "";
  const adjustment = override?.adjustment ?? 0;
  const note = settings.noteTemplate
    .replaceAll("[Ten Hoc Sinh]", stripVietnamese(student.name))
    .replaceAll("[Ma Lop]", classCode)
    .replace(/\s+/g, " ")
    .trim();
  const accountReady = /^\d{6,19}$/.test(setup.bankAccount) && /^\d{6}$/.test(setup.bankBin);
  const qrUrl = !setup.customQrUrl && accountReady ? vietQrUrl(quote.total, note, setup.bankBin, setup.bankAccount) : "";
  const amountLabel = `${new Intl.NumberFormat("vi-VN").format(quote.total)} VND`;

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-[#0F172A]/40">
      <div className="flex h-full w-full max-w-3xl flex-col overflow-y-auto bg-[#F8FAFC] md:flex-row">
        <aside className="w-full border-b border-[#E2E8F0] bg-white p-4 md:w-72 md:border-r md:border-b-0">
          <button type="button" onClick={onClose} className="text-sm font-semibold text-[#2563EB]">
            Đóng
          </button>
          <p className="mt-3 font-heading text-base font-bold">{student.name}</p>
          <p className="text-xs text-[#64748B]">{period}</p>
          <label className="mt-3 block text-xs font-medium text-[#475569]">
            Số buổi tính phí
            <input
              value={override?.billableSessions ?? ""}
              placeholder={String(quote.computedBillable)}
              inputMode="numeric"
              onChange={(event) => {
                const raw = event.target.value.replace(/\D/g, "");
                onOverride({ billableSessions: raw === "" ? null : Number(raw) });
              }}
              className="mt-1 h-10 w-full rounded-lg border border-[#E2E8F0] px-3 text-sm"
            />
          </label>
          <label className="mt-3 block text-xs font-medium text-[#475569]">
            Điều chỉnh (+/- VNĐ)
            <input
              value={adjustment ? formatSignedInput(adjustment) : ""}
              placeholder="0"
              onChange={(event) => onOverride({ adjustment: parseSignedVnd(event.target.value) })}
              className="mt-1 h-10 w-full rounded-lg border border-[#E2E8F0] px-3 text-sm"
            />
          </label>
          <label className="mt-3 block text-xs font-medium text-[#475569]">
            Lý do điều chỉnh
            <input
              value={override?.reason ?? ""}
              placeholder="Giảm 1 buổi anh em ruột"
              onChange={(event) => onOverride({ reason: event.target.value })}
              className="mt-1 h-10 w-full rounded-lg border border-[#E2E8F0] px-3 text-sm"
            />
          </label>
          <div className="mt-4">
            <CardExportActions cardRef={cardRef} fileName={`Phieu-chi-phi-${fileSlug(student.name)}.png`} />
          </div>
          <button type="button" onClick={onMarkPaid} disabled={paid} className="mt-2 h-11 w-full rounded-lg bg-[#15803D] text-sm font-semibold text-white disabled:opacity-60">
            {paid ? "Đã thu tiền" : "Đánh dấu Đã thu tiền"}
          </button>
        </aside>
        <div className="min-w-0 flex-1 p-4">
          <PortraitStage cardRef={cardRef} frameRef={frameRef} scale={scale}>
            <div className="h-1.5 w-full shrink-0 bg-[#2563EB]" />
            <div className="px-5 pt-3 text-center">
              <h3 className="font-heading text-[15px] font-extrabold leading-5">{settings.cardTitle}</h3>
              <p className="text-[12px] text-[#64748B]">{heading}</p>
              <p className="mt-1 text-sm font-semibold">{student.name}</p>
              <p className="text-[11px] text-[#64748B]">{period}</p>
            </div>
            <dl className="mx-5 mt-2 space-y-1 text-[12px]">
              <Line label="Tổng số buổi kỳ này" value={`${quote.periodCount} buổi`} />
              {quote.excused > 0 ? <Line label="Nghỉ có phép" value={`${quote.excused} buổi`} /> : null}
              {quote.unexcused > 0 ? <Line label="Nghỉ không phép" value={`${quote.unexcused} buổi`} /> : null}
              <Line label="Số buổi tính phí" value={`${quote.billable} buổi`} />
              <Line label="Đơn giá mỗi buổi" value={formatVnd(settings.feePerSession)} />
              {adjustment !== 0 ? <Line label={reason || "Điều chỉnh"} value={formatSignedVnd(adjustment)} /> : null}
            </dl>
            <div className="mx-5 mt-2 border-t border-[#E2E8F0] pt-2 text-center">
              <p className="text-[10px] font-semibold tracking-wide text-[#64748B]">TỔNG SỐ TIỀN</p>
              <p className="font-heading text-2xl font-extrabold">{formatVnd(quote.total)}</p>
            </div>
            <div className="mt-2 flex flex-1 flex-col items-center px-5">
              {setup.customQrUrl ? (
                <img src={setup.customQrUrl} alt="QR cá nhân" className="h-[112px] w-[112px] object-contain" />
              ) : qrUrl ? (
                <img src={qrUrl} alt="VietQR" className="h-[112px] w-[140px] object-contain" />
              ) : (
                <p className="py-6 text-center text-[11px] text-[#64748B]">Chưa có số tài khoản. Vào Cài đặt học phí & QR.</p>
              )}
              <p className="mt-1 text-[11px] font-semibold">Số tiền: {amountLabel}</p>
              <p className="text-[11px] text-[#334155]">{note}</p>
            </div>
            <CardWatermark className={heading} />
          </PortraitStage>
        </div>
      </div>
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="text-[#64748B]">{label}</dt>
      <dd className="text-right font-semibold">{value}</dd>
    </div>
  );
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
  const header = ["Họ tên", "SĐT", "Kỳ", "Tổng buổi", "Nghỉ phép", "Số buổi tính phí", "Điều chỉnh", "Số tiền", "Trạng thái", "Ngày thu"];
  const lines = rows.map((row) =>
    [row.student.name, row.student.phone, period, row.quote.periodCount, row.quote.excused, row.quote.billable, row.override?.adjustment ?? 0, row.quote.total, row.paid ? "Đã thu" : "Chưa thu", row.record?.paidAt ? formatPaidAt(row.record.paidAt) : ""]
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
