import { NextResponse } from "next/server";
import { normalizePlanTier, suggestPlusToProAmount, type AdminTeacherRow } from "@/lib/admin/billing";
import { fetchAllRows } from "@/lib/admin/fetch-all";
import { requireAdmin } from "@/lib/auth/require-admin";
import { listTeachers } from "@/lib/auth/tenant-rows";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.response;

  try {
    const admin = createAdminClient();
    const baseTeachers = await listTeachers(admin);

    const [{ data: extraRows, error: extraErr }, payListed] = await Promise.all([
      admin.from("tenants").select("id, is_suspended, suspended_reason, admin_note, created_at"),
      fetchAllRows<{
        tenant_id: string;
        amount_vnd: number;
        paid_at: string;
        status: string;
        plan_tier: string;
        billing_cycle: string;
      }>((from, to) =>
        admin
          .from("admin_payment_records")
          .select("tenant_id, amount_vnd, paid_at, status, plan_tier, billing_cycle")
          .eq("status", "confirmed")
          .order("paid_at", { ascending: false })
          .range(from, to),
      ),
    ]);
    const payRows = payListed.rows;
    const payErr = payListed.error;

    const extraById = new Map<
      string,
      {
        isSuspended: boolean;
        suspendedReason: string | null;
        adminNote: string | null;
        createdAt: string | null;
      }
    >();
    if (!extraErr && extraRows) {
      for (const row of extraRows) {
        extraById.set(String(row.id), {
          isSuspended: Boolean(row.is_suspended),
          suspendedReason: row.suspended_reason ? String(row.suspended_reason) : null,
          adminNote: row.admin_note ? String(row.admin_note) : null,
          createdAt: row.created_at ? String(row.created_at) : null,
        });
      }
    }

    const paidByTenant = new Map<
      string,
      { total: number; count: number; lastPaidAt: string | null }
    >();
    const latestPlusCycle = new Map<string, string>();
    if (!payErr && payRows) {
      for (const pay of payRows) {
        const tid = String(pay.tenant_id);
        const prev = paidByTenant.get(tid) ?? { total: 0, count: 0, lastPaidAt: null };
        const paidAt = pay.paid_at ? String(pay.paid_at) : null;
        paidByTenant.set(tid, {
          total: prev.total + Number(pay.amount_vnd ?? 0),
          count: prev.count + 1,
          lastPaidAt:
            !prev.lastPaidAt || (paidAt && paidAt > prev.lastPaidAt) ? paidAt : prev.lastPaidAt,
        });
        if (!latestPlusCycle.has(tid) && normalizePlanTier(String(pay.plan_tier ?? "")) === "plus_yearly") {
          latestPlusCycle.set(tid, String(pay.billing_cycle ?? ""));
        }
      }
    }

    const teachers: AdminTeacherRow[] = baseTeachers.map((item) => {
      const extra = extraById.get(item.id);
      const paid = paidByTenant.get(item.id);
      return {
        ...item,
        isSuspended: extra?.isSuspended ?? false,
        suspendedReason: extra?.suspendedReason ?? null,
        adminNote: extra?.adminNote ?? null,
        createdAt: extra?.createdAt ?? null,
        totalPaidVnd: paid?.total ?? 0,
        paymentCount: paid?.count ?? 0,
        lastPaidAt: paid?.lastPaidAt ?? null,
        plusUpgradeKeepVnd: suggestPlusToProAmount({
          keepExpiry: true,
          latestPlusCycle: latestPlusCycle.get(item.id) ?? null,
        }),
        plusUpgradeNewYearVnd: suggestPlusToProAmount({ keepExpiry: false, latestPlusCycle: null }),
      };
    });

    const warning =
      extraErr || payErr
        ? "Chưa chạy đủ migration SQL admin (admin_payment_records / cột is_suspended) hoặc chưa cấp quyền GRANT cho service_role."
        : undefined;

    return NextResponse.json({ teachers, ...(warning ? { warning } : {}) });
  } catch (error) {
    console.error("admin teachers list", error instanceof Error ? error.message : "unknown");
    const message = error instanceof Error ? error.message : "";
    const denied = /permission denied/i.test(message);
    return NextResponse.json(
      {
        error: denied
          ? "Chưa đọc được danh sách. Cấp quyền GRANT cho bảng tenants, classes và students trong Supabase."
          : "Chưa đọc được danh sách giáo viên.",
      },
      { status: 500 },
    );
  }
}
