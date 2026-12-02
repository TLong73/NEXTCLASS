"use client";

import { useRef, useState } from "react";
import { NextClassLogo } from "@/components/NextClassLogo";
import {
  packageBalance,
  quotePrepaid,
  summarizeAttendance,
  type BillingMode,
  type TodayStatus,
} from "@/lib/billing";
import { findClass, studentsIn } from "@/data/mockDemoData";
import { brandFooter, classTitle, fileSlug, formatVnd, stripVietnamese, vietQrUrl } from "@/lib/format";
import { CardExportActions } from "@/components/demo/CardExportActions";
import { PortraitStage, usePreviewScale } from "@/components/demo/PortraitCard";

const modes: { id: BillingMode; label: string }[] = [
  { id: "postpaid", label: "Thu cuối tháng" },
  { id: "prepaid_monthly", label: "Thu đầu tháng" },
  { id: "session_package", label: "Ví gói buổi" },
];

export function TuitionPanel({
  classId,
  teacher,
  subject,
  accent,
  today,
}: {
  classId: string;
  teacher: string;
  subject: string;
  accent: string;
  today: Record<string, TodayStatus>;
}) {
  const selectedClass = findClass(classId);
  const students = studentsIn(classId);
  const [studentId, setStudentId] = useState(students[0]?.id ?? "");
  const [billingMode, setBillingMode] = useState<BillingMode>("postpaid");
  const [packageCard, setPackageCard] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const { frameRef, scale } = usePreviewScale(400);
  const student = students.find((item) => item.id === studentId) ?? students[0];
  if (!student) return null;

  const todayStatus = today[`${classId}:${student.id}`] ?? "present";
  const summary = summarizeAttendance(student, selectedClass.fee, todayStatus);
  const prepaid = quotePrepaid(student, selectedClass.fee, todayStatus, selectedClass.plannedSessions);
  const wallet = packageBalance(student.remainingSessions, todayStatus, selectedClass.packageSize);
  const packageAmount = selectedClass.packageSize * selectedClass.fee;
  const amount =
    billingMode === "prepaid_monthly" ? prepaid.tuition : billingMode === "session_package" ? packageAmount : summary.tuition;
  const monthLabel = billingMode === "prepaid_monthly" ? "Tháng 12/2026" : "Tháng 11/2026";
  const note =
    billingMode === "prepaid_monthly"
      ? `HP T12 ${stripVietnamese(student.name)}`
      : billingMode === "session_package"
        ? `NAP GOI ${selectedClass.packageSize} ${stripVietnamese(student.name)}`
        : `HP T11 ${stripVietnamese(student.name)}`;
  const qr = vietQrUrl(amount, note);
  const showCard = billingMode !== "session_package" || packageCard;

  return (
    <section className="space-y-4">
      <div>
        <h2 className="font-heading text-lg font-bold">Thiệp học phí</h2>
        <p className="mt-1 text-sm text-[#64748B]">
          {selectedClass.name} · {billingMode === "session_package" ? `Gói ${selectedClass.packageSize} buổi` : monthLabel}
        </p>
      </div>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Hình thức thu học phí">
        {modes.map((mode) => (
          <ModeButton
            key={mode.id}
            active={billingMode === mode.id}
            onClick={() => {
              setBillingMode(mode.id);
              if (mode.id !== "session_package") setPackageCard(false);
            }}
          >
            {mode.label}
          </ModeButton>
        ))}
      </div>

      {billingMode === "session_package" ? (
        <ul className="space-y-2">
          {students.map((item) => {
            const status = today[`${classId}:${item.id}`] ?? "present";
            const balance = packageBalance(item.remainingSessions, status, selectedClass.packageSize);
            const selected = item.id === student.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    setStudentId(item.id);
                    setPackageCard(false);
                  }}
                  className="w-full rounded-xl border bg-white px-3 py-3 text-left"
                  style={{ borderColor: selected ? "#2563EB" : "#E2E8F0" }}
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold">{item.name}</p>
                    <WalletBadge remaining={balance.remaining} packageSize={balance.packageSize} />
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#E2E8F0]">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, balance.ratio * 100)}%`,
                        backgroundColor: balance.remaining === 0 ? "#DC2626" : balance.remaining === 1 ? "#D97706" : "#06B6D4",
                      }}
                    />
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <label className="block text-sm font-medium">
          Chọn học sinh
          <select
            value={student.id}
            onChange={(event) => setStudentId(event.target.value)}
            className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-3 text-base"
          >
            {students.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
      )}

      {billingMode === "session_package" ? (
        <button
          type="button"
          onClick={() => setPackageCard(true)}
          className="w-full rounded-lg bg-[#2563EB] px-4 py-3 text-sm font-semibold text-white hover:bg-[#1D4ED8]"
        >
          Xuất thiệp nạp gói
        </button>
      ) : null}

      {showCard ? (
        <>
          <PortraitStage cardRef={cardRef} frameRef={frameRef} scale={scale}>
            <div className="h-1.5 w-full" style={{ backgroundColor: accent }} />
            <div className="flex flex-1 flex-col px-5 py-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                {billingMode === "session_package" ? "Nạp gói buổi" : "Thông báo học phí"}
              </p>
              <h3 className="font-heading text-lg font-extrabold leading-tight">{classTitle(subject, teacher)}</h3>
              <p className="mt-1 text-sm text-[#64748B]">
                {billingMode === "session_package"
                  ? `Gói ${selectedClass.packageSize} buổi · ${student.name}`
                  : `${monthLabel} · ${student.name}`}
              </p>
              {billingMode === "postpaid" ? (
                <dl className="mt-3 space-y-1.5 text-sm">
                  <Row label="Số buổi đi học" value={String(summary.attended)} />
                  <Row label="Số buổi nghỉ có phép (miễn phí)" value={String(summary.excused)} />
                  <Row label="Đơn giá" value={formatVnd(selectedClass.fee)} />
                </dl>
              ) : null}
              {billingMode === "prepaid_monthly" ? (
                <dl className="mt-3 space-y-1.5 text-sm">
                  <Row label="Học phí dự kiến tháng mới" value={formatVnd(prepaid.gross)} />
                  <Row label="Khấu trừ nghỉ có phép tháng trước" value={`-${formatVnd(prepaid.credit)}`} />
                </dl>
              ) : null}
              {billingMode === "session_package" ? (
                <dl className="mt-3 space-y-1.5 text-sm">
                  <Row label="Gói buổi" value={`${selectedClass.packageSize} buổi`} />
                  <Row label="Đơn giá" value={formatVnd(selectedClass.fee)} />
                  <Row label="Còn lại trước khi nạp" value={`${wallet.remaining}/${wallet.packageSize}`} />
                </dl>
              ) : null}
              <div className="mt-3 border-t border-[#E2E8F0] pt-2">
                <p className="text-xs text-[#64748B]">
                  {billingMode === "prepaid_monthly" ? "Tổng tiền cần chuyển khoản" : "Tổng số tiền cần đóng"}
                </p>
                <p className="font-heading text-3xl font-extrabold tracking-tight">{formatVnd(amount)}</p>
              </div>
              <div className="mt-2 flex flex-1 flex-col items-center justify-center">
                <img
                  src={qr}
                  alt={`VietQR học phí ${student.name}`}
                  crossOrigin="anonymous"
                  className="h-[132px] w-auto max-w-full bg-white object-contain"
                />
                <p className="mt-1 text-center text-[11px] text-[#64748B]">MB 0987654321 · {note.slice(0, 28)}</p>
              </div>
              <div className="mt-auto flex items-center gap-2 pt-2">
                <NextClassLogo variant="mono" size="sm" showText={false} />
                <p className="text-[10px] leading-4 text-[#64748B]">{brandFooter(subject, teacher)}</p>
              </div>
            </div>
          </PortraitStage>
          <CardExportActions cardRef={cardRef} fileName={`Hoc-phi-${fileSlug(student.name)}.png`} />
        </>
      ) : null}
    </section>
  );
}

function WalletBadge({ remaining, packageSize }: { remaining: number; packageSize: number }) {
  const empty = remaining === 0;
  const low = remaining === 1;
  const label = empty ? `Hết gói ${remaining}/${packageSize} buổi` : `Còn ${remaining}/${packageSize} buổi`;
  return (
    <span
      className="shrink-0 rounded-full px-2 py-1 text-[11px] font-semibold"
      style={{
        backgroundColor: empty ? "#FEF2F2" : low ? "#FFFBEB" : "#F8FAFC",
        color: empty ? "#DC2626" : low ? "#D97706" : "#0F172A",
      }}
    >
      {label}
    </span>
  );
}

function ModeButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`rounded-lg border px-2 py-3 text-xs font-semibold sm:text-sm ${
        active ? "border-[#2563EB] bg-[#2563EB] text-white" : "border-[#E2E8F0] bg-white text-[#0F172A]"
      }`}
    >
      {children}
    </button>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="text-[#64748B]">{label}</dt>
      <dd className="shrink-0 font-semibold">{value}</dd>
    </div>
  );
}
