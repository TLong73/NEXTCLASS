import { NextResponse } from "next/server";
import {
  makeReceiptCode,
  normalizePlanTier,
  parsePaidAtIso,
  parseVnDateEndIso,
  parseVnDateStartIso,
  toVnDateKey,
  vnYearMonth,
  type BillingCycle,
  type PaymentMethod,
} from "@/lib/admin/billing";
import { fetchAllRows } from "@/lib/admin/fetch-all";
import { mapPaymentRow } from "@/lib/admin/mappers";
import { commitPlanPayment, rpcMissing } from "@/lib/admin/rpc";
import { clipText, isUuid, NOTE_MAX, parseAmountVnd, TRANSFER_REF_MAX } from "@/lib/admin/validate";
import { requireAdmin } from "@/lib/auth/require-admin";
import { createAdminClient } from "@/lib/supabase/admin";

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

function logServer(scope: string, error: { message?: string } | null | undefined) {
  if (error?.message) console.error(scope, error.message);
}

export async function GET(request: Request) {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.response;

  const { searchParams } = new URL(request.url);
  const year = searchParams.get("year");
  const month = searchParams.get("month");
  const admin = createAdminClient();

  const listed = await fetchAllRows<Record<string, unknown>>((from, to) => {
    let query = admin
      .from("admin_payment_records")
      .select("*, tenants(name, phone)")
      .order("paid_at", { ascending: false })
      .range(from, to);

    if (year && /^\d{4}$/.test(year)) {
      const y = Number(year);
      if (month && /^(?:[1-9]|1[0-2])$/.test(month)) {
        const m = Number(month);
        const start = parseVnDateStartIso(`${y}-${String(m).padStart(2, "0")}-01`);
        const nextMonth = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
        const end = parseVnDateStartIso(nextMonth);
        if (start && end) query = query.gte("paid_at", start).lt("paid_at", end);
      } else {
        const start = parseVnDateStartIso(`${y}-01-01`);
        const end = parseVnDateStartIso(`${y + 1}-01-01`);
        if (start && end) query = query.gte("paid_at", start).lt("paid_at", end);
      }
    }
    return query;
  });

  if (listed.error) {
    logServer("admin payments list", listed.error);
    return fail("Chưa đọc được danh sách phiếu.", 500);
  }

  const payments = listed.rows.map((row) => mapPaymentRow(row));
  const { yearMonth, year: vnYear } = vnYearMonth();
  let monthRevenue = 0;
  let yearRevenue = 0;
  for (const pay of payments) {
    if (pay.status !== "confirmed") continue;
    const key = toVnDateKey(pay.paidAt);
    if (key.startsWith(yearMonth)) monthRevenue += pay.amountVnd;
    if (key.startsWith(vnYear)) yearRevenue += pay.amountVnd;
  }

  const confirmedAll = await fetchAllRows<{ amount_vnd: number; paid_at: string; status: string }>(
    (from, to) =>
      admin
        .from("admin_payment_records")
        .select("amount_vnd, paid_at, status")
        .eq("status", "confirmed")
        .range(from, to),
  );
  if (!confirmedAll.error) {
    monthRevenue = 0;
    yearRevenue = 0;
    for (const pay of confirmedAll.rows) {
      const key = toVnDateKey(pay.paid_at);
      if (key.startsWith(yearMonth)) monthRevenue += Number(pay.amount_vnd ?? 0);
      if (key.startsWith(vnYear)) yearRevenue += Number(pay.amount_vnd ?? 0);
    }
  } else {
    logServer("admin payments summary", confirmedAll.error);
  }

  return NextResponse.json({
    payments,
    totalCount: payments.length,
    summary: { monthRevenue, yearRevenue },
  });
}

export async function POST(request: Request) {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.response;

  const body = (await request.json().catch(() => ({}))) as {
    tenantId?: string;
    planTier?: string;
    billingCycle?: BillingCycle;
    amountVnd?: number;
    paymentMethod?: PaymentMethod;
    transferRef?: string;
    paidAt?: string;
    periodStart?: string;
    periodEnd?: string;
    months?: number;
    note?: string;
    customerSnapshot?: { name?: string; email?: string; phone?: string; subject?: string };
    issuerSnapshot?: Record<string, unknown>;
    idempotencyKey?: string;
    clientRequestId?: string;
  };

  if (!body.tenantId) return fail("Vui lòng chọn giáo viên.", 400);
  if (!isUuid(body.tenantId)) return fail("Mã giáo viên không hợp lệ.", 400);

  const parsedAmount = parseAmountVnd(body.amountVnd, { required: true });
  if (!parsedAmount.ok || parsedAmount.amount === undefined) {
    return fail(parsedAmount.ok ? "Nhập số tiền hợp lệ." : parsedAmount.error, 400);
  }

  const noteClip = clipText(body.note, NOTE_MAX, "Ghi chú");
  if (!noteClip.ok) return fail(noteClip.error, 400);
  const transferClip = clipText(body.transferRef, TRANSFER_REF_MAX, "Mã chuyển khoản");
  if (!transferClip.ok) return fail(transferClip.error, 400);

  const admin = createAdminClient();
  const { data: tenant, error: tErr } = await admin
    .from("tenants")
    .select("*")
    .eq("id", body.tenantId)
    .single();

  if (tErr || !tenant) {
    if (tErr) logServer("admin manual payment tenant", tErr);
    return fail("Không tìm thấy giáo viên.", 404);
  }

  const tRow = tenant as Record<string, unknown>;
  let email = "";
  const ownerId = tRow.owner_id ? String(tRow.owner_id) : "";
  if (ownerId) {
    try {
      const userRes = await admin.auth.admin.getUserById(ownerId);
      email = userRes.data?.user?.email ?? "";
    } catch {
      email = "";
    }
  }

  const now = new Date();
  const paidAtIso = parsePaidAtIso(body.paidAt, now);
  if (!paidAtIso) return fail("Ngày thu không hợp lệ.", 400);

  const amount = parsedAmount.amount;

  let periodStartIso: string | null = null;
  if (body.periodStart) {
    periodStartIso =
      parseVnDateStartIso(body.periodStart) ??
      (Number.isNaN(new Date(body.periodStart).getTime()) ? null : new Date(body.periodStart).toISOString());
    if (!periodStartIso) return fail("Ngày bắt đầu kỳ không hợp lệ.", 400);
  }
  let periodEndIso: string | null = null;
  if (body.periodEnd) {
    periodEndIso =
      parseVnDateEndIso(body.periodEnd) ??
      (Number.isNaN(new Date(body.periodEnd).getTime()) ? null : new Date(body.periodEnd).toISOString());
    if (!periodEndIso) return fail("Ngày hết kỳ không hợp lệ.", 400);
  }

  const payment = {
    receipt_code: makeReceiptCode(now),
    tenant_id: String(tRow.id),
    action: amount < 0 ? "refund" : "manual_payment",
    plan_tier: normalizePlanTier(body.planTier),
    billing_cycle: body.billingCycle ?? "first_year",
    amount_vnd: amount,
    payment_method: body.paymentMethod ?? "bank_transfer",
    transfer_ref: transferClip.text || null,
    status: "confirmed",
    paid_at: paidAtIso,
    period_start: periodStartIso,
    period_end: periodEndIso,
    months: typeof body.months === "number" ? body.months : null,
    note: noteClip.text || null,
    customer_snapshot: {
      name: body.customerSnapshot?.name?.trim() || String(tRow.name ?? ""),
      email: body.customerSnapshot?.email?.trim() || email,
      phone: body.customerSnapshot?.phone?.trim() || String(tRow.phone ?? ""),
      subject: body.customerSnapshot?.subject?.trim() || String(tRow.subject ?? ""),
    },
    issuer_snapshot: body.issuerSnapshot ?? {},
    created_by_email: gate.email,
  };

  const sinceIso = new Date(now.getTime() - 8000).toISOString();
  const { data: recent, error: recentErr } = await admin
    .from("admin_payment_records")
    .select("id, amount_vnd, action, paid_at")
    .eq("tenant_id", String(tRow.id))
    .gte("created_at", sinceIso)
    .limit(10);
  if (recentErr) {
    logServer("admin manual duplicate", recentErr);
    return fail("Chưa kiểm tra được phiếu vừa tạo.", 500);
  }
  const dup = (recent ?? []).find(
    (item) =>
      String(item.action) === payment.action &&
      Number(item.amount_vnd) === payment.amount_vnd &&
      String(item.paid_at) === payment.paid_at,
  );
  if (dup) return fail("Phiếu này vừa được ghi. Không tạo thêm phiếu trùng.", 409);

  const rpc = await commitPlanPayment(admin, {
    tenantId: String(tRow.id),
    actorEmail: gate.email,
    action: "manual_payment",
    summary: `Ghi nhận phiếu ${payment.receipt_code}: ${amount.toLocaleString("vi-VN")}đ`,
    tenantPatch: {},
    payment,
    beforeState: {},
    afterState: { receipt_code: payment.receipt_code, amount_vnd: amount },
    note: payment.note,
  });

  if (rpc.error || !rpc.data?.payment) {
    logServer("admin manual payment rpc", rpc.error);
    return fail(
      rpc.error && rpcMissing(rpc.error.message)
        ? "Chưa chạy migration RPC admin. Chạy file SQL đợt 1 rồi thử lại."
        : "Chưa tạo được phiếu thu.",
      500,
    );
  }

  return NextResponse.json({ payment: mapPaymentRow(rpc.data.payment as Record<string, unknown>) });
}
