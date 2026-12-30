import { NextResponse } from "next/server";
import {
  VN_OFFSET_MS,
  normalizePlanTier,
  parseVnDateEndIso,
  type BillingCycle,
  type PaymentMethod,
} from "@/lib/admin/billing";
import { mapPaymentRow } from "@/lib/admin/mappers";
import { requireAdmin } from "@/lib/auth/require-admin";
import { createAdminClient } from "@/lib/supabase/admin";

type RouteContext = { params: Promise<{ paymentId: string }> };

function parseVnDateStartIso(dateKey: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const d = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0) - VN_OFFSET_MS);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function parsePaidAt(raw: string): string | null {
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const d = new Date(`${trimmed}T00:00:00+07:00`);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }
  const d = new Date(trimmed);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export async function PATCH(request: Request, context: RouteContext) {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.response;

  const { paymentId } = await context.params;
  const body = (await request.json().catch(() => ({}))) as {
    status?: "confirmed" | "voided";
    voidReason?: string;
    revertTenant?: boolean;
    syncTenant?: boolean;
    planTier?: string;
    billingCycle?: BillingCycle;
    amountVnd?: number;
    paymentMethod?: PaymentMethod;
    transferRef?: string;
    paidAt?: string;
    periodStart?: string;
    periodEnd?: string;
    months?: number | null;
    note?: string;
    customerSnapshot?: Record<string, unknown>;
    issuerSnapshot?: Record<string, unknown>;
  };

  const admin = createAdminClient();
  const { data: existing, error: fetchErr } = await admin
    .from("admin_payment_records")
    .select("*")
    .eq("id", paymentId)
    .single();

  if (fetchErr || !existing) {
    return NextResponse.json({ error: "Không tìm thấy phiếu thu." }, { status: 404 });
  }

  const patch: Record<string, unknown> = {};
  if (body.status === "voided") {
    patch.status = "voided";
    patch.void_reason = body.voidReason?.trim() || "Hủy ghi nhận bởi quản trị viên";
  } else if (body.status === "confirmed") {
    patch.status = "confirmed";
    patch.void_reason = null;
  }
  if (body.planTier !== undefined) patch.plan_tier = normalizePlanTier(body.planTier);
  if (body.billingCycle !== undefined) patch.billing_cycle = body.billingCycle;
  if (typeof body.amountVnd === "number" && Number.isFinite(body.amountVnd)) {
    patch.amount_vnd = Math.round(body.amountVnd);
  }
  if (body.paymentMethod !== undefined) patch.payment_method = body.paymentMethod;
  if (typeof body.note === "string") patch.note = body.note.trim() || null;
  if (typeof body.transferRef === "string") patch.transfer_ref = body.transferRef.trim() || null;
  if (typeof body.paidAt === "string" && body.paidAt.trim()) {
    const parsedPaid = parsePaidAt(body.paidAt);
    if (parsedPaid) patch.paid_at = parsedPaid;
  }
  if (typeof body.periodStart === "string" && body.periodStart.trim()) {
    const parsedStart = parseVnDateStartIso(body.periodStart) ?? parsePaidAt(body.periodStart);
    if (parsedStart) patch.period_start = parsedStart;
  }
  if (typeof body.periodEnd === "string" && body.periodEnd.trim()) {
    const parsedEnd = parseVnDateEndIso(body.periodEnd) ?? parsePaidAt(body.periodEnd);
    if (parsedEnd) patch.period_end = parsedEnd;
  }
  if (body.months === null || typeof body.months === "number") {
    patch.months = body.months;
  }
  if (body.customerSnapshot) patch.customer_snapshot = body.customerSnapshot;
  if (body.issuerSnapshot) patch.issuer_snapshot = body.issuerSnapshot;

  const { data, error } = await admin
    .from("admin_payment_records")
    .update(patch)
    .eq("id", paymentId)
    .select("*, tenants(name, phone)")
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message || "Chưa cập nhật được phiếu." },
      { status: 500 },
    );
  }

  let revertedTenant = false;
  let syncedTenant = false;
  const tenantId = String(existing.tenant_id);

  // Hủy phiếu + hoàn tác hạn cũ của giáo viên nếu có audit log liên kết
  if (body.status === "voided" && body.revertTenant) {
    const { data: logs } = await admin
      .from("admin_audit_logs")
      .select("*")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false })
      .limit(30);

    const linkedLog = (logs ?? []).find((log) => {
      const after = log.after_state as Record<string, unknown> | null | undefined;
      return String(after?.payment_id ?? "") === paymentId;
    });

    if (linkedLog) {
      const targetBefore = (linkedLog.before_state ?? {}) as Record<string, unknown>;
      const revertPatch: Record<string, unknown> = {};
      for (const key of [
        "plan_tier",
        "trial_ends_at",
        "subscription_ends_at",
        "is_suspended",
        "suspended_reason",
      ]) {
        if (Object.prototype.hasOwnProperty.call(targetBefore, key)) {
          revertPatch[key] = targetBefore[key];
        }
      }
      if (Object.keys(revertPatch).length > 0) {
        const { error: revErr } = await admin
          .from("tenants")
          .update(revertPatch)
          .eq("id", tenantId);
        if (!revErr) revertedTenant = true;
      }
    }
  } else if (body.syncTenant && body.status !== "voided") {
    const nextPlan = normalizePlanTier(String(patch.plan_tier ?? existing.plan_tier ?? "trial"));
    const nextEnd = (patch.period_end ?? existing.period_end) as string | null;
    const tenantPatch: Record<string, unknown> = { plan_tier: nextPlan };
    if (nextEnd) {
      if (nextPlan === "trial") tenantPatch.trial_ends_at = nextEnd;
      else tenantPatch.subscription_ends_at = nextEnd;
    }
    const { error: syncErr } = await admin.from("tenants").update(tenantPatch).eq("id", tenantId);
    if (!syncErr) syncedTenant = true;
  }

  const actionName = body.status === "voided" ? "void_payment" : "update_payment";
  const summary =
    body.status === "voided"
      ? `Hủy phiếu ${existing.receipt_code}${revertedTenant ? " và hoàn tác hạn cũ" : ""}`
      : `Sửa phiếu ${existing.receipt_code}${syncedTenant ? " (cập nhật lại hạn GV)" : ""}`;

  await admin.from("admin_audit_logs").insert({
    tenant_id: tenantId,
    actor_email: gate.email,
    action: actionName,
    summary,
    before_state: {
      status: existing.status,
      amount_vnd: existing.amount_vnd,
      plan_tier: existing.plan_tier,
      period_end: existing.period_end,
      note: existing.note,
    },
    after_state: patch,
    note: body.voidReason?.trim() || body.note?.trim() || null,
  });

  return NextResponse.json({
    payment: mapPaymentRow(data as Record<string, unknown>),
    revertedTenant,
    syncedTenant,
  });
}
