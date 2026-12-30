"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { toBlob, toPng } from "html-to-image";
import { Check, Copy, Download, Pencil, Printer, X } from "lucide-react";
import { NextClassLogo } from "@/components/NextClassLogo";
import {
  DEFAULT_ISSUER,
  PLAN_PRICING,
  VN_OFFSET_MS,
  billingCycleLabel,
  formatVnDay,
  formatVndPlain,
  normalizePlanTier,
  paymentMethodLabel,
  planDisplayName,
  readVietnameseMoney,
  type IssuerInfo,
  type PaymentRecord,
} from "@/lib/admin/billing";

interface ServiceConfirmationModalProps {
  payment: PaymentRecord;
  onClose: () => void;
  onSavedIssuer: (paymentId: string, issuer: IssuerInfo) => Promise<void>;
}

const ISSUER_STORAGE_KEY = "nextclass_admin_issuer_v1";

function toVnParts(iso: string | null | undefined) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const vn = new Date(d.getTime() + VN_OFFSET_MS);
  return {
    year: vn.getUTCFullYear(),
    month: vn.getUTCMonth() + 1,
    day: vn.getUTCDate(),
    hour: vn.getUTCHours(),
    minute: vn.getUTCMinutes(),
  };
}

function formatReceiptDateTime(iso: string | null | undefined): string {
  const p = toVnParts(iso);
  if (!p) return "—";
  const dateStr = `${String(p.day).padStart(2, "0")}/${String(p.month).padStart(2, "0")}/${p.year}`;
  if (p.hour === 0 && p.minute === 0) return dateStr;
  return `${dateStr} ${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}`;
}

function loadInitialIssuer(payment: PaymentRecord): IssuerInfo {
  let saved: Partial<IssuerInfo> = {};
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(ISSUER_STORAGE_KEY);
      if (raw) saved = JSON.parse(raw) as Partial<IssuerInfo>;
    } catch {
      saved = {};
    }
  }
  const snap = payment.issuerSnapshot ?? {};
  return {
    ownerName: snap.ownerName || saved.ownerName || DEFAULT_ISSUER.ownerName,
    roleTitle: snap.roleTitle || saved.roleTitle || DEFAULT_ISSUER.roleTitle,
    phone: snap.phone || saved.phone || DEFAULT_ISSUER.phone,
    email: snap.email || saved.email || DEFAULT_ISSUER.email,
    address: snap.address || saved.address || DEFAULT_ISSUER.address,
    bankText: snap.bankText || saved.bankText || DEFAULT_ISSUER.bankText,
    disclaimer: snap.disclaimer || saved.disclaimer || DEFAULT_ISSUER.disclaimer,
  };
}

function getCaptureOptions(node: HTMLDivElement) {
  return {
    pixelRatio: 2,
    backgroundColor: "#FFFFFF",
    cacheBust: true,
    width: node.offsetWidth,
    height: node.offsetHeight,
    style: { margin: "0" },
  };
}

export function ServiceConfirmationModal({
  payment,
  onClose,
  onSavedIssuer,
}: ServiceConfirmationModalProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const [issuer, setIssuer] = useState<IssuerInfo>(() => loadInitialIssuer(payment));
  const [customerName, setCustomerName] = useState(
    payment.customerSnapshot?.name || payment.teacherName || "",
  );
  const [customerPhone, setCustomerPhone] = useState(
    payment.customerSnapshot?.phone || payment.teacherPhone || "",
  );
  const [customerEmail, setCustomerEmail] = useState(payment.customerSnapshot?.email || "");
  const [noteText, setNoteText] = useState(payment.note || "");

  const plan = normalizePlanTier(payment.planTier);
  const defaultFeatures = useMemo(() => {
    if (plan === "pro_yearly") return [...PLAN_PRICING.pro_yearly.features];
    if (plan === "plus_yearly") return [...PLAN_PRICING.plus_yearly.features];
    return ["Tài khoản dùng thử hệ thống NextClass (nextclass.vn)"];
  }, [plan]);

  const [featuresText, setFeaturesText] = useState(() => defaultFeatures.join("\n"));
  const [editing, setEditing] = useState(false);
  const [savingIssuer, setSavingIssuer] = useState(false);
  const [busyExport, setBusyExport] = useState<null | "copy" | "png" | "print">(null);
  const [feedback, setFeedback] = useState("");
  const [errMsg, setErrMsg] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const featureLines = useMemo(
    () =>
      featuresText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean),
    [featuresText],
  );

  const periodRangeText =
    payment.periodStart && payment.periodEnd
      ? `${formatVnDay(payment.periodStart)} –\n${formatVnDay(payment.periodEnd)}`
      : payment.periodEnd
        ? `Đến ${formatVnDay(payment.periodEnd)}`
        : "—";

  const durationSub =
    payment.months && payment.months > 0
      ? `${payment.months} tháng`
      : payment.billingCycle === "upgrade"
        ? "Giữ nguyên hạn cũ"
        : "";

  const isVoided = payment.status === "voided";
  const isFree = payment.amountVnd === 0;
  const moneyWords = readVietnameseMoney(payment.amountVnd);
  const moneyWordsFinal =
    payment.amountVnd > 0 && payment.amountVnd % 1000 === 0
      ? `${moneyWords} chẵn.`
      : `${moneyWords}.`;

  async function handleSaveIssuer() {
    setSavingIssuer(true);
    setErrMsg("");
    setFeedback("");
    try {
      if (typeof window !== "undefined") {
        window.localStorage.setItem(ISSUER_STORAGE_KEY, JSON.stringify(issuer));
      }
      await onSavedIssuer(payment.id, issuer);
      setFeedback("Đã lưu thông tin bên cung cấp cho lần sau.");
    } catch {
      setErrMsg("Chưa lưu được lên máy chủ, đã lưu tạm trên trình duyệt.");
    } finally {
      setSavingIssuer(false);
    }
  }

  async function handleCopyImage() {
    if (!sheetRef.current) return;
    setBusyExport("copy");
    setErrMsg("");
    setFeedback("");
    try {
      const node = sheetRef.current;
      if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
        const blobPromise = toBlob(node, getCaptureOptions(node)).then((b) => {
          if (!b) throw new Error("Không tạo được ảnh.");
          return b;
        });
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blobPromise })]);
        setFeedback("Đã copy ảnh phiếu. Mở Zalo và bấm Ctrl+V để gửi.");
      } else {
        await handleDownloadPng();
      }
    } catch {
      setErrMsg("Trình duyệt chưa cho copy trực tiếp — bạn bấm Tải PNG hoặc In / Lưu PDF nhé.");
    } finally {
      setBusyExport(null);
    }
  }

  async function handleDownloadPng() {
    if (!sheetRef.current) return;
    setBusyExport("png");
    setErrMsg("");
    setFeedback("");
    try {
      const node = sheetRef.current;
      const dataUrl = await toPng(node, getCaptureOptions(node));
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `NextClass-${payment.receiptCode}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setFeedback("Đã tải ảnh PNG.");
    } catch {
      setErrMsg("Chưa xuất được ảnh PNG.");
    } finally {
      setBusyExport(null);
    }
  }

  function handlePrintPdf() {
    if (!sheetRef.current) return;
    setBusyExport("print");
    setErrMsg("");
    try {
      const iframe = document.createElement("iframe");
      iframe.style.position = "fixed";
      iframe.style.right = "0";
      iframe.style.bottom = "0";
      iframe.style.width = "0";
      iframe.style.height = "0";
      iframe.style.border = "0";
      document.body.appendChild(iframe);

      const doc = iframe.contentWindow?.document;
      if (!doc) {
        iframe.remove();
        setBusyExport(null);
        return;
      }

      const styleNodes = Array.from(
        document.querySelectorAll('link[rel="stylesheet"], style'),
      )
        .map((el) => el.outerHTML)
        .join("\n");

      doc.open();
      doc.write(`<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>NextClass - ${payment.receiptCode}</title>
  ${styleNodes}
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    html, body { background: #FFFFFF !important; margin: 0 !important; padding: 0 !important; }
    .nc-print-sheet {
      width: 100% !important;
      max-width: none !important;
      border: 1px solid #CBD5E1 !important;
      box-shadow: none !important;
      margin: 0 !important;
    }
  </style>
</head>
<body>${sheetRef.current.outerHTML}</body>
</html>`);
      doc.close();

      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setTimeout(() => {
          iframe.remove();
          setBusyExport(null);
        }, 800);
      }, 300);
    } catch {
      setErrMsg("Không mở được khung in PDF.");
      setBusyExport(null);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex flex-col bg-[#0F172A]/60 p-2 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="mx-auto flex max-h-[96dvh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-[#CBD5E1] bg-[#E2E8F0] shadow-2xl">
        {/* Thanh công cụ modal */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#CBD5E1] bg-white px-3 py-2.5 sm:px-4">
          <div className="min-w-0">
            <p className="truncate font-heading text-sm font-bold text-[#0F172A]">
              Phiếu xác nhận · {payment.receiptCode}
            </p>
            {feedback ? <p className="text-[11px] font-medium text-emerald-700">{feedback}</p> : null}
            {errMsg ? <p className="text-[11px] font-medium text-[#B91C1C]">{errMsg}</p> : null}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className={`inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold ${
                editing
                  ? "border-[#0F172A] bg-[#0F172A] text-white"
                  : "border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F8FAFC]"
              }`}
            >
              <Pencil className="h-3.5 w-3.5" /> Sửa nội dung
            </button>
            <button
              type="button"
              disabled={busyExport !== null}
              onClick={handlePrintPdf}
              className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-60"
            >
              <Printer className="h-3.5 w-3.5" /> In / Lưu PDF
            </button>
            <button
              type="button"
              disabled={busyExport !== null}
              onClick={() => void handleDownloadPng()}
              className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-60"
            >
              <Download className="h-3.5 w-3.5" /> Tải PNG
            </button>
            <button
              type="button"
              disabled={busyExport !== null}
              onClick={() => void handleCopyImage()}
              className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg bg-[#0F172A] px-3 text-xs font-semibold text-white hover:bg-[#1E293B] disabled:opacity-60"
            >
              {busyExport === "copy" ? (
                "Đang tạo..."
              ) : feedback.includes("Đã copy") ? (
                <>
                  <Check className="h-3.5 w-3.5" /> Đã copy
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" /> Copy ảnh Zalo
                </>
              )}
            </button>
            <button
              type="button"
              aria-label="Đóng"
              onClick={onClose}
              className="grid h-9 w-9 cursor-pointer place-items-center rounded-lg text-[#475569] hover:bg-[#F1F5F9]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Khu vực sửa thông tin trước khi xuất */}
        {editing ? (
          <div className="max-h-[42dvh] overflow-y-auto border-b border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3 text-xs">
            <div className="grid gap-3 md:grid-cols-2">
              <div className="space-y-2">
                <p className="font-bold uppercase tracking-wide text-[#0F172A]">
                  Thông tin bên cung cấp (lưu cho lần sau)
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <label className="font-medium text-[#475569]">
                    Người đại diện
                    <input
                      value={issuer.ownerName}
                      onChange={(e) => setIssuer((p) => ({ ...p, ownerName: e.target.value }))}
                      className="mt-0.5 h-8 w-full rounded border border-[#CBD5E1] bg-white px-2 text-xs text-[#0F172A]"
                    />
                  </label>
                  <label className="font-medium text-[#475569]">
                    Chức danh
                    <input
                      value={issuer.roleTitle}
                      onChange={(e) => setIssuer((p) => ({ ...p, roleTitle: e.target.value }))}
                      className="mt-0.5 h-8 w-full rounded border border-[#CBD5E1] bg-white px-2 text-xs text-[#0F172A]"
                    />
                  </label>
                  <label className="font-medium text-[#475569]">
                    Điện thoại
                    <input
                      value={issuer.phone}
                      onChange={(e) => setIssuer((p) => ({ ...p, phone: e.target.value }))}
                      placeholder="09..."
                      className="mt-0.5 h-8 w-full rounded border border-[#CBD5E1] bg-white px-2 text-xs text-[#0F172A]"
                    />
                  </label>
                  <label className="font-medium text-[#475569]">
                    Email
                    <input
                      value={issuer.email}
                      onChange={(e) => setIssuer((p) => ({ ...p, email: e.target.value }))}
                      placeholder="support@nextclass.vn"
                      className="mt-0.5 h-8 w-full rounded border border-[#CBD5E1] bg-white px-2 text-xs text-[#0F172A]"
                    />
                  </label>
                  <label className="col-span-2 font-medium text-[#475569]">
                    Địa chỉ
                    <input
                      value={issuer.address}
                      onChange={(e) => setIssuer((p) => ({ ...p, address: e.target.value }))}
                      className="mt-0.5 h-8 w-full rounded border border-[#CBD5E1] bg-white px-2 text-xs text-[#0F172A]"
                    />
                  </label>
                </div>
                <label className="block font-medium text-[#475569]">
                  Tài khoản ngân hàng nhận tiền (tùy chọn)
                  <input
                    value={issuer.bankText}
                    onChange={(e) => setIssuer((p) => ({ ...p, bankText: e.target.value }))}
                    placeholder="VD: MB Bank - 0123456789 - NGUYEN THANH LONG"
                    className="mt-0.5 h-8 w-full rounded border border-[#CBD5E1] bg-white px-2 text-xs text-[#0F172A]"
                  />
                </label>
                <button
                  type="button"
                  disabled={savingIssuer}
                  onClick={() => void handleSaveIssuer()}
                  className="h-8 cursor-pointer rounded bg-[#0F172A] px-3 text-[11px] font-semibold text-white hover:bg-[#1E293B] disabled:opacity-60"
                >
                  {savingIssuer ? "Đang lưu..." : "Lưu làm mặc định"}
                </button>
              </div>

              <div className="space-y-2">
                <p className="font-bold uppercase tracking-wide text-[#0F172A]">
                  Nội dung hiển thị trên lần xuất này
                </p>
                <div className="grid grid-cols-3 gap-2">
                  <label className="font-medium text-[#475569]">
                    Tên khách hàng
                    <input
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="mt-0.5 h-8 w-full rounded border border-[#CBD5E1] bg-white px-2 text-xs text-[#0F172A]"
                    />
                  </label>
                  <label className="font-medium text-[#475569]">
                    SĐT khách
                    <input
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      className="mt-0.5 h-8 w-full rounded border border-[#CBD5E1] bg-white px-2 text-xs text-[#0F172A]"
                    />
                  </label>
                  <label className="font-medium text-[#475569]">
                    Email khách
                    <input
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      className="mt-0.5 h-8 w-full rounded border border-[#CBD5E1] bg-white px-2 text-xs text-[#0F172A]"
                    />
                  </label>
                </div>
                <label className="block font-medium text-[#475569]">
                  Phạm vi tính năng của gói (mỗi dòng 1 ý)
                  <textarea
                    rows={4}
                    value={featuresText}
                    onChange={(e) => setFeaturesText(e.target.value)}
                    className="mt-0.5 w-full rounded border border-[#CBD5E1] bg-white p-2 text-xs leading-relaxed text-[#0F172A]"
                  />
                </label>
                <label className="block font-medium text-[#475569]">
                  Ghi chú phiếu
                  <input
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    className="mt-0.5 h-8 w-full rounded border border-[#CBD5E1] bg-white px-2 text-xs text-[#0F172A]"
                  />
                </label>
              </div>
            </div>
          </div>
        ) : null}

        {/* Vùng xem trước cuộn an toàn, xuất ảnh không bị cắt mép phải */}
        <div className="flex-1 overflow-auto p-3 sm:p-6">
          <div
            ref={sheetRef}
            className="nc-print-sheet mx-auto box-border w-[760px] shrink-0 overflow-hidden border border-[#CBD5E1] border-t-4 border-t-[#0F172A] bg-white px-9 py-8 text-[#1E293B] shadow-sm"
            style={{
              fontFamily: "var(--font-be-vietnam-pro), 'Be Vietnam Pro', system-ui, sans-serif",
            }}
          >
            {/* Đầu trang: ngày lập chỉ đặt duy nhất ở đây */}
            <div className="flex items-center justify-between gap-6 border-b border-[#CBD5E1] pb-5">
  <div className="min-w-0 space-y-1">
    <NextClassLogo variant="brand" size="lg" showText />
    
                <div className="space-y-0.5 text-[11px] leading-snug text-[#475569]">
                  { }
              
                </div>
              </div>

              <div className="shrink-0 text-right text-[11.5px] leading-relaxed text-[#475569]">
                <p className="font-bold tracking-wide text-[#0F172A]">
                  Số: {payment.receiptCode}
                </p>
                <p className="tabular-nums">
                  Ngày lập: {formatReceiptDateTime(payment.paidAt)}
                </p>
                <p className="mt-1 text-[11px] font-bold uppercase tracking-wider">
                  {isVoided ? (
                    <span className="text-[#991B1B]">Trạng thái: Đã hủy</span>
                  ) : isFree ? (
                    <span className="text-[#0F172A]">Trạng thái: Đã kích hoạt</span>
                  ) : (
                    <span className="text-[#0F172A]">Trạng thái: Đã thanh toán</span>
                  )}
                </p>
              </div>
            </div>

            {/* Tiêu đề chứng từ (không lặp lại dòng ngày tháng bên dưới) */}
            <div className="py-6 text-center">
              <h2
                className="text-[20px] font-extrabold uppercase tracking-[0.04em] text-[#0F172A]"
                style={{
                  fontFamily: "var(--font-jakarta), 'Plus Jakarta Sans', system-ui, sans-serif",
                }}
              >
                {isFree ? "Phiếu xác nhận dịch vụ" : "Phiếu xác nhận thanh toán"}
              </h2>
            </div>

            {/* Thông tin hai bên: cột phải rộng hơn để email nằm gọn 1 dòng */}
            <div className="grid grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] border border-[#CBD5E1] text-[12px]">
              <div className="min-w-0 border-r border-[#CBD5E1] p-3.5">
                <p className="mb-2 border-b border-[#E2E8F0] pb-1 text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#475569]">
                  Bên cung cấp dịch vụ
                </p>
                <dl className="space-y-1 text-[12px] leading-snug">
                  <div className="flex gap-2">
                    <dt className="w-[74px] shrink-0 text-[#64748B]">Đơn vị:</dt>
                    <dd className="min-w-0 font-semibold text-[#0F172A]">NextClass</dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="w-[74px] shrink-0 text-[#64748B]">Đại diện:</dt>
                    <dd className="min-w-0 font-medium text-[#0F172A]">{issuer.ownerName}</dd>
                  </div>
                  {issuer.roleTitle ? (
                    <div className="flex gap-2">
                   
                    </div>
                  ) : null}
                  {issuer.phone ? (
                    <div className="flex gap-2">
                      <dt className="w-[74px] shrink-0 text-[#64748B]">Điện thoại:</dt>
                      <dd className="min-w-0 tabular-nums">{issuer.phone}</dd>
                    </div>
                  ) : null}
                  {issuer.email ? (
                    <div className="flex gap-2">
                      <dt className="w-[74px] shrink-0 text-[#64748B]">Email:</dt>
                      <dd className="min-w-0 break-words">{issuer.email}</dd>
                    </div>
                  ) : null}
                </dl>
              </div>

              <div className="min-w-0 p-3.5">
                <p className="mb-2 border-b border-[#E2E8F0] pb-1 text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#475569]">
                  Bên sử dụng dịch vụ
                </p>
                <dl className="space-y-1 text-[12px] leading-snug">
                  <div className="flex gap-2">
                    <dt className="w-[78px] shrink-0 text-[#64748B]">Họ và tên:</dt>
                    <dd className="min-w-0 font-semibold text-[#0F172A]">{customerName || "—"}</dd>
                  </div>
                  {customerPhone ? (
                    <div className="flex gap-2">
                      <dt className="w-[78px] shrink-0 text-[#64748B]">Điện thoại:</dt>
                      <dd className="min-w-0 tabular-nums">{customerPhone}</dd>
                    </div>
                  ) : null}
                  {customerEmail ? (
                    <div className="flex gap-2">
                      <dt className="w-[78px] shrink-0 text-[#64748B]">Email:</dt>
                      <dd className="min-w-0 break-words">{customerEmail}</dd>
                    </div>
                  ) : null}
                  {payment.customerSnapshot?.subject ? (
                    <div className="flex gap-2">
                     
                    </div>
                  ) : null}
                </dl>
              </div>
            </div>

            {/* Bảng chi tiết dịch vụ & thanh toán */}
            <table className="mt-5 w-full table-fixed border-collapse border border-[#CBD5E1] text-[12px]">
              <colgroup>
                <col className="w-11" />
                <col />
                <col className="w-[152px]" />
                <col className="w-[122px]" />
              </colgroup>
              <thead>
                <tr className="bg-[#F8FAFC] text-[11px] uppercase tracking-[0.04em] text-[#334155]">
                  <th className="border border-[#CBD5E1] px-2 py-2.5 text-center font-bold">
                    STT
                  </th>
                  <th className="border border-[#CBD5E1] px-3 py-2.5 text-left font-bold">
                    Nội dung dịch vụ
                  </th>
                  <th className="border border-[#CBD5E1] px-2.5 py-2.5 text-center font-bold">
                    Thời hạn sử dụng
                  </th>
                  <th className="border border-[#CBD5E1] px-3 py-2.5 text-right font-bold">
                    Số tiền (VNĐ)
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border border-[#CBD5E1] px-2 py-3 text-center align-top tabular-nums">
                    01
                  </td>
                  <td className="border border-[#CBD5E1] px-3 py-3 align-top">
                    <p className="font-bold text-[#0F172A]">
                      {planDisplayName(payment.planTier)} — {billingCycleLabel(payment.billingCycle)}
                    </p>
                    {featureLines.length > 0 ? (
                      <ul className="mt-2 space-y-1 text-[11.5px] leading-snug text-[#334155]">
                        {featureLines.map((line, i) => (
                          <li key={i} className="flex gap-1.5">
                            <span className="shrink-0 text-[#64748B]">–</span>
                            <span className="min-w-0 break-words">{line}</span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </td>
                  <td className="border border-[#CBD5E1] px-2.5 py-3 text-center align-top tabular-nums">
                    <p className="whitespace-pre-line font-medium text-[#0F172A]">
                      {periodRangeText}
                    </p>
                    {durationSub ? (
                      <p className="mt-0.5 text-[11px] text-[#64748B]">({durationSub})</p>
                    ) : null}
                  </td>
                  <td
                    className={`border border-[#CBD5E1] px-3 py-3 text-right align-top font-semibold tabular-nums text-[#0F172A] ${
                      isVoided ? "line-through opacity-60" : ""
                    }`}
                  >
                    {formatVndPlain(payment.amountVnd)}
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr className="bg-[#F8FAFC]">
                  <td
                    colSpan={3}
                    className="border border-[#CBD5E1] px-3 py-2.5 text-right text-[11.5px] font-bold uppercase tracking-[0.04em] text-[#0F172A]"
                  >
                    {isFree ? "Tổng số tiền" : "Tổng số tiền đã thanh toán"}
                  </td>
                  <td
                    className={`whitespace-nowrap border border-[#CBD5E1] px-3 py-2.5 text-right text-[15px] font-extrabold tabular-nums text-[#0F172A] ${
                      isVoided ? "line-through opacity-60" : ""
                    }`}
                    style={{
                      fontFamily: "var(--font-jakarta), 'Plus Jakarta Sans', system-ui, sans-serif",
                    }}
                  >
                    {formatVndPlain(payment.amountVnd)} đ
                  </td>
                </tr>
              </tfoot>
            </table>

            {/* Bằng chữ & thông tin giao dịch (không lặp lại ngày giờ) */}
            <div className="mt-3 space-y-1.5 text-[12px] leading-relaxed text-[#334155]">
              <p>
                <span className="font-semibold text-[#0F172A]">Số tiền bằng chữ: </span>
                <span className="italic">{moneyWordsFinal}</span>
              </p>
              <div className="space-y-1 border-t border-[#E2E8F0] pt-2.5 text-[11.5px]">
                <div className="flex flex-wrap gap-x-6 gap-y-1">
                  {!isFree ? (
                    <p>
                      <span className="text-[#64748B]">Hình thức thanh toán: </span>
                      <span className="font-medium text-[#0F172A]">
                        {paymentMethodLabel(payment.paymentMethod)}
                      </span>
                    </p>
                  ) : null}
                  {payment.transferRef ? (
                    <p>
                      <span className="text-[#64748B]">Mã giao dịch: </span>
                      <span className="font-medium tabular-nums text-[#0F172A]">
                        {payment.transferRef}
                      </span>
                    </p>
                  ) : null}
                </div>
                {issuer.bankText ? (
                  <p>
                    <span className="text-[#64748B]">Tài khoản nhận: </span>
                    <span className="font-medium text-[#0F172A]">{issuer.bankText}</span>
                  </p>
                ) : null}
                {noteText ? (
                  <p>
                    <span className="text-[#64748B]">Ghi chú: </span>
                    <span>{noteText}</span>
                  </p>
                ) : null}
              </div>
            </div>

            {/* Lưu ý hành chính */}
            <div className="mt-5 border-l-2 border-[#64748B] pl-3 text-[11px] italic leading-relaxed text-[#475569]">
              {isVoided && payment.voidReason
                ? `Phiếu đã hủy với lý do: ${payment.voidReason}. `
                : ""}
              {issuer.disclaimer}
            </div>

            {/* Chân trang điện tử — không để khung chữ ký trống */}
            <div className="mt-6 flex items-center justify-between gap-4 border-t border-[#E2E8F0] pt-3.5 text-[10.5px] text-[#64748B]">
              <div className="flex items-center gap-2">
                <NextClassLogo variant="mono" size="sm" showText={false} />
                <div>
                  <p className="font-semibold text-[#475569]">Hệ thống quản lý lớp học NextClass</p>
                </div>
              </div>
              <span className="shrink-0 tabular-nums">Mã chứng từ: {payment.receiptCode}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
