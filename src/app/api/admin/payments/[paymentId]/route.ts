import { NextResponse } from "next/server";
import {
  normalizePlanTier,
  parsePaidAtIso,
  parseVnDateEndIso,
  parseVnDateStartIso,
  type BillingCycle,
  type PaymentMethod,
} from "@/lib/admin/billing";
import { fetchAllRows } from "@/lib/admin/fetch-all";
import { mapPaymentRow } from "@/lib/admin/mappers";
import { findAuditByPaymentId, undoneAuditIds, type AuditLike } from "@/lib/admin/undo";
import { clipText, isUuid, NOTE_MAX, parseAmountVnd, TRANSFER_REF_MAX } from "@/lib/admin/validate";
import { requireAdmin } from "@/lib/auth/require-admin";
import { createAdminClient } from "@/lib/supabase/admin";

type RouteContext = { params: Promise<{ paymentId: string }> };

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

function logServer(scope: string, error: { message?: string } | null | undefined) {
  if (error?.message) console.error(scope, error.message);
}

function parsePaidAt(raw: string, now: Date): string | null {
  return parsePaidAtIso(raw, now);
}

function paymentAuditState(row: Record<string, unknown>) {
  return {
    status: row.status ?? null,
    amount_vnd: row.amount_vnd ?? null,
    plan_tier: row.plan_tier ?? null,
    billing_cycle: row.billing_cycle ?? null,
    payment_method: row.payment_method ?? null,
    transfer_ref: row.transfer_ref ?? null,
    paid_at: row.paid_at ?? null,
    period_start: row.period_start ?? null,
    period_end: row.period_end ?? null,
    months: row.months ?? null,
    note: row.note ?? null,
    void_reason: row.void_reason ?? null,
    customer_snapshot: row.customer_snapshot ?? null,
    issuer_snapshot: row.issuer_snapshot ?? null,
  };
}

export async function PATCH(request: Request, context: RouteContext) {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.response;

  const { paymentId } = await context.params;
  if (!isUuid(paymentId)) return fail("Mã phiếu không hợp lệ.", 400);

  const body = (await request.json().catch(() => null)) as {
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
  } | null;

  if (!body || typeof body !== "object") return fail("Thiếu dữ liệu sửa phiếu.", 400);

  const admin = createAdminClient();
  const { data: existing, error: fetchErr } = await admin
    .from("admin_payment_records")
    .select("*")
    .eq("id", paymentId)
    .single();

  if (fetchErr || !existing) {
    if (fetchErr) logServer("admin payment fetch", fetchErr);
    return fail("Không tìm thấy phiếu thu.", 404);
  }

  if (existing.status === "voided" && body.status === "confirmed") {
    return fail("Phiếu đã hủy, không khôi phục lại trạng thái đã thu.", 400);
  }

  const patch: Record<string, unknown> = {};
  if (body.status === "voided") {
    const reasonClip = clipText(body.voidReason, NOTE_MAX, "Lý do hủy");
    if (!reasonClip.ok) return fail(reasonClip.error, 400);
    patch.status = "voided";
    patch.void_reason = reasonClip.text || "Hủy ghi nhận bởi quản trị viên";
  } else if (body.status === "confirmed") {
    patch.status = "confirmed";
    patch.void_reason = null;
  }
  if (body.planTier !== undefined) patch.plan_tier = normalizePlanTier(body.planTier);
  if (body.billingCycle !== undefined) patch.billing_cycle = body.billingCycle;
  if (body.amountVnd !== undefined) {
    const parsedAmount = parseAmountVnd(body.amountVnd, { required: true });
    if (!parsedAmount.ok || parsedAmount.amount === undefined) {
      return fail(parsedAmount.ok ? "Nhập số tiền hợp lệ." : parsedAmount.error, 400);
    }
    patch.amount_vnd = parsedAmount.amount;
  }
  if (body.paymentMethod !== undefined) patch.payment_method = body.paymentMethod;
  if (typeof body.note === "string") {
    const noteClip = clipText(body.note, NOTE_MAX, "Ghi chú");
    if (!noteClip.ok) return fail(noteClip.error, 400);
    patch.note = noteClip.text || null;
  }
  if (typeof body.transferRef === "string") {
    const transferClip = clipText(body.transferRef, TRANSFER_REF_MAX, "Mã chuyển khoản");
    if (!transferClip.ok) return fail(transferClip.error, 400);
    patch.transfer_ref = transferClip.text || null;
  }
  const now = new Date();
  if (typeof body.paidAt === "string" && body.paidAt.trim()) {
    const parsedPaid = parsePaidAt(body.paidAt, now);
    if (!parsedPaid) return fail("Ngày thu không hợp lệ.", 400);
    patch.paid_at = parsedPaid;
  }
  if (typeof body.periodStart === "string" && body.periodStart.trim()) {
    const parsedStart = parseVnDateStartIso(body.periodStart) ?? parsePaidAt(body.periodStart, now);
    if (!parsedStart) return fail("Ngày bắt đầu kỳ không hợp lệ.", 400);
    patch.period_start = parsedStart;
  }
  if (typeof body.periodEnd === "string" && body.periodEnd.trim()) {
    const parsedEnd = parseVnDateEndIso(body.periodEnd) ?? parsePaidAt(body.periodEnd, now);
    if (!parsedEnd) return fail("Ngày hết kỳ không hợp lệ.", 400);
    patch.period_end = parsedEnd;
  }
  if (body.months === null || typeof body.months === "number") {
    patch.months = body.months;
  }
  if (body.customerSnapshot) patch.customer_snapshot = body.customerSnapshot;
  if (body.issuerSnapshot) patch.issuer_snapshot = body.issuerSnapshot;

  if (Object.keys(patch).length === 0 && body.revertTenant !== true && body.syncTenant !== true) {
    return fail("Không có trường nào để sửa.", 400);
  }

  const { data, error } = await admin
    .from("admin_payment_records")
    .update(patch)
    .eq("id", paymentId)
    .select("*, tenants(name, phone)")
    .single();

  if (error || !data) {
    logServer("admin payment patch", error);
    return fail("Chưa cập nhật được phiếu.", 500);
  }

  let revertedTenant = false;
  let syncedTenant = false;
  let undoneAuditId: string | null = null;
  const tenantId = String(existing.tenant_id);

  if (body.status === "voided" && body.revertTenant) {
    const listed = await fetchAllRows<Record<string, unknown>>((from, to) =>
      admin
        .from("admin_audit_logs")
        .select("*")
        .eq("tenant_id", tenantId)
        .order("created_at", { ascending: false })
        .range(from, to),
    );
    if (listed.error) {
      logServer("admin revert audit list", listed.error);
      return fail("Đã hủy phiếu nhưng chưa đọc được nhật ký để hoàn tác hạn.", 500);
    }
    const logs: AuditLike[] = listed.rows.map((item) => ({
      id: String(item.id),
      action: String(item.action ?? ""),
      createdAt: String(item.created_at ?? ""),
      beforeState: (item.before_state as Record<string, unknown>) ?? {},
      afterState: (item.after_state as Record<string, unknown>) ?? {},
    }));
    const linkedLog = findAuditByPaymentId(logs, paymentId);
    if (linkedLog && !undoneAuditIds(logs).has(linkedLog.id)) {
      const targetBefore = (linkedLog.beforeState ?? {}) as Record<string, unknown>;
      const revertPatch: Record<string, unknown> = {};
      for (const key of [
        "plan_tier",
        "trial_ends_at",
        "subscription_ends_at",
        "is_suspended",
        "suspended_reason",
        "admin_note",
      ]) {
        if (Object.prototype.hasOwnProperty.call(targetBefore, key)) {
          revertPatch[key] = targetBefore[key];
        }
      }
      if (Object.keys(revertPatch).length > 0) {
        const { error: revErr } = await admin.from("tenants").update(revertPatch).eq("id", tenantId);
        if (revErr) {
          logServer("admin revert tenant", revErr);
          return fail("Đã hủy phiếu nhưng chưa hoàn tác được hạn.", 500);
        }
        revertedTenant = true;
        undoneAuditId = linkedLog.id;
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
    if (syncErr) {
      logServer("admin sync tenant", syncErr);
      return fail("Đã sửa phiếu nhưng chưa cập nhật được hạn giáo viên.", 500);
    }
    syncedTenant = true;
  }

  const actionName = body.status === "voided" ? "void_payment" : "update_payment";
  const summary =
    body.status === "voided"
      ? `Hủy phiếu ${existing.receipt_code}${revertedTenant ? " và hoàn tác hạn cũ" : ""}`
      : `Sửa phiếu ${existing.receipt_code}${syncedTenant ? " (cập nhật lại hạn GV)" : ""}`;

  const afterState = {
    ...paymentAuditState({ ...existing, ...patch } as Record<string, unknown>),
    ...(undoneAuditId ? { undone_audit_id: undoneAuditId, payment_id: paymentId } : { payment_id: paymentId }),
  };

  const { error: auditErr } = await admin.from("admin_audit_logs").insert({
    tenant_id: tenantId,
    actor_email: gate.email,
    action: actionName,
    summary,
    before_state: paymentAuditState(existing as Record<string, unknown>),
    after_state: afterState,
    note: body.voidReason?.trim() || body.note?.trim() || null,
  });
  if (auditErr) {
    logServer("admin payment audit", auditErr);
    return fail("Đã sửa phiếu nhưng chưa ghi được nhật ký.", 500);
  }

  return NextResponse.json({
    payment: mapPaymentRow(data as Record<string, unknown>),
    revertedTenant,
    syncedTenant,
  });
}
