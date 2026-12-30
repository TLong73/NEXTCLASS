"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Calendar,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Download,
  FileText,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Undo2,
  Unlock,
  X,
} from "lucide-react";
import type { TeacherRow } from "@/lib/auth/tenant-rows";
import {
  buildPaymentsCsv,
  computeNextPeriod,
  defaultAmountForPlan,
  formatVnDateTime,
  formatVnDay,
  formatVnd,
  formatVndPlain,
  getDaysRemaining,
  getTeacherStatus,
  normalizePlanTier,
  paymentMethodLabel,
  planShortBadge,
  readVietnameseMoney,
  toVnDateKey,
  type AdminTeacherRow,
  type AuditLogEntry,
  type BillingCycle,
  type NormalizedPlan,
  type PaymentMethod,
  type PaymentRecord,
} from "@/lib/admin/billing";
import { ServiceConfirmationModal } from "./ServiceConfirmationModal";

const FILTERS = [
  { id: "all", label: "Tất cả" },
  { id: "trial", label: "Dùng thử" },
  { id: "plus", label: "Plus" },
  { id: "pro", label: "Pro" },
  { id: "expiring", label: "Sắp hết hạn" },
  { id: "expired", label: "Hết hạn" },
  { id: "suspended", label: "Tạm khóa" },
] as const;

type FilterId = (typeof FILTERS)[number]["id"];
type SortId = "expiring_first" | "newest" | "students_desc";
type MainTab = "teachers" | "revenue";
type DrawerTab = "billing" | "history" | "controls";

interface ToastState {
  message: string;
  teacherId?: string;
  auditId?: string;
}

interface BillingPreset {
  id: string;
  label: string;
  sub: string;
  plan: "plus_yearly" | "pro_yearly";
  cycle: BillingCycle;
  months: number;
  stackFromCurrent: boolean;
  keepExpiry: boolean;
  amount: number;
  note: string;
}

function buildPresetsForTeacher(
  currentPlan: NormalizedPlan,
  isExpired: boolean,
): BillingPreset[] {
  if (currentPlan === "plus_yearly" && !isExpired) {
    return [
      {
        id: "upgrade_pro_12m",
        label: "Lên Pro (+2tr)",
        sub: "12 tháng từ hôm nay",
        plan: "pro_yearly",
        cycle: "upgrade",
        months: 12,
        stackFromCurrent: false,
        keepExpiry: false,
        amount: 2_000_000,
        note: "Nâng cấp từ Plus lên Pro (mở 12 tháng từ ngày nâng cấp)",
      },
      {
        id: "renew_plus",
        label: "Gia hạn Plus",
        sub: "1,5tr · +12 tháng",
        plan: "plus_yearly",
        cycle: "renewal",
        months: 12,
        stackFromCurrent: true,
        keepExpiry: false,
        amount: 1_500_000,
        note: "Gia hạn NextClass Plus 12 tháng",
      },
      {
        id: "upgrade_pro_keep",
        label: "Lên Pro (năm 2)",
        sub: "700k · giữ hạn cũ",
        plan: "pro_yearly",
        cycle: "upgrade",
        months: 12,
        stackFromCurrent: false,
        keepExpiry: true,
        amount: 700_000,
        note: "Nâng cấp Plus năm 2 lên Pro (giữ nguyên hạn cũ)",
      },
    ];
  }

  if (currentPlan === "pro_yearly" && !isExpired) {
    return [
      {
        id: "renew_pro",
        label: "Gia hạn Pro",
        sub: "2,2tr · +12 tháng",
        plan: "pro_yearly",
        cycle: "renewal",
        months: 12,
        stackFromCurrent: true,
        keepExpiry: false,
        amount: 2_200_000,
        note: "Gia hạn NextClass Pro 12 tháng",
      },
      {
        id: "new_pro",
        label: "Pro năm đầu",
        sub: "5,5tr · từ hôm nay",
        plan: "pro_yearly",
        cycle: "first_year",
        months: 12,
        stackFromCurrent: false,
        keepExpiry: false,
        amount: 5_500_000,
        note: "Đăng ký NextClass Pro 12 tháng",
      },
      {
        id: "switch_plus_renew",
        label: "Gia hạn Plus",
        sub: "1,5tr · +12 tháng",
        plan: "plus_yearly",
        cycle: "renewal",
        months: 12,
        stackFromCurrent: true,
        keepExpiry: false,
        amount: 1_500_000,
        note: "Gia hạn NextClass Plus 12 tháng",
      },
    ];
  }

  return [
    {
      id: "new_pro",
      label: "Pro năm đầu",
      sub: "5,5tr · 12 tháng",
      plan: "pro_yearly",
      cycle: "first_year",
      months: 12,
      stackFromCurrent: false,
      keepExpiry: false,
      amount: 5_500_000,
      note: "Đăng ký NextClass Pro 12 tháng",
    },
    {
      id: "new_plus",
      label: "Plus năm đầu",
      sub: "3,5tr · 12 tháng",
      plan: "plus_yearly",
      cycle: "first_year",
      months: 12,
      stackFromCurrent: false,
      keepExpiry: false,
      amount: 3_500_000,
      note: "Đăng ký NextClass Plus 12 tháng",
    },
    {
      id: "renew_pro",
      label: "Gia hạn Pro",
      sub: "2,2tr · 12 tháng",
      plan: "pro_yearly",
      cycle: "renewal",
      months: 12,
      stackFromCurrent: false,
      keepExpiry: false,
      amount: 2_200_000,
      note: "Gia hạn NextClass Pro 12 tháng",
    },
    {
      id: "renew_plus",
      label: "Gia hạn Plus",
      sub: "1,5tr · 12 tháng",
      plan: "plus_yearly",
      cycle: "renewal",
      months: 12,
      stackFromCurrent: false,
      keepExpiry: false,
      amount: 1_500_000,
      note: "Gia hạn NextClass Plus 12 tháng",
    },
  ];
}

function MoneyInput({
  valueDigits,
  disabled,
  onChangeDigits,
}: {
  valueDigits: string;
  disabled?: boolean;
  onChangeDigits: (digits: string) => void;
}) {
  const numeric = Number(valueDigits || 0);
  const formatted = valueDigits === "" ? "" : formatVndPlain(numeric);
  return (
    <div>
      <input
        value={disabled ? "0" : formatted}
        disabled={disabled}
        onChange={(e) => onChangeDigits(e.target.value.replace(/\D/g, ""))}
        inputMode="numeric"
        placeholder="0"
        className="mt-1 h-11 w-full rounded-xl border border-[#E2E8F0] px-3 text-base font-bold tabular-nums text-[#0F172A] outline-none focus:border-[#2563EB] disabled:bg-[#F1F5F9] sm:h-10 sm:text-sm"
      />
      <p className="mt-1 text-[11px] italic text-[#64748B]">
        {disabled ? "Không đồng" : `${readVietnameseMoney(numeric)}.`}
      </p>
    </div>
  );
}

export function AdminConsole({ initial = [] }: { initial?: TeacherRow[] }) {
  const [tab, setTab] = useState<MainTab>("teachers");
  const [teachers, setTeachers] = useState<AdminTeacherRow[]>(() => initial as AdminTeacherRow[]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState<ToastState | null>(null);
  const [undoBusy, setUndoBusy] = useState(false);

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterId>("all");
  const [sortBy, setSortBy] = useState<SortId>("expiring_first");

  const [yearFilter, setYearFilter] = useState(() => String(new Date().getFullYear()));
  const [monthFilter, setMonthFilter] = useState("all");

  const [selectedTeacherId, setSelectedTeacherId] = useState<string | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<PaymentRecord | null>(null);
  const [editingPayment, setEditingPayment] = useState<PaymentRecord | null>(null);
  const [showManualPay, setShowManualPay] = useState(false);

  const selectedTeacher = useMemo(
    () => teachers.find((item) => item.id === selectedTeacherId) ?? null,
    [teachers, selectedTeacherId],
  );

  const flashToast = useCallback((next: ToastState) => {
    setToast(next);
    const timer = setTimeout(
      () => setToast((curr) => (curr === next ? null : curr)),
      next.auditId ? 10_000 : 4_500,
    );
    return () => clearTimeout(timer);
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [tRes, pRes] = await Promise.all([
        fetch("/api/admin/teachers"),
        fetch("/api/admin/payments"),
      ]);
      const tBody = (await tRes.json()) as { teachers?: AdminTeacherRow[]; error?: string };
      if (!tRes.ok) {
        setError(tBody.error || "Chưa đọc được danh sách giáo viên.");
        return;
      }
      setTeachers(tBody.teachers ?? []);

      if (pRes.ok) {
        const pBody = (await pRes.json()) as { payments?: PaymentRecord[] };
        setPayments(pBody.payments ?? []);
      }
    } catch {
      setError("Không kết nối được máy chủ. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleUndoFromToast(teacherId: string, auditId: string) {
    setUndoBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/teachers/${teacherId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "undo_audit", auditId, voidLinkedPayment: true }),
      });
      const body = (await res.json()) as { error?: string; summary?: string };
      if (!res.ok) {
        setError(body.error || "Chưa hoàn tác được.");
        return;
      }
      await loadAll();
      flashToast({ message: body.summary || "Đã hoàn tác." });
    } catch {
      setError("Lỗi kết nối khi hoàn tác.");
    } finally {
      setUndoBusy(false);
    }
  }

  const enrichedTeachers = useMemo(
    () =>
      teachers.map((teacher) => ({
        teacher,
        meta: getTeacherStatus(teacher),
        plan: normalizePlanTier(teacher.planTier),
      })),
    [teachers],
  );

  const summary = useMemo(() => {
    let trial = 0;
    let plus = 0;
    let pro = 0;
    let expiring = 0;
    let expired = 0;
    let suspended = 0;

    for (const item of enrichedTeachers) {
      const { status } = item.meta;
      if (status === "suspended") suspended += 1;
      else if (status === "expired") expired += 1;
      else if (item.plan === "trial") trial += 1;
      else if (item.plan === "plus_yearly") plus += 1;
      else if (item.plan === "pro_yearly") pro += 1;

      if (status === "expiring_soon" || status === "trial_expiring") expiring += 1;
    }

    const nowKey = toVnDateKey(new Date());
    const currentYearMonth = nowKey.slice(0, 7);
    const currentYear = nowKey.slice(0, 4);

    let monthRevenue = 0;
    let yearRevenue = 0;
    for (const pay of payments) {
      if (pay.status !== "confirmed") continue;
      const key = toVnDateKey(pay.paidAt);
      if (key.startsWith(currentYearMonth)) monthRevenue += pay.amountVnd;
      if (key.startsWith(currentYear)) yearRevenue += pay.amountVnd;
    }

    return {
      total: teachers.length,
      trial,
      plus,
      pro,
      expiring,
      expired,
      suspended,
      monthRevenue,
      yearRevenue,
    };
  }, [enrichedTeachers, payments, teachers.length]);

  const listedTeachers = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = enrichedTeachers.filter(({ teacher, meta, plan }) => {
      const matchQuery =
        !needle ||
        `${teacher.name} ${teacher.email} ${teacher.phone} ${teacher.subject}`
          .toLowerCase()
          .includes(needle);
      if (!matchQuery) return false;
      if (filter === "all") return true;
      if (filter === "trial") return plan === "trial" && meta.status !== "suspended";
      if (filter === "plus") return plan === "plus_yearly" && meta.status !== "suspended";
      if (filter === "pro") return plan === "pro_yearly" && meta.status !== "suspended";
      if (filter === "expiring") {
        return meta.status === "expiring_soon" || meta.status === "trial_expiring";
      }
      if (filter === "expired") return meta.status === "expired";
      if (filter === "suspended") return meta.status === "suspended";
      return true;
    });

    return filtered.sort((a, b) => {
      if (sortBy === "students_desc") {
        return b.teacher.studentCount - a.teacher.studentCount;
      }
      if (sortBy === "newest") {
        return (b.teacher.createdAt ?? "").localeCompare(a.teacher.createdAt ?? "");
      }
      const da = a.meta.daysLeft ?? 99999;
      const db = b.meta.daysLeft ?? 99999;
      return da - db;
    });
  }, [enrichedTeachers, query, filter, sortBy]);

  const filteredPayments = useMemo(() => {
    return payments.filter((pay) => {
      const key = toVnDateKey(pay.paidAt);
      if (yearFilter !== "all" && !key.startsWith(yearFilter)) return false;
      if (monthFilter !== "all") {
        const mm = monthFilter.padStart(2, "0");
        if (key.slice(5, 7) !== mm) return false;
      }
      return true;
    });
  }, [payments, yearFilter, monthFilter]);

  const paymentSummary = useMemo(() => {
    let total = 0;
    let firstYearCount = 0;
    let renewalCount = 0;
    let voidedCount = 0;
    for (const p of filteredPayments) {
      if (p.status === "voided") {
        voidedCount += 1;
        continue;
      }
      total += p.amountVnd;
      if (p.amountVnd > 0 && p.billingCycle === "renewal") renewalCount += 1;
      else if (p.amountVnd > 0 && (p.billingCycle === "first_year" || p.billingCycle === "upgrade")) {
        firstYearCount += 1;
      }
    }
    return { total, firstYearCount, renewalCount, voidedCount };
  }, [filteredPayments]);

  const availableYears = useMemo(() => {
    const years = new Set<string>([String(new Date().getFullYear())]);
    for (const p of payments) {
      const y = toVnDateKey(p.paidAt).slice(0, 4);
      if (y) years.add(y);
    }
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [payments]);

  function handleExportCsv() {
    const csv = buildPaymentsCsv(filteredPayments);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `NextClass-doanh-thu-${yearFilter}-${monthFilter}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <main className="mx-auto w-full max-w-7xl space-y-4 px-3 py-4 pb-20 sm:px-5 sm:py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#2563EB]">NextClass · Quản trị</p>
          <h1 className="font-heading text-xl font-extrabold text-[#0F172A] sm:text-2xl">
            Khách hàng, gói năm &amp; doanh thu
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadAll()}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#334155] hover:border-[#2563EB] hover:text-[#2563EB] disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Làm mới
          </button>
          <Link
            href="/dashboard"
            className="inline-flex h-10 items-center rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#2563EB] hover:bg-[#EFF6FF]"
          >
            Về lớp học
          </Link>
        </div>
      </div>

      {toast ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-900">
          <span>{toast.message}</span>
          {toast.teacherId && toast.auditId ? (
            <button
              type="button"
              disabled={undoBusy}
              onClick={() => void handleUndoFromToast(toast.teacherId!, toast.auditId!)}
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-60"
            >
              <Undo2 className="h-3.5 w-3.5" /> {undoBusy ? "Đang hoàn tác..." : "Hoàn tác"}
            </button>
          ) : null}
        </div>
      ) : null}

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-[#B91C1C]">
          {error}
        </div>
      ) : null}

      <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Tổng giáo viên" value={String(summary.total)} />
        <Stat label="Đang dùng thử" value={String(summary.trial)} tone="blue" />
        <Stat label="Plus / Pro còn hạn" value={`${summary.plus} / ${summary.pro}`} tone="emerald" />
        <Stat label="Sắp hết hạn" value={String(summary.expiring)} tone="amber" />
        <Stat
          label="Hết hạn / Khóa"
          value={`${summary.expired} / ${summary.suspended}`}
          tone="red"
        />
        <Stat
          label="Doanh thu tháng"
          value={formatVnd(summary.monthRevenue)}
          sub={`Năm nay: ${formatVnd(summary.yearRevenue)}`}
          tone="blue"
        />
      </section>

      <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-white p-1">
        <button
          type="button"
          onClick={() => setTab("teachers")}
          className={`h-9 cursor-pointer rounded-lg px-4 text-xs font-semibold transition ${
            tab === "teachers"
              ? "bg-[#2563EB] text-white"
              : "text-[#475569] hover:text-[#0F172A]"
          }`}
        >
          Giáo viên &amp; Gói ({teachers.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("revenue")}
          className={`h-9 cursor-pointer rounded-lg px-4 text-xs font-semibold transition ${
            tab === "revenue"
              ? "bg-[#2563EB] text-white"
              : "text-[#475569] hover:text-[#0F172A]"
          }`}
        >
          Doanh thu &amp; Phiếu thu ({payments.length})
        </button>
      </div>

      {tab === "teachers" ? (
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-3 sm:p-4">
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm tên, email, SĐT Zalo, môn dạy..."
                className="h-11 w-full rounded-xl border border-[#E2E8F0] bg-white pl-9 pr-3 text-base outline-none focus:border-[#2563EB] sm:h-10 sm:text-sm"
              />
            </div>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortId)}
              aria-label="Sắp xếp"
              className="h-11 rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm outline-none focus:border-[#2563EB] sm:h-10"
            >
              <option value="expiring_first">Sắp hết hạn trước</option>
              <option value="newest">Mới đăng ký</option>
              <option value="students_desc">Nhiều học sinh nhất</option>
            </select>
          </div>

          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`h-9 cursor-pointer rounded-lg px-3 text-xs font-semibold ${
                  filter === item.id
                    ? "bg-[#EFF6FF] text-[#2563EB]"
                    : "border border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#F8FAFC]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="mt-3 space-y-2.5 md:hidden">
            {listedTeachers.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#64748B]">
                Chưa có giáo viên khớp bộ lọc.
              </p>
            ) : null}
            {listedTeachers.map(({ teacher, meta }) => (
              <article key={teacher.id} className="rounded-xl border border-[#E2E8F0] p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#0F172A]">{teacher.name}</p>
                    <p className="truncate text-xs text-[#64748B]">
                      {teacher.phone || "Chưa có SĐT"} {teacher.subject ? `· ${teacher.subject}` : ""}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                  >
                    {meta.label}
                  </span>
                </div>

                <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs text-[#334155]">
                  <div>
                    <span className="text-[#64748B]">Gói:</span>{" "}
                    <span className="font-semibold">{planShortBadge(teacher.planTier)}</span>
                  </div>
                  <div className="text-right tabular-nums">
                    {teacher.classCount} lớp · {teacher.studentCount} HS
                  </div>
                  <div>
                    <span className="text-[#64748B]">Hết hạn:</span>{" "}
                    <span className="tabular-nums font-medium">{formatVnDay(meta.endIso)}</span>
                  </div>
                  <div
                    className={`text-right font-semibold tabular-nums ${
                      meta.status === "expired"
                        ? "text-[#B91C1C]"
                        : meta.status === "expiring_soon" || meta.status === "trial_expiring"
                          ? "text-amber-700"
                          : "text-[#0F172A]"
                    }`}
                  >
                    {meta.daysText}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedTeacherId(teacher.id)}
                  className="mt-3 flex h-10 w-full cursor-pointer items-center justify-center gap-1 rounded-xl bg-[#EFF6FF] text-xs font-semibold text-[#2563EB]"
                >
                  Quản lý &amp; thu tiền <ChevronRight className="h-4 w-4" />
                </button>
              </article>
            ))}
          </div>

          <div className="mt-3 hidden overflow-x-auto md:block">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead className="border-b border-[#E2E8F0] text-xs text-[#64748B]">
                <tr>
                  <th className="px-2.5 py-2.5 font-semibold">Giáo viên</th>
                  <th className="px-2.5 py-2.5 font-semibold">Liên hệ</th>
                  <th className="px-2.5 py-2.5 font-semibold">Gói &amp; Tình trạng</th>
                  <th className="px-2.5 py-2.5 font-semibold">Hết hạn / Số ngày</th>
                  <th className="px-2.5 py-2.5 font-semibold">Lớp / HS</th>
                  <th className="px-2.5 py-2.5 text-right font-semibold">Đã thu</th>
                  <th className="px-2.5 py-2.5 text-right font-semibold">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {listedTeachers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-2 py-8 text-center text-sm text-[#64748B]">
                      Chưa có giáo viên khớp bộ lọc.
                    </td>
                  </tr>
                ) : null}
                {listedTeachers.map(({ teacher, meta }) => (
                  <tr key={teacher.id} className="border-b border-[#F1F5F9] hover:bg-[#F8FAFC]/80">
                    <td className="px-2.5 py-3 align-middle">
                      <p className="font-semibold text-[#0F172A]">{teacher.name}</p>
                      <p className="text-xs text-[#64748B]">
                        {teacher.subject || "Chưa rõ môn"}
                        {teacher.adminNote ? ` · ${teacher.adminNote.slice(0, 32)}` : ""}
                      </p>
                    </td>
                    <td className="px-2.5 py-3 align-middle text-xs text-[#334155]">
                      <p className="tabular-nums font-medium">{teacher.phone || "—"}</p>
                      <p className="text-[#64748B]">{teacher.email || "—"}</p>
                    </td>
                    <td className="px-2.5 py-3 align-middle">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-[#F1F5F9] px-2 py-0.5 text-xs font-semibold text-[#0F172A]">
                          {planShortBadge(teacher.planTier)}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                      </div>
                    </td>
                    <td className="px-2.5 py-3 align-middle text-xs">
                      <p className="font-medium tabular-nums text-[#0F172A]">
                        {formatVnDay(meta.endIso)}
                      </p>
                      <p
                        className={`font-semibold tabular-nums ${
                          meta.status === "expired"
                            ? "text-[#B91C1C]"
                            : meta.status === "expiring_soon" || meta.status === "trial_expiring"
                              ? "text-amber-700"
                              : "text-[#64748B]"
                        }`}
                      >
                        {meta.daysText}
                      </p>
                    </td>
                    <td className="px-2.5 py-3 align-middle text-xs tabular-nums text-[#334155]">
                      {teacher.classCount} lớp · {teacher.studentCount} HS
                    </td>
                    <td className="px-2.5 py-3 text-right align-middle text-xs font-semibold tabular-nums text-[#0F172A]">
                      {teacher.totalPaidVnd ? formatVnd(teacher.totalPaidVnd) : "—"}
                    </td>
                    <td className="px-2.5 py-3 text-right align-middle">
                      <button
                        type="button"
                        onClick={() => setSelectedTeacherId(teacher.id)}
                        className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#0F172A] hover:border-[#2563EB] hover:text-[#2563EB]"
                      >
                        Thu tiền <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
                aria-label="Chọn năm"
                className="h-10 rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm"
              >
                <option value="all">Mọi năm</option>
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    Năm {y}
                  </option>
                ))}
              </select>
              <select
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                aria-label="Chọn tháng"
                className="h-10 rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm"
              >
                <option value="all">Cả năm</option>
                {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
                  <option key={m} value={String(m)}>
                    Tháng {m}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
              >
                <Download className="h-3.5 w-3.5" /> Xuất CSV
              </button>
              <button
                type="button"
                onClick={() => setShowManualPay(true)}
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-[#2563EB] px-3 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
              >
                <Plus className="h-3.5 w-3.5" /> Tạo phiếu lẻ
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <Stat label="Thực thu kỳ lọc" value={formatVnd(paymentSummary.total)} tone="blue" />
            <Stat label="Mới / Nâng cấp" value={String(paymentSummary.firstYearCount)} tone="emerald" />
            <Stat label="Gia hạn" value={String(paymentSummary.renewalCount)} />
            <Stat label="Phiếu đã hủy" value={String(paymentSummary.voidedCount)} tone="red" />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-xs">
              <thead className="border-b border-[#E2E8F0] text-[#64748B]">
                <tr>
                  <th className="px-2 py-2.5 font-semibold">Mã phiếu</th>
                  <th className="px-2 py-2.5 font-semibold">Ngày thu</th>
                  <th className="px-2 py-2.5 font-semibold">Giáo viên</th>
                  <th className="px-2 py-2.5 font-semibold">Gói &amp; Thời hạn</th>
                  <th className="px-2 py-2.5 font-semibold">Hình thức</th>
                  <th className="px-2 py-2.5 text-right font-semibold">Số tiền</th>
                  <th className="px-2 py-2.5 text-right font-semibold">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredPayments.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-2 py-8 text-center text-sm text-[#64748B]">
                      Chưa có khoản thu nào trong kỳ này.
                    </td>
                  </tr>
                ) : null}
                {filteredPayments.map((pay) => (
                  <tr
                    key={pay.id}
                    className={`border-b border-[#F1F5F9] ${
                      pay.status === "voided" ? "opacity-55 line-through" : ""
                    }`}
                  >
                    <td className="px-2 py-2.5 font-semibold text-[#0F172A]">
                      {pay.receiptCode}
                    </td>
                    <td className="px-2 py-2.5 tabular-nums text-[#475569]">
                      {formatVnDateTime(pay.paidAt)}
                    </td>
                    <td className="px-2 py-2.5">
                      <p className="font-semibold text-[#0F172A]">
                        {pay.customerSnapshot?.name || pay.teacherName || "—"}
                      </p>
                      <p className="text-[#64748B]">
                        {pay.customerSnapshot?.phone || pay.teacherPhone || ""}
                      </p>
                    </td>
                    <td className="px-2 py-2.5">
                      <p className="font-medium text-[#0F172A]">{planShortBadge(pay.planTier)}</p>
                      <p className="tabular-nums text-[#64748B]">
                        {formatVnDay(pay.periodStart)} → {formatVnDay(pay.periodEnd)}
                      </p>
                    </td>
                    <td className="px-2 py-2.5 text-[#334155]">
                      {paymentMethodLabel(pay.paymentMethod)}
                      {pay.transferRef ? ` · ${pay.transferRef}` : ""}
                    </td>
                    <td className="px-2 py-2.5 text-right font-bold tabular-nums text-[#0F172A]">
                      {formatVnd(pay.amountVnd)}
                    </td>
                    <td className="px-2 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setEditingPayment(pay)}
                          className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2 font-semibold text-[#334155] hover:bg-[#F8FAFC]"
                        >
                          <Pencil className="h-3 w-3" /> Sửa
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveReceipt(pay)}
                          className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2 font-semibold text-[#2563EB] hover:bg-[#EFF6FF]"
                        >
                          <FileText className="h-3.5 w-3.5" /> Xuất
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {selectedTeacher ? (
        <TeacherDrawer
          key={selectedTeacher.id}
          teacher={selectedTeacher}
          onClose={() => setSelectedTeacherId(null)}
          onChanged={async (nextToast, createdReceipt) => {
            await loadAll();
            flashToast(nextToast);
            if (createdReceipt) setActiveReceipt(createdReceipt);
          }}
          onOpenReceipt={(pay) => setActiveReceipt(pay)}
          onEditPayment={(pay) => setEditingPayment(pay)}
        />
      ) : null}

      {editingPayment ? (
        <PaymentEditModal
          key={editingPayment.id}
          payment={editingPayment}
          onClose={() => setEditingPayment(null)}
          onSaved={async (msg) => {
            setEditingPayment(null);
            await loadAll();
            flashToast({ message: msg });
          }}
        />
      ) : null}

      {showManualPay ? (
        <ManualPaymentModal
          teachers={teachers}
          onClose={() => setShowManualPay(false)}
          onCreated={async (pay) => {
            setShowManualPay(false);
            await loadAll();
            flashToast({ message: `Đã tạo phiếu ${pay.receiptCode}` });
            setActiveReceipt(pay);
          }}
        />
      ) : null}

      {activeReceipt ? (
        <ServiceConfirmationModal
          payment={activeReceipt}
          onClose={() => setActiveReceipt(null)}
          onSavedIssuer={async (paymentId, issuer) => {
            const res = await fetch(`/api/admin/payments/${paymentId}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ issuerSnapshot: issuer }),
            });
            if (!res.ok) throw new Error("Lỗi lưu");
            await loadAll();
          }}
        />
      ) : null}
    </main>
  );
}

function Stat({
  label,
  value,
  sub,
  tone = "default",
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "default" | "blue" | "emerald" | "amber" | "red";
}) {
  const toneClass =
    tone === "blue"
      ? "text-[#2563EB]"
      : tone === "emerald"
        ? "text-emerald-700"
        : tone === "amber"
          ? "text-amber-700"
          : tone === "red"
            ? "text-[#B91C1C]"
            : "text-[#0F172A]";
  return (
    <article className="rounded-2xl border border-[#E2E8F0] bg-white p-3.5">
      <p className="text-[11px] font-medium text-[#64748B]">{label}</p>
      <p className={`font-heading mt-1 text-lg font-extrabold tabular-nums sm:text-2xl ${toneClass}`}>
        {value}
      </p>
      {sub ? <p className="mt-0.5 text-[11px] tabular-nums text-[#64748B]">{sub}</p> : null}
    </article>
  );
}

function TeacherDrawer({
  teacher,
  onClose,
  onChanged,
  onOpenReceipt,
  onEditPayment,
}: {
  teacher: AdminTeacherRow;
  onClose: () => void;
  onChanged: (nextToast: ToastState, createdReceipt?: PaymentRecord | null) => Promise<void>;
  onOpenReceipt: (pay: PaymentRecord) => void;
  onEditPayment: (pay: PaymentRecord) => void;
}) {
  const meta = getTeacherStatus(teacher);
  const currentPlan = normalizePlanTier(teacher.planTier);
  const presets = useMemo(
    () => buildPresetsForTeacher(currentPlan, meta.status === "expired"),
    [currentPlan, meta.status],
  );
  const initialPreset = presets[0];

  const [drawerTab, setDrawerTab] = useState<DrawerTab>("billing");
  const [activePresetId, setActivePresetId] = useState(initialPreset.id);
  const [targetPlan, setTargetPlan] = useState<"plus_yearly" | "pro_yearly">(initialPreset.plan);
  const [cycle, setCycle] = useState<BillingCycle>(initialPreset.cycle);
  const [months, setMonths] = useState(initialPreset.months);
  const [stackFromCurrent, setStackFromCurrent] = useState(initialPreset.stackFromCurrent);
  const [keepExpiry, setKeepExpiry] = useState(initialPreset.keepExpiry);
  const [amountDigits, setAmountDigits] = useState(String(initialPreset.amount));
  const [note, setNote] = useState(initialPreset.note);

  const [showAdvanced, setShowAdvanced] = useState(false);
  const [recordPayment, setRecordPayment] = useState(true);
  const [method, setMethod] = useState<PaymentMethod>("bank_transfer");
  const [transferRef, setTransferRef] = useState("");
  const [paidDate, setPaidDate] = useState(() => toVnDateKey(new Date()));

  const [editingHeaderExpiry, setEditingHeaderExpiry] = useState(false);
  const [quickPlan, setQuickPlan] = useState<NormalizedPlan>(currentPlan);
  const [quickDate, setQuickDate] = useState(() => toVnDateKey(meta.endIso));

  const [customDate, setCustomDate] = useState(() => toVnDateKey(meta.endIso));
  const [adminNote, setAdminNote] = useState(teacher.adminNote ?? "");
  const [suspendReason, setSuspendReason] = useState(teacher.suspendedReason ?? "");
  const [confirmAction, setConfirmAction] = useState<null | "expire" | "suspend">(null);
  const [confirmVoidId, setConfirmVoidId] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [drawerError, setDrawerError] = useState("");
  const [drawerBanner, setDrawerBanner] = useState<{ text: string; auditId?: string } | null>(null);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [audits, setAudits] = useState<AuditLogEntry[]>([]);

  const loadHistory = useCallback(async () => {
    const res = await fetch(`/api/admin/teachers/${teacher.id}`);
    if (!res.ok) return;
    const body = (await res.json()) as {
      payments?: PaymentRecord[];
      audits?: AuditLogEntry[];
    };
    setPayments(body.payments ?? []);
    setAudits(body.audits ?? []);
  }, [teacher.id]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const undoneIds = useMemo(
    () =>
      new Set(
        audits
          .map((a) => (a.afterState?.undone_audit_id ? String(a.afterState.undone_audit_id) : ""))
          .filter(Boolean),
      ),
    [audits],
  );

  const previewPeriod = useMemo(() => {
    if (keepExpiry && meta.endIso) {
      return {
        periodStartIso: new Date().toISOString(),
        periodEndIso: meta.endIso,
      };
    }
    return computeNextPeriod({
      currentEndIso: meta.endIso,
      currentPlan: teacher.planTier,
      months,
      stackFromCurrent,
    });
  }, [keepExpiry, meta.endIso, teacher.planTier, months, stackFromCurrent]);

  const previewDays = getDaysRemaining(previewPeriod.periodEndIso);
  const farExpiryWarning = !keepExpiry && previewDays !== null && previewDays > 450;

  function applyPreset(preset: BillingPreset) {
    setActivePresetId(preset.id);
    setTargetPlan(preset.plan);
    setCycle(preset.cycle);
    setMonths(preset.months);
    setStackFromCurrent(preset.stackFromCurrent);
    setKeepExpiry(preset.keepExpiry);
    setAmountDigits(String(preset.amount));
    setNote(preset.note);
  }

  async function runAction(payload: Record<string, unknown>, openSlip = false) {
    setBusy(true);
    setDrawerError("");
    setDrawerBanner(null);
    try {
      const res = await fetch(`/api/admin/teachers/${teacher.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await res.json()) as {
        error?: string;
        summary?: string;
        payment?: PaymentRecord | null;
        auditId?: string | null;
      };
      if (!res.ok) {
        setDrawerError(body.error || "Chưa cập nhật được.");
        return;
      }
      setConfirmAction(null);
      setEditingHeaderExpiry(false);
      await loadHistory();
      const msg = body.summary || "Đã cập nhật.";
      setDrawerBanner({
        text: msg,
        auditId: body.auditId ?? undefined,
      });
      await onChanged(
        {
          message: msg,
          teacherId: teacher.id,
          auditId: body.auditId ?? undefined,
        },
        openSlip ? body.payment : null,
      );
    } catch {
      setDrawerError("Lỗi kết nối máy chủ.");
    } finally {
      setBusy(false);
    }
  }

  async function handleVoidPayment(paymentId: string, revertTenant: boolean) {
    setBusy(true);
    setDrawerError("");
    try {
      const res = await fetch(`/api/admin/payments/${paymentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "voided",
          revertTenant,
          voidReason: revertTenant ? "Hủy phiếu và hoàn tác hạn cũ" : "Hủy ghi nhận phiếu",
        }),
      });
      const body = (await res.json()) as { error?: string; revertedTenant?: boolean };
      if (!res.ok) {
        setDrawerError(body.error || "Chưa hủy được phiếu thu.");
        return;
      }
      setConfirmVoidId(null);
      await loadHistory();
      const msg = body.revertedTenant
        ? "Đã hủy phiếu và hoàn tác lại hạn cũ của giáo viên."
        : "Đã hủy ghi nhận phiếu thu.";
      setDrawerBanner({ text: msg });
      await onChanged({ message: msg });
    } finally {
      setBusy(false);
    }
  }

  function submitBilling(openSlip: boolean) {
    const actionName =
      cycle === "upgrade" && targetPlan === "pro_yearly"
        ? "upgrade_pro"
        : targetPlan === "pro_yearly"
          ? "activate_pro"
          : "activate_plus";
    void runAction(
      {
        action: actionName,
        months,
        billingCycle: cycle,
        stackFromCurrent,
        keepExpiry,
        recordPayment,
        amountVnd: cycle === "free" ? 0 : Number(amountDigits || 0),
        paymentMethod: method,
        transferRef,
        paidAt: paidDate,
        note,
      },
      recordPayment && openSlip,
    );
  }

  const finalAmount = cycle === "free" ? 0 : Number(amountDigits || 0);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0F172A]/40"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="flex h-full w-full max-w-lg flex-col bg-[#F8FAFC] shadow-xl">
        {/* Header gọn + sửa nhanh gói & hạn ngay tại chỗ */}
        <div className="border-b border-[#E2E8F0] bg-white px-4 py-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate font-heading text-lg font-bold text-[#0F172A]">
                  {teacher.name}
                </h2>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                >
                  {meta.label}
                </span>
              </div>
              <p className="mt-0.5 truncate text-xs text-[#64748B]">
                {teacher.phone || "Chưa có SĐT"} · {teacher.classCount} lớp · {teacher.studentCount} HS
              </p>
            </div>
            <button
              type="button"
              aria-label="Đóng"
              onClick={onClose}
              className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F8FAFC] px-3 py-1.5 text-xs">
            <p className="font-medium text-[#334155]">
              {planShortBadge(teacher.planTier)} · Hạn:{" "}
              <span className="font-bold tabular-nums text-[#0F172A]">
                {formatVnDay(meta.endIso)}
              </span>{" "}
              <span className="font-semibold text-[#2563EB]">({meta.daysText})</span>
            </p>
            <button
              type="button"
              onClick={() => {
                setQuickPlan(currentPlan);
                setQuickDate(toVnDateKey(meta.endIso));
                setEditingHeaderExpiry((v) => !v);
              }}
              className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2 text-[11px] font-semibold text-[#334155] hover:border-[#2563EB] hover:text-[#2563EB]"
            >
              <Pencil className="h-3 w-3" /> {editingHeaderExpiry ? "Đóng" : "Sửa"}
            </button>
          </div>

          {editingHeaderExpiry ? (
            <div className="mt-2 flex flex-wrap items-end gap-2 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-2.5 text-xs">
              <label className="min-w-[100px] flex-1 font-medium text-[#1E3A8A]">
                Gói
                <select
                  value={quickPlan}
                  onChange={(e) => setQuickPlan(e.target.value as NormalizedPlan)}
                  className="mt-1 h-9 w-full rounded-lg border border-[#BFDBFE] bg-white px-2 text-xs text-[#0F172A]"
                >
                  <option value="trial">Dùng thử</option>
                  <option value="plus_yearly">Plus</option>
                  <option value="pro_yearly">Pro</option>
                </select>
              </label>
              <label className="min-w-[135px] flex-1 font-medium text-[#1E3A8A]">
                Hết hạn mới
                <input
                  type="date"
                  value={quickDate}
                  onChange={(e) => setQuickDate(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-[#BFDBFE] bg-white px-2 text-xs text-[#0F172A]"
                />
              </label>
              <button
                type="button"
                disabled={busy || !quickDate}
                onClick={() =>
                  void runAction({
                    action: "set_plan_expiry",
                    planTier: quickPlan,
                    targetDate: quickDate,
                  })
                }
                className="h-9 cursor-pointer rounded-lg bg-[#2563EB] px-3 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
              >
                Lưu
              </button>
            </div>
          ) : null}

          {/* 3 tabs gọn gàng */}
          <div className="mt-3 grid grid-cols-3 gap-1 rounded-xl bg-[#F1F5F9] p-1 text-xs font-semibold">
            {(
              [
                { id: "billing", label: "Thu tiền" },
                { id: "history", label: `Phiếu (${payments.length})` },
                { id: "controls", label: "Ngày & Khóa" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setDrawerTab(t.id)}
                className={`h-8 cursor-pointer rounded-lg transition ${
                  drawerTab === t.id
                    ? "bg-white text-[#2563EB] shadow-sm"
                    : "text-[#475569] hover:text-[#0F172A]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Nội dung theo tab */}
        <div className="flex-1 space-y-3 overflow-y-auto p-3.5 sm:p-4">
          {drawerError ? (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-[#B91C1C]">
              {drawerError}
            </p>
          ) : null}

          {drawerBanner ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900">
              <span>{drawerBanner.text}</span>
              {drawerBanner.auditId ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void runAction({
                      action: "undo_audit",
                      auditId: drawerBanner.auditId,
                      voidLinkedPayment: true,
                    })
                  }
                  className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                >
                  <Undo2 className="h-3 w-3" /> Hoàn tác
                </button>
              ) : null}
            </div>
          ) : null}

          {drawerTab === "billing" ? (
            <div className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-3.5">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                  Chọn nhanh
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {presets.map((preset) => {
                    const selected = activePresetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyPreset(preset)}
                        className={`cursor-pointer rounded-xl border px-3 py-2 text-left transition ${
                          selected
                            ? "border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]"
                            : "border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#94A3B8]"
                        }`}
                      >
                        <p className="text-xs font-bold">{preset.label}</p>
                        <p className="mt-0.5 text-[11px] opacity-80">{preset.sub}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Tóm tắt ngắn trước khi lưu */}
              <div
                className={`rounded-xl border px-3 py-2 text-xs ${
                  farExpiryWarning
                    ? "border-amber-200 bg-amber-50 text-amber-900"
                    : "border-[#E2E8F0] bg-[#F8FAFC] text-[#334155]"
                }`}
              >
                <p>
                  Lưu thành:{" "}
                  <span className="font-bold text-[#0F172A]">
                    {targetPlan === "pro_yearly" ? "Pro" : "Plus"}
                  </span>{" "}
                  · Hạn mới:{" "}
                  <span className="font-bold tabular-nums text-[#0F172A]">
                    {formatVnDay(previewPeriod.periodEndIso)}
                  </span>
                  {keepExpiry ? " (giữ hạn cũ)" : ""}
                </p>
                {farExpiryWarning ? (
                  <p className="mt-1 text-[11px] font-medium">
                    Hạn mới cách hôm nay hơn 15 tháng — mở &ldquo;Tùy chọn thêm&rdquo; bỏ cộng dồn nếu không muốn cộng nối.
                  </p>
                ) : null}
              </div>

              {/* Ô tiền có dấu chấm + đọc chữ */}
              <div className="space-y-2.5 text-xs">
                <label className="block font-medium text-[#475569]">
                  Số tiền thực thu (VNĐ)
                  <MoneyInput
                    valueDigits={amountDigits}
                    disabled={cycle === "free" || !recordPayment}
                    onChangeDigits={(digits) => {
                      setActivePresetId("custom");
                      setAmountDigits(digits);
                    }}
                  />
                </label>

                <label className="block font-medium text-[#475569]">
                  Ghi chú hiển thị trên phiếu (không bắt buộc)
                  <input
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="VD: Đã nhận CK qua MB"
                    className="mt-1 h-11 w-full rounded-xl border border-[#E2E8F0] px-3 text-base text-[#0F172A] outline-none focus:border-[#2563EB] sm:h-10 sm:text-sm"
                  />
                </label>
              </div>

              {/* Tùy chọn nâng cao ẩn mặc định */}
              <div className="border-t border-[#F1F5F9] pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdvanced((v) => !v)}
                  className="inline-flex h-8 cursor-pointer items-center gap-1 text-xs font-semibold text-[#475569] hover:text-[#2563EB]"
                >
                  {showAdvanced ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                  Tùy chọn thêm (số tháng, CK/tiền mặt, cộng dồn)
                </button>

                {showAdvanced ? (
                  <div className="mt-2.5 space-y-2.5 rounded-xl bg-[#F8FAFC] p-3 text-xs">
                    <div className="grid grid-cols-2 gap-2">
                      <label className="font-medium text-[#475569]">
                        Gói
                        <select
                          value={targetPlan}
                          onChange={(e) => {
                            const nextPlan = e.target.value as "plus_yearly" | "pro_yearly";
                            setActivePresetId("custom");
                            setTargetPlan(nextPlan);
                            if (cycle !== "custom" && cycle !== "upgrade" && cycle !== "free") {
                              setAmountDigits(String(defaultAmountForPlan(nextPlan, cycle, months)));
                            }
                          }}
                          className="mt-1 h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-2 text-xs"
                        >
                          <option value="plus_yearly">Plus</option>
                          <option value="pro_yearly">Pro</option>
                        </select>
                      </label>
                      <label className="font-medium text-[#475569]">
                        Loại phiếu
                        <select
                          value={cycle}
                          onChange={(e) => {
                            const nextCycle = e.target.value as BillingCycle;
                            setActivePresetId("custom");
                            setCycle(nextCycle);
                            if (nextCycle === "free") setAmountDigits("0");
                            else if (nextCycle === "upgrade") {
                              setAmountDigits(keepExpiry ? "700000" : "2000000");
                            } else if (nextCycle !== "custom") {
                              setAmountDigits(String(defaultAmountForPlan(targetPlan, nextCycle, months)));
                            }
                          }}
                          className="mt-1 h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-2 text-xs"
                        >
                          <option value="first_year">Năm đầu</option>
                          <option value="renewal">Gia hạn</option>
                          <option value="upgrade">Nâng cấp Plus → Pro</option>
                          <option value="custom">Tùy chỉnh</option>
                          <option value="free">Tặng / Hỗ trợ (0đ)</option>
                        </select>
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <label className="font-medium text-[#475569]">
                        Số tháng
                        <input
                          type="number"
                          min={1}
                          max={60}
                          disabled={keepExpiry}
                          value={months}
                          onChange={(e) => {
                            setActivePresetId("custom");
                            setMonths(Math.max(1, Number(e.target.value) || 1));
                          }}
                          className="mt-1 h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs tabular-nums disabled:bg-[#F1F5F9]"
                        />
                      </label>
                      <label className="font-medium text-[#475569]">
                        Ngày thu
                        <input
                          type="date"
                          value={paidDate}
                          onChange={(e) => setPaidDate(e.target.value)}
                          className="mt-1 h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-2 text-xs"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <label className="font-medium text-[#475569]">
                        Hình thức
                        <select
                          value={method}
                          onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                          className="mt-1 h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-2 text-xs"
                        >
                          <option value="bank_transfer">Chuyển khoản</option>
                          <option value="cash">Tiền mặt</option>
                          <option value="other">Khác</option>
                        </select>
                      </label>
                      <label className="font-medium text-[#475569]">
                        Mã GD ngân hàng
                        <input
                          value={transferRef}
                          onChange={(e) => setTransferRef(e.target.value)}
                          placeholder="FT26..."
                          className="mt-1 h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs"
                        />
                      </label>
                    </div>

                    <div className="space-y-1.5 pt-1">
                      <label className="flex cursor-pointer items-center gap-2 text-[#334155]">
                        <input
                          type="checkbox"
                          checked={keepExpiry}
                          onChange={(e) => {
                            setKeepExpiry(e.target.checked);
                            if (e.target.checked) setStackFromCurrent(false);
                          }}
                          className="h-4 w-4 rounded accent-[#2563EB]"
                        />
                        Giữ nguyên ngày hết hạn cũ (thu chênh lệch)
                      </label>
                      <label className="flex cursor-pointer items-center gap-2 text-[#334155]">
                        <input
                          type="checkbox"
                          disabled={keepExpiry}
                          checked={stackFromCurrent}
                          onChange={(e) => setStackFromCurrent(e.target.checked)}
                          className="h-4 w-4 rounded accent-[#2563EB]"
                        />
                        Cộng dồn nối tiếp từ hạn cũ
                      </label>
                      <label className="flex cursor-pointer items-center gap-2 text-[#334155]">
                        <input
                          type="checkbox"
                          checked={recordPayment}
                          onChange={(e) => setRecordPayment(e.target.checked)}
                          className="h-4 w-4 rounded accent-[#2563EB]"
                        />
                        Ghi vào sổ doanh thu &amp; tạo phiếu xác nhận
                      </label>
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => submitBilling(true)}
                  className="h-11 flex-1 cursor-pointer rounded-xl bg-[#2563EB] px-3 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
                >
                  {busy
                    ? "Đang lưu..."
                    : recordPayment
                      ? `Lưu & xuất phiếu (${formatVnd(finalAmount)})`
                      : "Lưu đổi gói"}
                </button>
                {recordPayment ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => submitBilling(false)}
                    className="h-11 shrink-0 cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC] disabled:opacity-60"
                  >
                    Chỉ lưu
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}

          {drawerTab === "history" ? (
            <div className="space-y-3">
              <div className="rounded-2xl border border-[#E2E8F0] bg-white p-3.5 text-xs">
                <p className="font-heading text-sm font-bold text-[#0F172A]">
                  Phiếu thu ({payments.length})
                </p>
                {payments.length === 0 ? (
                  <p className="mt-2 text-[#64748B]">Chưa có phiếu thu nào.</p>
                ) : (
                  <div className="mt-2 space-y-2">
                    {payments.map((pay) => (
                      <div
                        key={pay.id}
                        className={`rounded-xl border border-[#E2E8F0] p-2.5 ${
                          pay.status === "voided" ? "bg-[#F8FAFC] opacity-60" : ""
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-semibold text-[#0F172A]">
                              {pay.receiptCode} · {planShortBadge(pay.planTier)}
                            </p>
                            <p className="tabular-nums text-[#64748B]">
                              {formatVnDay(pay.paidAt)}
                              {pay.periodEnd ? ` · Hạn ${formatVnDay(pay.periodEnd)}` : ""}
                            </p>
                          </div>
                          <p className="font-bold tabular-nums text-[#0F172A]">
                            {formatVnd(pay.amountVnd)}
                          </p>
                        </div>

                        {confirmVoidId === pay.id ? (
                          <div className="mt-2 space-y-1.5 rounded-lg border border-red-200 bg-red-50 p-2">
                            <p className="font-medium text-[#B91C1C]">
                              Bạn muốn hủy phiếu {pay.receiptCode}?
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleVoidPayment(pay.id, true)}
                                className="h-8 cursor-pointer rounded-lg bg-[#B91C1C] px-2.5 text-[11px] font-semibold text-white"
                              >
                                Hủy &amp; hoàn tác hạn cũ
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleVoidPayment(pay.id, false)}
                                className="h-8 cursor-pointer rounded-lg border border-red-300 bg-white px-2.5 text-[11px] font-semibold text-[#B91C1C]"
                              >
                                Chỉ hủy phiếu
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmVoidId(null)}
                                className="h-8 cursor-pointer rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-[11px] font-semibold text-[#334155]"
                              >
                                Đóng
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() => onOpenReceipt(pay)}
                              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg bg-[#EFF6FF] px-2.5 font-semibold text-[#2563EB]"
                            >
                              <FileText className="h-3.5 w-3.5" /> Xuất phiếu
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditPayment(pay)}
                              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[#E2E8F0] px-2.5 font-semibold text-[#334155] hover:bg-[#F8FAFC]"
                            >
                              <Pencil className="h-3 w-3" /> Sửa
                            </button>
                            {pay.status === "confirmed" ? (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => setConfirmVoidId(pay.id)}
                                className="h-8 cursor-pointer rounded-lg border border-[#E2E8F0] px-2.5 font-semibold text-[#B91C1C]"
                              >
                                Hủy
                              </button>
                            ) : (
                              <span className="inline-flex h-8 items-center text-[#B91C1C]">
                                Đã hủy
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-[#E2E8F0] bg-white p-3.5 text-xs">
                <p className="font-heading text-sm font-bold text-[#0F172A]">
                  Lịch sử thay đổi ({audits.length})
                </p>
                {audits.length === 0 ? (
                  <p className="mt-2 text-[#64748B]">Chưa có thao tác nào.</p>
                ) : (
                  <ul className="mt-2 space-y-2.5">
                    {audits.map((log) => {
                      const canUndo =
                        log.action !== "undo_audit" &&
                        "plan_tier" in (log.beforeState ?? {}) &&
                        !undoneIds.has(log.id);
                      return (
                        <li key={log.id} className="flex items-start justify-between gap-2 border-l-2 border-[#CBD5E1] pl-2.5">
                          <div className="min-w-0">
                            <p className="font-medium text-[#0F172A]">{log.summary}</p>
                            <p className="text-[11px] text-[#64748B]">
                              {formatVnDateTime(log.createdAt)}
                              {log.actorEmail ? ` · ${log.actorEmail}` : ""}
                            </p>
                          </div>
                          {canUndo ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void runAction({
                                  action: "undo_audit",
                                  auditId: log.id,
                                  voidLinkedPayment: true,
                                })
                              }
                              className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2 text-[11px] font-semibold text-[#334155] hover:border-[#2563EB] hover:text-[#2563EB]"
                            >
                              <Undo2 className="h-3 w-3" /> Hoàn tác
                            </button>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          ) : null}

          {drawerTab === "controls" ? (
            <div className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-3.5 text-xs">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                  Cộng ngày nhanh
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[7, 30, 90].map((d) => (
                    <button
                      key={d}
                      type="button"
                      disabled={busy}
                      onClick={() => void runAction({ action: "add_days", days: d })}
                      className="h-9 cursor-pointer rounded-lg border border-[#E2E8F0] px-3 font-semibold text-[#0F172A] hover:border-[#2563EB] hover:text-[#2563EB]"
                    >
                      +{d} ngày
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void runAction({ action: "trial", days: 30 })}
                    className="h-9 cursor-pointer rounded-lg border border-[#E2E8F0] px-3 font-semibold text-[#0F172A] hover:border-[#2563EB] hover:text-[#2563EB]"
                  >
                    +30 ngày dùng thử
                  </button>
                </div>
              </div>

              <div className="flex items-end gap-2 border-t border-[#F1F5F9] pt-3">
                <label className="flex-1 font-medium text-[#475569]">
                  Đặt ngày hết hạn cụ thể
                  <input
                    type="date"
                    value={customDate}
                    onChange={(e) => setCustomDate(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-[#E2E8F0] px-3 text-sm"
                  />
                </label>
                <button
                  type="button"
                  disabled={busy || !customDate}
                  onClick={() => void runAction({ action: "set_expiry", targetDate: customDate })}
                  className="inline-flex h-10 cursor-pointer items-center gap-1 rounded-xl border border-[#E2E8F0] px-3 font-semibold text-[#0F172A] hover:border-[#2563EB] hover:text-[#2563EB]"
                >
                  <Calendar className="h-3.5 w-3.5" /> Áp dụng
                </button>
              </div>

              <div className="flex flex-wrap gap-2 border-t border-[#F1F5F9] pt-3">
                {teacher.isSuspended ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void runAction({ action: "resume" })}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 font-semibold text-emerald-700"
                  >
                    <Unlock className="h-3.5 w-3.5" /> Mở khóa tài khoản
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmAction("suspend")}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#E2E8F0] px-3 font-semibold text-[#334155] hover:bg-[#F8FAFC]"
                  >
                    <Lock className="h-3.5 w-3.5" /> Tạm khóa
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmAction("expire")}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-red-200 px-3 font-semibold text-[#B91C1C] hover:bg-red-50"
                >
                  <AlertTriangle className="h-3.5 w-3.5" /> Đưa về hết hạn
                </button>
              </div>

              {confirmAction ? (
                <div className="space-y-2 rounded-xl border border-red-200 bg-red-50 p-3">
                  <p className="font-semibold text-[#B91C1C]">
                    {confirmAction === "expire"
                      ? "Xác nhận đưa tài khoản này về hết hạn ngay?"
                      : "Xác nhận tạm khóa tài khoản này? (dữ liệu lớp học vẫn được giữ)"}
                  </p>
                  {confirmAction === "suspend" ? (
                    <input
                      value={suspendReason}
                      onChange={(e) => setSuspendReason(e.target.value)}
                      placeholder="Lý do tạm khóa (không bắt buộc)"
                      className="h-9 w-full rounded-lg border border-red-200 bg-white px-2.5 text-xs"
                    />
                  ) : null}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void runAction(
                          confirmAction === "expire"
                            ? { action: "expire" }
                            : { action: "suspend", reason: suspendReason },
                        )
                      }
                      className="h-9 cursor-pointer rounded-lg bg-[#B91C1C] px-3 font-semibold text-white"
                    >
                      Xác nhận
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmAction(null)}
                      className="h-9 cursor-pointer rounded-lg border border-[#E2E8F0] bg-white px-3 font-semibold text-[#334155]"
                    >
                      Hủy
                    </button>
                  </div>
                </div>
              ) : null}

              <div className="border-t border-[#F1F5F9] pt-3">
                <label className="font-medium text-[#475569]">
                  Ghi chú nội bộ (giáo viên không thấy)
                  <textarea
                    rows={3}
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    placeholder="VD: Hẹn chuyển khoản đầu tháng 1..."
                    className="mt-1 w-full rounded-xl border border-[#E2E8F0] p-2.5 text-xs outline-none focus:border-[#2563EB]"
                  />
                </label>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runAction({ action: "update_note", adminNote })}
                  className="mt-1.5 h-9 cursor-pointer rounded-lg border border-[#E2E8F0] px-3 font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
                >
                  Lưu ghi chú
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </aside>
    </div>
  );
}

function PaymentEditModal({
  payment,
  onClose,
  onSaved,
}: {
  payment: PaymentRecord;
  onClose: () => void;
  onSaved: (msg: string) => Promise<void>;
}) {
  const initialPaidDate = toVnDateKey(payment.paidAt);
  const [planTier, setPlanTier] = useState<NormalizedPlan>(normalizePlanTier(payment.planTier));
  const [cycle, setCycle] = useState<BillingCycle>(payment.billingCycle);
  const [amountDigits, setAmountDigits] = useState(String(Math.round(payment.amountVnd)));
  const [method, setMethod] = useState<PaymentMethod>(payment.paymentMethod);
  const [transferRef, setTransferRef] = useState(payment.transferRef ?? "");
  const [paidDate, setPaidDate] = useState(initialPaidDate);
  const [periodStart, setPeriodStart] = useState(toVnDateKey(payment.periodStart));
  const [periodEnd, setPeriodEnd] = useState(toVnDateKey(payment.periodEnd));
  const [note, setNote] = useState(payment.note ?? "");
  const [syncTenant, setSyncTenant] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const payload: Record<string, unknown> = {
        planTier,
        billingCycle: cycle,
        amountVnd: cycle === "free" ? 0 : Number(amountDigits || 0),
        paymentMethod: method,
        transferRef,
        periodStart,
        periodEnd,
        note,
        syncTenant,
      };
      if (paidDate && paidDate !== initialPaidDate) {
        payload.paidAt = paidDate;
      }

      const res = await fetch(`/api/admin/payments/${payment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await res.json()) as { error?: string; syncedTenant?: boolean };
      if (!res.ok) {
        setErr(body.error || "Chưa lưu được thay đổi.");
        return;
      }
      await onSaved(
        body.syncedTenant
          ? `Đã sửa phiếu ${payment.receiptCode} và cập nhật lại hạn giáo viên.`
          : `Đã sửa phiếu ${payment.receiptCode}.`,
      );
    } catch {
      setErr("Lỗi kết nối máy chủ.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[65] flex items-end justify-center bg-[#0F172A]/45 p-3 sm:items-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={(e) => void handleSave(e)}
        className="max-h-[92dvh] w-full max-w-md space-y-3 overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-4 text-xs"
      >
        <div className="flex items-center justify-between">
          <div>
            <p className="font-heading text-base font-bold text-[#0F172A]">
              Sửa phiếu {payment.receiptCode}
            </p>
            <p className="text-[11px] text-[#64748B]">
              {payment.customerSnapshot?.name || payment.teacherName || ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-9 w-9 cursor-pointer place-items-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="font-medium text-[#475569]">
            Gói
            <select
              value={planTier}
              onChange={(e) => setPlanTier(e.target.value as NormalizedPlan)}
              className="mt-1 h-10 w-full rounded-xl border border-[#E2E8F0] bg-white px-2.5 text-sm"
            >
              <option value="plus_yearly">Plus</option>
              <option value="pro_yearly">Pro</option>
              <option value="trial">Dùng thử</option>
            </select>
          </label>
          <label className="font-medium text-[#475569]">
            Loại
            <select
              value={cycle}
              onChange={(e) => {
                const next = e.target.value as BillingCycle;
                setCycle(next);
                if (next === "free") setAmountDigits("0");
              }}
              className="mt-1 h-10 w-full rounded-xl border border-[#E2E8F0] bg-white px-2.5 text-sm"
            >
              <option value="first_year">Năm đầu</option>
              <option value="renewal">Gia hạn</option>
              <option value="upgrade">Nâng cấp Plus → Pro</option>
              <option value="custom">Tùy chỉnh</option>
              <option value="free">Miễn phí (0đ)</option>
            </select>
          </label>
        </div>

        <label className="block font-medium text-[#475569]">
          Số tiền thực thu (VNĐ)
          <MoneyInput
            valueDigits={amountDigits}
            disabled={cycle === "free"}
            onChangeDigits={setAmountDigits}
          />
        </label>

        <div className="grid grid-cols-2 gap-2">
          <label className="font-medium text-[#475569]">
            Ngày thu
            <input
              type="date"
              value={paidDate}
              onChange={(e) => setPaidDate(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-[#E2E8F0] px-2.5 text-sm"
            />
          </label>
          <label className="font-medium text-[#475569]">
            Hình thức
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as PaymentMethod)}
              className="mt-1 h-10 w-full rounded-xl border border-[#E2E8F0] bg-white px-2.5 text-sm"
            >
              <option value="bank_transfer">Chuyển khoản</option>
              <option value="cash">Tiền mặt</option>
              <option value="other">Khác</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="font-medium text-[#475569]">
            Từ ngày
            <input
              type="date"
              value={periodStart}
              onChange={(e) => setPeriodStart(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-[#E2E8F0] px-2.5 text-sm"
            />
          </label>
          <label className="font-medium text-[#475569]">
            Đến ngày
            <input
              type="date"
              value={periodEnd}
              onChange={(e) => setPeriodEnd(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-[#E2E8F0] px-2.5 text-sm"
            />
          </label>
        </div>

        <label className="block font-medium text-[#475569]">
          Mã giao dịch CK
          <input
            value={transferRef}
            onChange={(e) => setTransferRef(e.target.value)}
            className="mt-1 h-10 w-full rounded-xl border border-[#E2E8F0] px-3 text-sm"
          />
        </label>

        <label className="block font-medium text-[#475569]">
          Ghi chú phiếu
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="mt-1 h-10 w-full rounded-xl border border-[#E2E8F0] px-3 text-sm"
          />
        </label>

        {payment.status === "confirmed" ? (
          <label className="flex cursor-pointer items-center gap-2 rounded-xl bg-[#F8FAFC] p-2.5 text-[#334155]">
            <input
              type="checkbox"
              checked={syncTenant}
              onChange={(e) => setSyncTenant(e.target.checked)}
              className="h-4 w-4 rounded accent-[#2563EB]"
            />
            Cập nhật luôn gói &amp; ngày hết hạn trên tài khoản giáo viên theo phiếu này
          </label>
        ) : null}

        {err ? <p className="text-[#B91C1C]">{err}</p> : null}

        <div className="flex gap-2">
          <button
            type="submit"
            disabled={busy}
            className="h-11 flex-1 cursor-pointer rounded-xl bg-[#2563EB] text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
          >
            {busy ? "Đang lưu..." : "Lưu thay đổi"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-11 cursor-pointer rounded-xl border border-[#E2E8F0] px-4 text-sm font-semibold text-[#334155]"
          >
            Hủy
          </button>
        </div>
      </form>
    </div>
  );
}

function ManualPaymentModal({
  teachers,
  onClose,
  onCreated,
}: {
  teachers: AdminTeacherRow[];
  onClose: () => void;
  onCreated: (payment: PaymentRecord) => Promise<void>;
}) {
  const [tenantId, setTenantId] = useState(teachers[0]?.id ?? "");
  const [planTier, setPlanTier] = useState<"plus_yearly" | "pro_yearly">("pro_yearly");
  const [cycle, setCycle] = useState<BillingCycle>("first_year");
  const [amountDigits, setAmountDigits] = useState("5500000");
  const [method, setMethod] = useState<PaymentMethod>("bank_transfer");
  const [transferRef, setTransferRef] = useState("");
  const [periodStart, setPeriodStart] = useState(() => toVnDateKey(new Date()));
  const [periodEnd, setPeriodEnd] = useState(() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() + 1);
    return toVnDateKey(d);
  });
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!tenantId) {
      setErr("Vui lòng chọn giáo viên.");
      return;
    }
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/admin/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId,
          planTier,
          billingCycle: cycle,
          amountVnd: cycle === "free" ? 0 : Number(amountDigits || 0),
          paymentMethod: method,
          transferRef,
          periodStart,
          periodEnd,
          months: 12,
          note,
        }),
      });
      const body = (await res.json()) as { payment?: PaymentRecord; error?: string };
      if (!res.ok || !body.payment) {
        setErr(body.error || "Chưa tạo được phiếu.");
        return;
      }
      await onCreated(body.payment);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-[#0F172A]/40 p-3 sm:items-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="max-h-[92dvh] w-full max-w-md space-y-3 overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-4 text-xs"
      >
        <div className="flex items-center justify-between">
          <p className="font-heading text-base font-bold text-[#0F172A]">Tạo phiếu thu lẻ</p>
          <button
            type="button"
            onClick={onClose}
            className="grid h-9 w-9 cursor-pointer place-items-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <label className="block font-medium text-[#475569]">
          Giáo viên
          <select
            value={tenantId}
            onChange={(e) => setTenantId(e.target.value)}
            className="mt-1 h-10 w-full rounded-xl border border-[#E2E8F0] bg-white px-2.5 text-sm"
          >
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} {t.phone ? `· ${t.phone}` : ""}
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-2 gap-2">
          <label className="block font-medium text-[#475569]">
            Gói
            <select
              value={planTier}
              onChange={(e) => {
                const p = e.target.value as "plus_yearly" | "pro_yearly";
                setPlanTier(p);
                if (cycle !== "upgrade" && cycle !== "free") {
                  setAmountDigits(String(defaultAmountForPlan(p, cycle, 12)));
                }
              }}
              className="mt-1 h-10 w-full rounded-xl border border-[#E2E8F0] bg-white px-2.5 text-sm"
            >
              <option value="plus_yearly">Plus</option>
              <option value="pro_yearly">Pro</option>
            </select>
          </label>
          <label className="block font-medium text-[#475569]">
            Loại
            <select
              value={cycle}
              onChange={(e) => {
                const c = e.target.value as BillingCycle;
                setCycle(c);
                if (c === "free") setAmountDigits("0");
                else if (c === "upgrade") setAmountDigits("2000000");
                else setAmountDigits(String(defaultAmountForPlan(planTier, c, 12)));
              }}
              className="mt-1 h-10 w-full rounded-xl border border-[#E2E8F0] bg-white px-2.5 text-sm"
            >
              <option value="first_year">Năm đầu</option>
              <option value="renewal">Gia hạn</option>
              <option value="upgrade">Nâng cấp Plus → Pro</option>
              <option value="custom">Tùy chỉnh</option>
              <option value="free">Miễn phí (0đ)</option>
            </select>
          </label>
        </div>

        <label className="block font-medium text-[#475569]">
          Số tiền (VNĐ)
          <MoneyInput
            valueDigits={amountDigits}
            disabled={cycle === "free"}
            onChangeDigits={setAmountDigits}
          />
        </label>

        <div className="grid grid-cols-2 gap-2">
          <label className="block font-medium text-[#475569]">
            Từ ngày
            <input
              type="date"
              value={periodStart}
              onChange={(e) => setPeriodStart(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-[#E2E8F0] px-2.5 text-sm"
            />
          </label>
          <label className="block font-medium text-[#475569]">
            Đến ngày
            <input
              type="date"
              value={periodEnd}
              onChange={(e) => setPeriodEnd(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-[#E2E8F0] px-2.5 text-sm"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="block font-medium text-[#475569]">
            Hình thức
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as PaymentMethod)}
              className="mt-1 h-10 w-full rounded-xl border border-[#E2E8F0] bg-white px-2.5 text-sm"
            >
              <option value="bank_transfer">Chuyển khoản</option>
              <option value="cash">Tiền mặt</option>
              <option value="other">Khác</option>
            </select>
          </label>
          <label className="block font-medium text-[#475569]">
            Mã GD CK
            <input
              value={transferRef}
              onChange={(e) => setTransferRef(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-[#E2E8F0] px-3 text-sm"
            />
          </label>
        </div>

        <label className="block font-medium text-[#475569]">
          Ghi chú
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="mt-1 h-10 w-full rounded-xl border border-[#E2E8F0] px-3 text-sm"
          />
        </label>

        {err ? <p className="text-[#B91C1C]">{err}</p> : null}
        <button
          type="submit"
          disabled={busy}
          className="h-11 w-full cursor-pointer rounded-xl bg-[#2563EB] text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
        >
          {busy ? "Đang tạo..." : "Tạo phiếu xác nhận"}
        </button>
      </form>
    </div>
  );
}
