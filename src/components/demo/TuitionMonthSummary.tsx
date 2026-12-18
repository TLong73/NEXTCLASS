"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Calendar, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Clock, Download, Wallet } from "lucide-react";
import { currentTuitionMonth, quoteClassPeriod, type TodayStatus } from "@/lib/billing";
import { classSlipSettings, paymentId, sessionMarks, type ClassRoom, type PaymentRecord, type PaymentSetup, type StoredStudent } from "@/lib/classStore";
import { formatVnd } from "@/lib/format";

const CLASS_ACCENTS = ["#2563EB", "#0891B2", "#4F46E5", "#059669", "#7C3AED", "#EA580C"] as const;

function parsePeriod(period: string): { month: number; year: number } {
  const matched = period.match(/(\d{1,2})\s*\/\s*(\d{4})/);
  if (matched) {
    return {
      month: Math.min(12, Math.max(1, Number(matched[1]))),
      year: Number(matched[2]),
    };
  }
  const now = new Date();
  return { month: now.getMonth() + 1, year: now.getFullYear() };
}

function formatPeriod(month: number, year: number): string {
  return `Tháng ${String(month).padStart(2, "0")}/${year}`;
}

export function TuitionMonthSummary({
  classes,
  students,
  attendance,
  payments,
  paymentSetup,
  onOpenClass,
}: {
  classes: ClassRoom[];
  students: StoredStudent[];
  attendance: Record<string, TodayStatus>;
  payments: PaymentRecord[];
  paymentSetup: PaymentSetup;
  onOpenClass: (classId: string, initialFilter?: "all" | "open" | "paid") => void;
}) {
  const [period, setPeriod] = useState(currentTuitionMonth);
  const [open, setOpen] = useState(classes.length >= 2);

  const rows = useMemo(
    () =>
      classes.map((room, index) => {
        const roster = students.filter((student) => student.classId === room.id);
        const settings = classSlipSettings(paymentSetup, room.id, room.fee);
        const quote = quoteClassPeriod({
          mode: room.billingMode || "postpaid",
          fee: settings.feePerSession,
          plannedSessions: room.plannedSessions || 8,
          packageSize: room.packageSize || 8,
          period,
          students: roster.map((student) => {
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

        const activeLines = quote.rows.filter((line) => line.quote.total > 0);
        const paidCount = activeLines.filter((line) => line.paid).length;
        const unpaidCount = activeLines.filter((line) => !line.paid).length;

        return {
          room,
          accent: CLASS_ACCENTS[index % CLASS_ACCENTS.length],
          feePerSession: settings.feePerSession,
          count: roster.length,
          activeCount: activeLines.length,
          paidCount,
          unpaidCount,
          quote,
        };
      }),
    [attendance, classes, paymentSetup, payments, period, students],
  );

  const expected = rows.reduce((sum, row) => sum + row.quote.expected, 0);
  const collected = rows.reduce((sum, row) => sum + row.quote.collected, 0);
  const unpaid = rows.reduce((sum, row) => sum + row.quote.unpaid, 0);

  return (
    <section className="rounded-2xl border border-[#CBD5E1] bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] px-4 py-4 sm:px-5">
        <h2 className="font-heading text-lg font-extrabold tracking-tight text-[#0F172A]">
          Tổng hợp học phí
        </h2>

        <div className="flex flex-wrap items-center gap-2">
          <MonthYearPicker value={period} onChange={setPeriod} />
          <button
            type="button"
            onClick={() => downloadMonthCsv(period, rows)}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-xs font-semibold text-[#334155] hover:border-[#2563EB] hover:text-[#2563EB]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Xuất Excel</span>
          </button>
        </div>
      </div>

      <div className="space-y-4 p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatCard
            icon={Wallet}
            iconBg="#EFF6FF"
            iconColor="#2563EB"
            label="Doanh thu"
            value={formatVnd(expected)}
            tone="#0F172A"
          />
          <StatCard
            icon={CheckCircle2}
            iconBg="#DCFCE7"
            iconColor="#15803D"
            label="Đã thu"
            value={formatVnd(collected)}
            tone="#15803D"
          />
          <StatCard
            icon={Clock}
            iconBg="#FFEDD5"
            iconColor="#C2410C"
            label="Chưa thu"
            value={formatVnd(unpaid)}
            tone="#C2410C"
          />
        </div>

        <div className="border-t border-[#E2E8F0] pt-3">
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
            className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-[#2563EB] hover:text-[#1D4ED8]"
          >
            {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            <span>{open ? "Thu gọn" : `Chi tiết từng lớp (${classes.length})`}</span>
          </button>
        </div>

        {open ? (
          <div className="overflow-x-auto rounded-xl border border-[#CBD5E1] bg-white">
            <table className="w-full min-w-[700px] table-fixed border-collapse text-left text-sm">
              <colgroup>
                <col className="w-[22%]" />
                <col className="w-[17%]" />
                <col className="w-[14%]" />
                <col className="w-[15%]" />
                <col className="w-[15%]" />
                <col className="w-[13%]" />
                <col className="w-[4%]" />
              </colgroup>
              <thead className="border-b border-[#CBD5E1] bg-[#F1F5F9] text-[11px] font-bold tracking-wider text-[#64748B] uppercase">
                <tr className="h-10">
                  <th className="py-2.5 pr-3 pl-4">Lớp học</th>
                  <th className="px-3 py-2.5 text-right">Đơn giá</th>
                  <th className="px-3 py-2.5 text-center">Đã đóng</th>
                  <th className="px-3 py-2.5 text-right">Doanh thu</th>
                  <th className="px-3 py-2.5 text-right">Đã thu</th>
                  <th className="py-2.5 pr-1 pl-3 text-right">Chưa thu</th>
                  <th className="py-2.5 pr-3 pl-1" aria-label="Chi tiết" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {rows.map((row) => {
                  const openRow = () => onOpenClass(row.room.id, row.unpaidCount > 0 ? "open" : "all");
                  return (
                    <tr
                      key={row.room.id}
                      role="button"
                      tabIndex={0}
                      onClick={openRow}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          openRow();
                        }
                      }}
                      className="group cursor-pointer transition hover:bg-[#EFF6FF]/60 focus-visible:bg-[#EFF6FF]/60 focus-visible:outline-none"
                    >
                      <td className="py-3.5 pr-3 pl-4">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className="h-4 w-1 shrink-0 rounded-full"
                            style={{ backgroundColor: row.accent }}
                          />
                          <span className="truncate font-semibold text-[#0F172A] transition-colors group-hover:text-[#2563EB]">
                            {row.room.name}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-3.5 text-right text-xs font-medium text-[#475569] tabular-nums">
                        {row.feePerSession > 0 ? `${formatVnd(row.feePerSession)}/buổi` : "—"}
                      </td>
                      <td className="px-3 py-3.5 text-center text-xs font-semibold text-[#475569] tabular-nums">
                        {row.paidCount}/{row.activeCount} em
                      </td>
                      <td className="px-3 py-3.5 text-right font-heading font-bold tabular-nums text-[#0F172A]">
                        {formatVnd(row.quote.expected)}
                      </td>
                      <td className="px-3 py-3.5 text-right font-heading font-bold tabular-nums text-[#15803D]">
                        {formatVnd(row.quote.collected)}
                      </td>
                      <td className="py-3.5 pr-1 pl-3 text-right font-heading font-bold tabular-nums">
                        {row.quote.unpaid > 0 ? (
                          <span className="text-[#C2410C]">{formatVnd(row.quote.unpaid)}</span>
                        ) : (
                          <span className="inline-block rounded-full bg-[#DCFCE7] px-2.5 py-0.5 font-sans text-[11px] font-semibold text-[#15803D]">
                            Đã thu đủ
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 pr-3 pl-1 text-right">
                        <ChevronRight className="ml-auto h-4 w-4 text-[#94A3B8] transition-transform group-hover:translate-x-0.5 group-hover:text-[#2563EB]" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>
    </section>
  );
}

export function MonthYearPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string) => void;
}) {
  const { month, year } = parsePeriod(value);
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(year);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setViewYear(year);
  }, [year]);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: MouseEvent) {
      if (!boxRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("mousedown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function stepMonth(delta: number) {
    const total = year * 12 + (month - 1) + delta;
    const nextYear = Math.floor(total / 12);
    const nextMonth = (total % 12) + 1;
    onChange(formatPeriod(nextMonth, nextYear));
  }

  return (
    <div className="relative" ref={boxRef}>
      <div className="inline-flex h-10 items-center rounded-xl border border-[#E2E8F0] bg-white p-0.5">
        <button
          type="button"
          aria-label="Tháng trước"
          onClick={() => stepMonth(-1)}
          className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((current) => !current)}
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
        >
          <Calendar className="h-3.5 w-3.5 text-[#2563EB]" />
          <span className="tabular-nums">{formatPeriod(month, year)}</span>
        </button>

        <button
          type="button"
          aria-label="Tháng sau"
          onClick={() => stepMonth(1)}
          className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {open ? (
        <div className="absolute right-0 z-50 mt-1.5 w-64 rounded-2xl border border-[#E2E8F0] bg-white p-3 shadow-lg">
          <div className="flex items-center justify-between pb-2">
            <button
              type="button"
              aria-label="Năm trước"
              onClick={() => setViewYear((y) => y - 1)}
              className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border border-[#E2E8F0] text-[#475569] hover:bg-[#F8FAFC]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="font-heading text-sm font-extrabold text-[#0F172A] tabular-nums">Năm {viewYear}</span>
            <button
              type="button"
              aria-label="Năm sau"
              onClick={() => setViewYear((y) => y + 1)}
              className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border border-[#E2E8F0] text-[#475569] hover:bg-[#F8FAFC]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {Array.from({ length: 12 }, (_, index) => {
              const m = index + 1;
              const active = m === month && viewYear === year;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    onChange(formatPeriod(m, viewYear));
                    setOpen(false);
                  }}
                  className={`h-9 cursor-pointer rounded-lg text-xs font-semibold tabular-nums transition ${
                    active
                      ? "border border-[#BFDBFE] bg-[#EFF6FF] text-[#2563EB]"
                      : "border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]"
                  }`}
                >
                  T{m}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              onChange(currentTuitionMonth());
              setOpen(false);
            }}
            className="mt-2.5 h-8 w-full cursor-pointer rounded-lg border border-[#E2E8F0] text-xs font-semibold text-[#2563EB] hover:bg-[#EFF6FF]"
          >
            Về tháng hiện tại
          </button>
        </div>
      ) : null}
    </div>
  );
}

function StatCard({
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
    <div className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3.5">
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

function downloadMonthCsv(
  period: string,
  rows: {
    room: ClassRoom;
    feePerSession: number;
    count: number;
    paidCount: number;
    unpaidCount: number;
    quote: { expected: number; collected: number; unpaid: number };
  }[],
) {
  const header = ["Tên lớp", "Đơn giá/buổi", "Sĩ số", "Đã đóng", "Chưa đóng", "Doanh thu", "Đã thu", "Chưa thu"];
  const lines = rows.map((row) =>
    [
      row.room.name,
      row.feePerSession,
      row.count,
      row.paidCount,
      row.unpaidCount,
      row.quote.expected,
      row.quote.collected,
      row.quote.unpaid,
    ]
      .map(csvCell)
      .join(","),
  );
  const expected = rows.reduce((sum, row) => sum + row.quote.expected, 0);
  const collected = rows.reduce((sum, row) => sum + row.quote.collected, 0);
  const unpaid = rows.reduce((sum, row) => sum + row.quote.unpaid, 0);
  lines.push(
    [
      "Tổng cộng",
      "",
      rows.reduce((sum, row) => sum + row.count, 0),
      rows.reduce((sum, row) => sum + row.paidCount, 0),
      rows.reduce((sum, row) => sum + row.unpaidCount, 0),
      expected,
      collected,
      unpaid,
    ]
      .map(csvCell)
      .join(","),
  );
  const blob = new Blob([`\uFEFF${header.join(",")}\n${lines.join("\n")}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `tong-hop-hoc-phi-${period.replace(/\s+/g, "-")}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function csvCell(value: string | number) {
  return `"${String(value).replaceAll('"', '""')}"`;
}