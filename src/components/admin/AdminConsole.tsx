"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { formatViDay, planLabel } from "@/lib/plans";
import type { TeacherRow } from "@/lib/auth/tenant-rows";

const FILTERS = [
  { id: "all", label: "Tất cả" },
  { id: "trial", label: "Dùng thử" },
  { id: "plus", label: "Plus" },
  { id: "pro", label: "Pro" },
  { id: "expired", label: "Hết hạn" },
] as const;

type FilterId = (typeof FILTERS)[number]["id"];

const ACTIONS = [
  { id: "plus", label: "Kích hoạt Plus 12 tháng" },
  { id: "pro", label: "Kích hoạt Pro 12 tháng" },
  { id: "extend", label: "Gia hạn thêm 12 tháng" },
  { id: "trial", label: "Thêm 30 ngày dùng thử" },
  { id: "expire", label: "Đưa về hết hạn" },
] as const;

export function AdminConsole({ initial = [] }: { initial?: TeacherRow[] }) {
  const [teachers, setTeachers] = useState<TeacherRow[]>(initial);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterId>("all");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  async function load() {
    const response = await fetch("/api/admin/teachers");
    const body = (await response.json()) as { teachers?: TeacherRow[]; error?: string };
    if (!response.ok) {
      setError(body.error || "Chưa đọc được danh sách.");
      return;
    }
    setTeachers(body.teachers ?? []);
    setError("");
  }

  useEffect(() => {
    void load();
  }, []);

  const stats = useMemo(() => {
    const trial = teachers.filter((item) => item.planTier === "trial" && !item.expired).length;
    const plus = teachers.filter((item) => (item.planTier === "plus" || item.planTier === "plus_yearly" || item.planTier === "classroom_yearly") && !item.expired).length;
    const pro = teachers.filter((item) => (item.planTier === "pro" || item.planTier === "pro_yearly") && !item.expired).length;
    return { total: teachers.length, trial, plus, pro };
  }, [teachers]);

  const listed = teachers.filter((item) => {
    const needle = query.trim().toLowerCase();
    const matchesQuery = !needle || `${item.name} ${item.email} ${item.phone}`.toLowerCase().includes(needle);
    const matchesFilter =
      filter === "all" ||
      (filter === "expired" && item.expired) ||
      (filter === "trial" && item.planTier === "trial") ||
      (filter === "plus" && (item.planTier === "plus" || item.planTier === "plus_yearly" || item.planTier === "classroom_yearly")) ||
      (filter === "pro" && (item.planTier === "pro" || item.planTier === "pro_yearly"));
    return matchesQuery && matchesFilter;
  });

  async function run(id: string, action: string) {
    if (action === "expire" && !window.confirm("Đưa tài khoản này về hết hạn?")) return;
    setBusyId(id);
    setError("");
    const response = await fetch(`/api/admin/teachers/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const body = (await response.json()) as { error?: string };
    setBusyId("");
    if (!response.ok) {
      setError(body.error || "Chưa cập nhật được.");
      return;
    }
    await load();
  }

  return (
    <main className="mx-auto w-full max-w-6xl space-y-5 px-4 py-5 pb-16">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#2563EB]">NextClass</p>
          <h1 className="font-heading text-2xl font-extrabold">Quản trị giáo viên</h1>
        </div>
        <Link href="/dashboard" className="text-sm font-semibold text-[#2563EB]">
          Về lớp học
        </Link>
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Giáo viên đăng ký" value={stats.total} />
        <Stat label="Đang dùng thử" value={stats.trial} />
        <Stat label="Hợp đồng Plus" value={stats.plus} />
        <Stat label="Hợp đồng Pro" value={stats.pro} />
      </section>

      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-3 sm:p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Tìm tên, email, SĐT Zalo"
            className="h-10 flex-1 rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm outline-none focus:border-[#2563EB]"
          />
          <div className="flex flex-wrap gap-1">
            {FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`h-9 rounded-lg px-3 text-xs font-semibold ${
                  filter === item.id ? "bg-[#EFF6FF] text-[#2563EB]" : "border border-[#E2E8F0] bg-white text-[#334155]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {error ? <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}

        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[880px] border-collapse text-left text-sm">
            <thead className="border-b border-[#E2E8F0] text-xs text-[#64748B]">
              <tr>
                <th className="px-2 py-2 font-semibold">Tên</th>
                <th className="px-2 py-2 font-semibold">Email</th>
                <th className="px-2 py-2 font-semibold">SĐT Zalo</th>
                <th className="px-2 py-2 font-semibold">Môn</th>
                <th className="px-2 py-2 font-semibold">Gói</th>
                <th className="px-2 py-2 font-semibold">Hết hạn</th>
                <th className="px-2 py-2 font-semibold">Lớp / HS</th>
                <th className="px-2 py-2 font-semibold">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {listed.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-2 py-8 text-center text-sm text-[#64748B]">
                    Chưa có giáo viên khớp bộ lọc.
                  </td>
                </tr>
              ) : null}
              {listed.map((item) => {
                const end = item.planTier === "trial" ? item.trialEndsAt : item.subscriptionEndsAt || item.trialEndsAt;
                return (
                  <tr key={item.id} className="border-b border-[#F1F5F9] align-top">
                    <td className="px-2 py-3 font-semibold">{item.name}</td>
                    <td className="px-2 py-3">{item.email || "—"}</td>
                    <td className="px-2 py-3">{item.phone || "—"}</td>
                    <td className="px-2 py-3">{item.subject || "—"}</td>
                    <td className="px-2 py-3">{item.expired ? "Hết hạn" : planLabel(item.planTier)}</td>
                    <td className="px-2 py-3 tabular-nums">{formatViDay(end)}</td>
                    <td className="px-2 py-3 tabular-nums">
                      {item.classCount} lớp · {item.studentCount} HS
                    </td>
                    <td className="px-2 py-3">
                      <div className="flex min-w-52 flex-col gap-1">
                        {ACTIONS.map((action) => (
                          <button
                            key={action.id}
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => void run(item.id, action.id)}
                            className={`h-8 rounded-lg px-2 text-left text-xs font-semibold disabled:opacity-60 ${
                              action.id === "expire"
                                ? "border border-[#E2E8F0] text-[#B91C1C] hover:bg-red-50"
                                : "border border-[#E2E8F0] text-[#0F172A] hover:bg-[#EFF6FF] hover:text-[#2563EB]"
                            }`}
                          >
                            {action.label}
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <article className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
      <p className="text-xs font-medium text-[#64748B]">{label}</p>
      <p className="font-heading mt-1 text-3xl font-extrabold tabular-nums">{value}</p>
    </article>
  );
}
