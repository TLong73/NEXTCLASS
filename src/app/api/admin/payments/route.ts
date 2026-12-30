import { NextResponse } from "next/server";
import {
  VN_OFFSET_MS,
  makeReceiptCode,
  normalizePlanTier,
  parseVnDateEndIso,
  type BillingCycle,
  type PaymentMethod,
} from "@/lib/admin/billing";
import { mapPaymentRow } from "@/lib/admin/mappers";
import { requireAdmin } from "@/lib/auth/require-admin";
import { createAdminClient } from "@/lib/supabase/admin";

function parseVnDateStartIso(dateKey: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const d = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0) - VN_OFFSET_MS);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export async function GET(request: Request) {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.response;

  const { searchParams } = new URL(request.url);
  const year = searchParams.get("year");
  const month = searchParams.get("month");

  const admin = createAdminClient();
  let query = admin
    .from("admin_payment_records")
    .select("*, tenants(name, phone)")
    .order("paid_at", { ascending: false })
    .limit(500);

  if (year && /^\d{4}$/.test(year)) {
    const y = Number(year);
    if (month && /^(?:[1-9]|1[0-2])$/.test(month)) {
      const m = Number(month);
      const start = new Date(Date.UTC(y, m - 1, 1, 0, 0, 0) - VN_OFFSET_MS).toISOString();
      const end = new Date(Date.UTC(y, m, 1, 0, 0, 0) - VN_OFFSET_MS).toISOString();
      query = query.gte("paid_at", start).lt("paid_at", end);
    } else {
      const start = new Date(Date.UTC(y, 0, 1, 0, 0, 0) - VN_OFFSET_MS).toISOString();
      const end = new Date(Date.UTC(y + 1, 0, 1, 0, 0, 0) - VN_OFFSET_MS).toISOString();
      query = query.gte("paid_at", start).lt("paid_at", end);
    }
  }

  const { data, error } = await query;
  if (error) {
    const msg = error.message ?? "";
    return NextResponse.json(
      {
        error: /permission denied|does not exist/i.test(msg)
          ? "Chưa có bảng admin_payment_records hoặc chưa cấp quyền GRANT cho service_role."
          : msg,
      },
      { status: 500 },
    );
  }

  const payments = (data ?? []).map((row) => mapPaymentRow(row as Record<string, unknown>));
  return NextResponse.json({ payments });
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
  };

  if (!body.tenantId) {
    return NextResponse.json({ error: "Vui lòng chọn giáo viên." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: tenant, error: tErr } = await admin
    .from("tenants")
    .select("*")
    .eq("id", body.tenantId)
    .single();

  if (tErr || !tenant) {
    return NextResponse.json({ error: "Không tìm thấy giáo viên." }, { status: 404 });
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
  const paidDate = body.paidAt ? new Date(body.paidAt) : now;
  const paidAtIso = Number.isNaN(paidDate.getTime()) ? now.toISOString() : paidDate.toISOString();
  const amount =
    typeof body.amountVnd === "number" && Number.isFinite(body.amountVnd)
      ? Math.round(body.amountVnd)
      : 0;

  const periodStartIso = body.periodStart
    ? parseVnDateStartIso(body.periodStart) ??
      (Number.isNaN(new Date(body.periodStart).getTime())
        ? null
        : new Date(body.periodStart).toISOString())
    : null;
  const periodEndIso = body.periodEnd
    ? parseVnDateEndIso(body.periodEnd) ??
      (Number.isNaN(new Date(body.periodEnd).getTime())
        ? null
        : new Date(body.periodEnd).toISOString())
    : null;

  const baseInsert = {
    receipt_code: makeReceiptCode(now),
    tenant_id: String(tRow.id),
    action: amount < 0 ? "refund" : "manual_payment",
    plan_tier: normalizePlanTier(body.planTier),
    billing_cycle: body.billingCycle ?? "first_year",
    amount_vnd: amount,
    payment_method: body.paymentMethod ?? "bank_transfer",
    transfer_ref: body.transferRef?.trim() || null,
    status: "confirmed",
    paid_at: paidAtIso,
    period_start: periodStartIso,
    period_end: periodEndIso,
    months: typeof body.months === "number" ? body.months : null,
    note: body.note?.trim() || null,
    customer_snapshot: {
      name: body.customerSnapshot?.name?.trim() || String(tRow.name ?? ""),
      email: body.customerSnapshot?.email?.trim() || email,
      phone: body.customerSnapshot?.phone?.trim() || String(tRow.phone ?? ""),
      subject: body.customerSnapshot?.subject?.trim() || String(tRow.subject ?? ""),
    },
    issuer_snapshot: body.issuerSnapshot ?? {},
    created_by_email: gate.email,
  };

  let inserted: Record<string, unknown> | null = null;
  let lastErr: { code?: string; message?: string } | null = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const payload =
      attempt === 0 ? baseInsert : { ...baseInsert, receipt_code: makeReceiptCode(new Date()) };
    const { data, error } = await admin
      .from("admin_payment_records")
      .insert(payload)
      .select("*, tenants(name, phone)")
      .single();
    if (!error && data) {
      inserted = data as Record<string, unknown>;
      lastErr = null;
      break;
    }
    lastErr = error;
    if (error?.code !== "23505") break;
  }

  if (lastErr || !inserted) {
    return NextResponse.json(
      { error: lastErr?.message || "Chưa tạo được phiếu thu." },
      { status: 500 },
    );
  }

  const receiptCode = String(inserted.receipt_code ?? baseInsert.receipt_code);
  const { error: auditErr } = await admin.from("admin_audit_logs").insert({
    tenant_id: String(tRow.id),
    actor_email: gate.email,
    action: "manual_payment",
    summary: `Ghi nhận phiếu ${receiptCode}: ${amount.toLocaleString("vi-VN")}đ`,
    before_state: {},
    after_state: { receipt_code: receiptCode, amount_vnd: amount },
    note: baseInsert.note,
  });
  if (auditErr) {
    console.error("admin_audit_logs insert failed:", auditErr.message);
  }

  return NextResponse.json({ payment: mapPaymentRow(inserted) });
}
