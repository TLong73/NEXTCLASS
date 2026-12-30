import { NextResponse } from "next/server";
import {
  addDaysVn,
  computeNextPeriod,
  defaultAmountForPlan,
  formatVnDay,
  getEffectiveEndIso,
  makeReceiptCode,
  normalizePlanTier,
  parsePaidAtIso,
  parseVnDateEndIso,
  planDisplayName,
  suggestPlusToProAmount,
  type BillingCycle,
  type PaymentMethod,
} from "@/lib/admin/billing";
import { fetchAllRows } from "@/lib/admin/fetch-all";
import { mapAuditRow, mapPaymentRow } from "@/lib/admin/mappers";
import { commitPlanPayment, rpcMissing } from "@/lib/admin/rpc";
import { evaluateUndoTarget, type AuditLike } from "@/lib/admin/undo";
import { clipText, isUuid, NOTE_MAX, parseAmountVnd, parseDaysValue, TRANSFER_REF_MAX } from "@/lib/admin/validate";
import { requireAdmin } from "@/lib/auth/require-admin";
import { listTeachers } from "@/lib/auth/tenant-rows";
import { createAdminClient } from "@/lib/supabase/admin";

type RouteContext = { params: Promise<{ id: string }> };

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

function logServer(scope: string, error: { message?: string } | null | undefined) {
  if (error?.message) console.error(scope, error.message);
}

export async function GET(_request: Request, context: RouteContext) {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.response;

  const { id } = await context.params;
  if (!isUuid(id)) return fail("Mã giáo viên không hợp lệ.", 400);

  const admin = createAdminClient();

  const [{ data: payments, error: pErr }, { data: audits, error: aErr }] = await Promise.all([
    admin
      .from("admin_payment_records")
      .select("*")
      .eq("tenant_id", id)
      .order("paid_at", { ascending: false })
      .limit(100),
    admin
      .from("admin_audit_logs")
      .select("*")
      .eq("tenant_id", id)
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  if (pErr || aErr) {
    logServer("admin teacher history", pErr || aErr);
    return fail("Chưa đọc được lịch sử.", 500);
  }

  return NextResponse.json({
    payments: (payments ?? []).map((row) => mapPaymentRow(row as Record<string, unknown>)),
    audits: (audits ?? []).map((row) => mapAuditRow(row as Record<string, unknown>)),
  });
}

interface ActionBody {
  action?: string;
  planTier?: string;
  months?: number;
  days?: number;
  targetDate?: string;
  stackFromCurrent?: boolean;
  keepExpiry?: boolean;
  billingCycle?: BillingCycle;
  recordPayment?: boolean;
  amountVnd?: number;
  paymentMethod?: PaymentMethod;
  transferRef?: string;
  paidAt?: string;
  note?: string;
  reason?: string;
  adminNote?: string;
  auditId?: string;
  voidLinkedPayment?: boolean;
  issuerSnapshot?: Record<string, unknown>;
  idempotencyKey?: string;
  clientRequestId?: string;
}

export async function POST(request: Request, context: RouteContext) {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.response;

  const { id } = await context.params;
  if (!isUuid(id)) return fail("Mã giáo viên không hợp lệ.", 400);

  const body = (await request.json().catch(() => null)) as ActionBody | null;
  const action = String(body?.action ?? "").trim();
  if (!action) return fail("Thiếu thao tác.", 400);

  const noteClip = clipText(body?.note, NOTE_MAX, "Ghi chú");
  if (!noteClip.ok) return fail(noteClip.error, 400);
  const reasonClip = clipText(body?.reason, NOTE_MAX, "Lý do");
  if (!reasonClip.ok) return fail(reasonClip.error, 400);
  const adminNoteClip = clipText(body?.adminNote, NOTE_MAX, "Ghi chú nội bộ");
  if (!adminNoteClip.ok) return fail(adminNoteClip.error, 400);
  const transferClip = clipText(body?.transferRef, TRANSFER_REF_MAX, "Mã chuyển khoản");
  if (!transferClip.ok) return fail(transferClip.error, 400);

  const admin = createAdminClient();
  const { data: tenant, error: fetchErr } = await admin
    .from("tenants")
    .select("*")
    .eq("id", id)
    .single();

  if (fetchErr || !tenant) {
    if (fetchErr) logServer("admin teacher fetch", fetchErr);
    return fail("Không tìm thấy giáo viên.", 404);
  }

  const row = tenant as Record<string, unknown>;
  const now = new Date();
  const beforeState = {
    plan_tier: row.plan_tier ?? null,
    trial_ends_at: row.trial_ends_at ?? null,
    subscription_ends_at: row.subscription_ends_at ?? null,
    is_suspended: row.is_suspended ?? false,
    suspended_reason: row.suspended_reason ?? null,
    admin_note: row.admin_note ?? null,
  };

  if (action === "undo_audit") {
    if (body?.auditId && !isUuid(body.auditId)) return fail("Mã nhật ký không hợp lệ.", 400);

    const listed = await fetchAllRows<Record<string, unknown>>((from, to) =>
      admin
        .from("admin_audit_logs")
        .select("*")
        .eq("tenant_id", id)
        .order("created_at", { ascending: false })
        .range(from, to),
    );
    if (listed.error) {
      logServer("admin undo list", listed.error);
      return fail("Chưa đọc được nhật ký.", 500);
    }

    const logs: AuditLike[] = listed.rows.map((item) => ({
      id: String(item.id),
      action: String(item.action ?? ""),
      createdAt: String(item.created_at ?? ""),
      beforeState: (item.before_state as Record<string, unknown>) ?? {},
      afterState: (item.after_state as Record<string, unknown>) ?? {},
    }));

    let targetRow = body?.auditId
      ? listed.rows.find((item) => String(item.id) === body.auditId) ?? null
      : listed.rows.find((item) => {
          const before = item.before_state as Record<string, unknown> | null | undefined;
          return String(item.action) !== "undo_audit" && before && "plan_tier" in before;
        }) ?? null;

    if (body?.auditId && !targetRow) {
      const { data: one, error: oneErr } = await admin
        .from("admin_audit_logs")
        .select("*")
        .eq("id", body.auditId)
        .eq("tenant_id", id)
        .maybeSingle();
      if (oneErr) {
        logServer("admin undo by id", oneErr);
        return fail("Chưa đọc được nhật ký.", 500);
      }
      targetRow = (one as Record<string, unknown> | null) ?? null;
    }

    const target: AuditLike | null = targetRow
      ? {
          id: String(targetRow.id),
          action: String(targetRow.action ?? ""),
          createdAt: String(targetRow.created_at ?? ""),
          beforeState: (targetRow.before_state as Record<string, unknown>) ?? {},
          afterState: (targetRow.after_state as Record<string, unknown>) ?? {},
        }
      : null;

    const verdict = evaluateUndoTarget({ target, logs });
    if (!verdict.ok) return fail(verdict.error, verdict.status);

    const targetBefore = (target?.beforeState ?? {}) as Record<string, unknown>;
    const targetAfter = (target?.afterState ?? {}) as Record<string, unknown>;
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

    if (Object.keys(revertPatch).length === 0) {
      return fail("Bản ghi này không có dữ liệu cũ để khôi phục.", 400);
    }

    const summaryBase = `Hoàn tác: "${String(targetRow?.summary ?? "")}"`;
    const rpc = await commitPlanPayment(admin, {
      tenantId: id,
      actorEmail: gate.email,
      action: "undo_audit",
      summary: summaryBase,
      tenantPatch: revertPatch,
      payment: null,
      beforeState,
      afterState: {
        ...beforeState,
        ...revertPatch,
        undone_audit_id: String(target?.id),
      },
      note: null,
    });
    if (rpc.error) {
      logServer("admin undo rpc", rpc.error);
      return fail(
        rpcMissing(rpc.error.message)
          ? "Chưa chạy migration RPC admin. Chạy file SQL đợt 1 rồi thử lại."
          : "Chưa hoàn tác được.",
        500,
      );
    }

    let voidedPaymentId: string | null = null;
    if (body?.voidLinkedPayment !== false && targetAfter.payment_id) {
      const pid = String(targetAfter.payment_id);
      const { error: vErr } = await admin
        .from("admin_payment_records")
        .update({
          status: "voided",
          void_reason: "Hoàn tác thao tác vừa lưu",
        })
        .eq("id", pid)
        .eq("tenant_id", id);
      if (vErr) logServer("admin undo void payment", vErr);
      else voidedPaymentId = pid;
    }

    const summary = `${summaryBase}${voidedPaymentId ? " (đã hủy phiếu thu kèm theo)" : ""}`;
    const teachers = await listTeachers(admin).catch(() => []);
    const teacher = teachers.find((item) => item.id === id) ?? null;
    return NextResponse.json({
      ok: true,
      summary,
      voidedPaymentId,
      teacher,
      auditId: rpc.data?.audit_id ?? null,
    });
  }

  let customerEmail = "";
  const ownerId = row.owner_id ? String(row.owner_id) : "";
  if (ownerId) {
    try {
      const userRes = await admin.auth.admin.getUserById(ownerId);
      customerEmail = userRes.data?.user?.email ?? "";
    } catch {
      customerEmail = "";
    }
  }

  const currentPlanStr = String(row.plan_tier ?? "trial");
  const currentPlan = normalizePlanTier(currentPlanStr);
  const currentEndIso = getEffectiveEndIso({
    planTier: currentPlanStr,
    trialEndsAt: row.trial_ends_at ? String(row.trial_ends_at) : null,
    subscriptionEndsAt: row.subscription_ends_at ? String(row.subscription_ends_at) : null,
  });

  const patch: Record<string, unknown> = {};
  let summary = "";
  let paymentToInsert: Record<string, unknown> | null = null;
  const note = noteClip.text;

  if (
    action === "plus" ||
    action === "pro" ||
    action === "extend" ||
    action === "activate_plus" ||
    action === "activate_pro" ||
    action === "upgrade_pro"
  ) {
    const targetPlan: "plus_yearly" | "pro_yearly" =
      action === "plus" || action === "activate_plus"
        ? "plus_yearly"
        : action === "pro" || action === "activate_pro" || action === "upgrade_pro"
          ? "pro_yearly"
          : currentPlan === "pro_yearly"
            ? "pro_yearly"
            : "plus_yearly";

    const keepExpiry =
      Boolean(body?.keepExpiry) &&
      currentEndIso !== null &&
      new Date(currentEndIso).getTime() > now.getTime();

    let periodStartIso: string;
    let periodEndIso: string;
    let monthsVal: number | null;

    if (keepExpiry && currentEndIso) {
      periodStartIso = now.toISOString();
      periodEndIso = currentEndIso;
      monthsVal = null;
    } else {
      const months = Math.max(1, Math.min(60, Math.round(Number(body?.months ?? 12) || 12)));
      const stack = action === "upgrade_pro" ? false : (body?.stackFromCurrent ?? true);
      const nextPeriod = computeNextPeriod({
        currentEndIso,
        currentPlan: currentPlanStr,
        months,
        stackFromCurrent: stack,
        now,
      });
      periodStartIso = nextPeriod.periodStartIso;
      periodEndIso = nextPeriod.periodEndIso;
      monthsVal = months;
    }

    patch.plan_tier = targetPlan;
    patch.subscription_ends_at = periodEndIso;
    patch.is_suspended = false;
    patch.suspended_reason = null;

    const cycle: BillingCycle =
      body?.billingCycle ??
      (action === "upgrade_pro" ? "upgrade" : action === "extend" ? "renewal" : "first_year");

    let latestPlusCycle: string | null = null;
    if (cycle === "upgrade" && keepExpiry) {
      const { data: plusPays, error: plusErr } = await admin
        .from("admin_payment_records")
        .select("billing_cycle, plan_tier, paid_at, status")
        .eq("tenant_id", id)
        .eq("status", "confirmed")
        .order("paid_at", { ascending: false })
        .limit(20);
      if (plusErr) {
        logServer("admin plus cycle", plusErr);
        return fail("Chưa đọc được phiếu Plus gần nhất.", 500);
      }
      const latestPlus = (plusPays ?? []).find((item) => {
        const tier = normalizePlanTier(String(item.plan_tier ?? ""));
        return tier === "plus_yearly";
      });
      latestPlusCycle = latestPlus?.billing_cycle ? String(latestPlus.billing_cycle) : null;
    }

    const defaultAmt =
      cycle === "upgrade"
        ? suggestPlusToProAmount({ keepExpiry, latestPlusCycle })
        : defaultAmountForPlan(targetPlan, cycle, monthsVal ?? 12);

    const parsedAmount = parseAmountVnd(body?.amountVnd, { required: false });
    if (!parsedAmount.ok) return fail(parsedAmount.error, 400);
    const amountVnd = parsedAmount.amount ?? defaultAmt;

    summary = keepExpiry
      ? `Nâng cấp ${planDisplayName(targetPlan)} (giữ hạn ${formatVnDay(periodEndIso)})`
      : `${
          action === "upgrade_pro"
            ? "Nâng cấp"
            : action === "extend"
              ? "Gia hạn"
              : "Kích hoạt"
        } ${planDisplayName(targetPlan)} (${monthsVal} tháng) đến ${formatVnDay(periodEndIso)}`;

    if (body?.recordPayment !== false) {
      const paidAtIso = parsePaidAtIso(body?.paidAt, now);
      if (!paidAtIso) return fail("Ngày thu không hợp lệ.", 400);
      paymentToInsert = {
        receipt_code: makeReceiptCode(now),
        tenant_id: id,
        action:
          action === "upgrade_pro"
            ? "upgrade_pro"
            : action === "extend"
              ? "extend"
              : targetPlan === "pro_yearly"
                ? "activate_pro"
                : "activate_plus",
        plan_tier: targetPlan,
        billing_cycle: cycle,
        amount_vnd: cycle === "free" ? 0 : amountVnd,
        payment_method: body?.paymentMethod ?? "bank_transfer",
        transfer_ref: transferClip.text || null,
        status: "confirmed",
        paid_at: paidAtIso,
        period_start: periodStartIso,
        period_end: periodEndIso,
        months: monthsVal,
        note: note || null,
        customer_snapshot: {
          name: String(row.name ?? ""),
          email: customerEmail,
          phone: String(row.phone ?? ""),
          subject: String(row.subject ?? ""),
        },
        issuer_snapshot: body?.issuerSnapshot ?? {},
        created_by_email: gate.email,
      };
    }
  } else if (action === "trial" || action === "add_days") {
    const parsedDays = parseDaysValue(body?.days, 30);
    if (!parsedDays.ok) return fail(parsedDays.error, 400);
    const days = parsedDays.days;
    const baseDate =
      currentEndIso && new Date(currentEndIso).getTime() > now.getTime()
        ? new Date(currentEndIso)
        : now;
    const nextIso = addDaysVn(baseDate, days).toISOString();

    if (action === "trial" || currentPlan === "trial") {
      patch.plan_tier = "trial";
      patch.trial_ends_at = nextIso;
    } else {
      patch.subscription_ends_at = nextIso;
    }
    patch.is_suspended = false;
    patch.suspended_reason = null;
    summary = `${days >= 0 ? `Cộng ${days}` : `Trừ ${Math.abs(days)}`} ngày (hết hạn mới: ${formatVnDay(nextIso)})`;
  } else if (action === "set_expiry" || action === "set_plan_expiry") {
    const targetIso = body?.targetDate ? parseVnDateEndIso(body.targetDate) : null;
    if (!targetIso) {
      return fail("Ngày hết hạn không hợp lệ (YYYY-MM-DD).", 400);
    }
    const nextPlan =
      action === "set_plan_expiry" && body?.planTier
        ? normalizePlanTier(body.planTier)
        : currentPlan;
    patch.plan_tier = nextPlan;
    if (nextPlan === "trial") {
      patch.trial_ends_at = targetIso;
    } else {
      patch.subscription_ends_at = targetIso;
    }
    summary = `Chỉnh tay: ${planDisplayName(nextPlan)} · hạn ${formatVnDay(targetIso)}`;
  } else if (action === "suspend") {
    const reason = reasonClip.text || note || "Tạm khóa bởi quản trị viên";
    patch.is_suspended = true;
    patch.suspended_reason = reason;
    summary = `Tạm khóa tài khoản: ${reason}`;
  } else if (action === "resume") {
    patch.is_suspended = false;
    patch.suspended_reason = null;
    summary = "Mở lại tài khoản";
  } else if (action === "expire") {
    const pastIso = new Date(now.getTime() - 1000).toISOString();
    if (currentPlan === "trial") patch.trial_ends_at = pastIso;
    else patch.subscription_ends_at = pastIso;
    summary = "Đưa tài khoản về hết hạn";
  } else if (action === "update_note") {
    patch.admin_note = adminNoteClip.text || null;
    summary = "Cập nhật ghi chú nội bộ";
  } else {
    return fail("Thao tác không hợp lệ.", 400);
  }

  if (paymentToInsert) {
    const sinceIso = new Date(now.getTime() - 8000).toISOString();
    const { data: recent, error: recentErr } = await admin
      .from("admin_payment_records")
      .select("id, receipt_code, amount_vnd, action, paid_at, created_at, note")
      .eq("tenant_id", id)
      .gte("created_at", sinceIso)
      .order("created_at", { ascending: false })
      .limit(10);
    if (recentErr) {
      logServer("admin duplicate payment check", recentErr);
      return fail("Chưa kiểm tra được phiếu vừa tạo.", 500);
    }
    const dup = (recent ?? []).find((item) => {
      return (
        String(item.action) === String(paymentToInsert?.action) &&
        Number(item.amount_vnd) === Number(paymentToInsert?.amount_vnd) &&
        String(item.paid_at) === String(paymentToInsert?.paid_at)
      );
    });
    if (dup) {
      return fail("Phiếu này vừa được ghi. Không tạo thêm phiếu trùng.", 409);
    }
  }

  const rpc = await commitPlanPayment(admin, {
    tenantId: id,
    actorEmail: gate.email,
    action,
    summary,
    tenantPatch: patch,
    payment: paymentToInsert,
    beforeState,
    afterState: { ...beforeState, ...patch },
    note: note || null,
  });

  if (rpc.error || !rpc.data) {
    logServer("admin plan rpc", rpc.error);
    return fail(
      rpc.error && rpcMissing(rpc.error.message)
        ? "Chưa chạy migration RPC admin. Chạy file SQL đợt 1 rồi thử lại."
        : "Chưa lưu được thay đổi gói.",
      500,
    );
  }

  const createdPayment = rpc.data.payment
    ? mapPaymentRow(rpc.data.payment as Record<string, unknown>)
    : null;

  const teachers = await listTeachers(admin).catch(() => []);
  const teacher = teachers.find((item) => item.id === id) ?? null;

  return NextResponse.json({
    ok: true,
    summary,
    payment: createdPayment,
    auditId: rpc.data.audit_id ?? null,
    teacher,
  });
}
