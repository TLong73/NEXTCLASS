import { NextResponse } from "next/server";
import {
  addDaysVn,
  computeNextPeriod,
  defaultAmountForPlan,
  formatVnDay,
  getEffectiveEndIso,
  makeReceiptCode,
  normalizePlanTier,
  parseVnDateEndIso,
  planDisplayName,
  toVnDateKey,
  type BillingCycle,
  type PaymentMethod,
} from "@/lib/admin/billing";
import { mapAuditRow, mapPaymentRow } from "@/lib/admin/mappers";
import { requireAdmin } from "@/lib/auth/require-admin";
import { listTeachers } from "@/lib/auth/tenant-rows";
import { createAdminClient } from "@/lib/supabase/admin";

type RouteContext = { params: Promise<{ id: string }> };

function parsePaidAtIso(raw: string | undefined, fallback: Date): string {
  if (!raw || !raw.trim()) return fallback.toISOString();
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    // Nếu là ngày hôm nay (giờ VN) thì giữ đúng giờ phút thực tế lúc lưu
    if (trimmed === toVnDateKey(fallback)) return fallback.toISOString();
    // Nếu chọn ngày khác mà không nhập giờ thì để 00:00 (tránh bịa 12:00)
    const parsedVn = new Date(`${trimmed}T00:00:00+07:00`);
    return Number.isNaN(parsedVn.getTime()) ? fallback.toISOString() : parsedVn.toISOString();
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? fallback.toISOString() : parsed.toISOString();
}

export async function GET(_request: Request, context: RouteContext) {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.response;

  const { id } = await context.params;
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
    const rawMsg = pErr?.message || aErr?.message || "";
    const denied = /permission denied/i.test(rawMsg);
    return NextResponse.json(
      {
        error: denied
          ? "Chưa cấp quyền GRANT cho bảng admin_payment_records / admin_audit_logs."
          : rawMsg || "Chưa đọc được lịch sử.",
      },
      { status: 500 },
    );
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
}

export async function POST(request: Request, context: RouteContext) {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.response;

  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as ActionBody | null;
  const action = String(body?.action ?? "").trim();
  if (!action) {
    return NextResponse.json({ error: "Thiếu thao tác." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: tenant, error: fetchErr } = await admin
    .from("tenants")
    .select("*")
    .eq("id", id)
    .single();

  if (fetchErr || !tenant) {
    return NextResponse.json({ error: "Không tìm thấy giáo viên." }, { status: 404 });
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

  // --- Hoàn tác thao tác từ admin_audit_logs ---
  if (action === "undo_audit") {
    const { data: logs, error: logErr } = await admin
      .from("admin_audit_logs")
      .select("*")
      .eq("tenant_id", id)
      .order("created_at", { ascending: false })
      .limit(30);

    if (logErr) {
      return NextResponse.json({ error: logErr.message }, { status: 500 });
    }

    const candidates = (logs ?? []) as Array<Record<string, unknown>>;
    const alreadyUndoneIds = new Set(
      candidates
        .map((c) => {
          const after = c.after_state as Record<string, unknown> | null | undefined;
          return after?.undone_audit_id ? String(after.undone_audit_id) : "";
        })
        .filter(Boolean),
    );

    const target = body?.auditId
      ? candidates.find((c) => String(c.id) === body.auditId)
      : candidates.find((c) => {
          const before = c.before_state as Record<string, unknown> | null | undefined;
          return (
            String(c.action) !== "undo_audit" &&
            before &&
            "plan_tier" in before &&
            !alreadyUndoneIds.has(String(c.id))
          );
        });

    if (!target) {
      return NextResponse.json({ error: "Không tìm thấy thao tác phù hợp để hoàn tác." }, { status: 404 });
    }
    if (alreadyUndoneIds.has(String(target.id))) {
      return NextResponse.json({ error: "Thao tác này đã được hoàn tác rồi." }, { status: 409 });
    }

    const targetBefore = (target.before_state ?? {}) as Record<string, unknown>;
    const targetAfter = (target.after_state ?? {}) as Record<string, unknown>;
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
      return NextResponse.json({ error: "Bản ghi này không có dữ liệu cũ để khôi phục." }, { status: 400 });
    }

    const { error: revErr } = await admin.from("tenants").update(revertPatch).eq("id", id);
    if (revErr) {
      return NextResponse.json({ error: `Chưa hoàn tác được: ${revErr.message}` }, { status: 500 });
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
      if (!vErr) voidedPaymentId = pid;
    }

    const summary = `Hoàn tác: "${String(target.summary ?? "")}"${
      voidedPaymentId ? " (đã hủy phiếu thu kèm theo)" : ""
    }`;

    await admin.from("admin_audit_logs").insert({
      tenant_id: id,
      actor_email: gate.email,
      action: "undo_audit",
      summary,
      before_state: beforeState,
      after_state: {
        ...beforeState,
        ...revertPatch,
        undone_audit_id: String(target.id),
        voided_payment_id: voidedPaymentId,
      },
      note: null,
    });

    const teachers = await listTeachers(admin).catch(() => []);
    const teacher = teachers.find((item) => item.id === id) ?? null;
    return NextResponse.json({ ok: true, summary, voidedPaymentId, teacher });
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
  const note = typeof body?.note === "string" ? body.note.trim() : "";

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
    const defaultAmt =
      cycle === "upgrade"
        ? keepExpiry
          ? 700_000
          : 2_000_000
        : defaultAmountForPlan(targetPlan, cycle, monthsVal ?? 12);
    const amountVnd =
      typeof body?.amountVnd === "number" && Number.isFinite(body.amountVnd)
        ? Math.round(body.amountVnd)
        : defaultAmt;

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
        transfer_ref: body?.transferRef?.trim() || null,
        status: "confirmed",
        paid_at: parsePaidAtIso(body?.paidAt, now),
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
    const days = Math.max(-365, Math.min(730, Math.round(Number(body?.days ?? 30) || 30)));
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
      return NextResponse.json(
        { error: "Ngày hết hạn không hợp lệ (YYYY-MM-DD)." },
        { status: 400 },
      );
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
    const reason = body?.reason?.trim() || note || "Tạm khóa bởi quản trị viên";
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
    patch.admin_note = typeof body?.adminNote === "string" ? body.adminNote.trim() || null : null;
    summary = "Cập nhật ghi chú nội bộ";
  } else {
    return NextResponse.json({ error: "Thao tác không hợp lệ." }, { status: 400 });
  }

  const { error: updateErr } = await admin.from("tenants").update(patch).eq("id", id);
  if (updateErr) {
    const msg = updateErr.message ?? "";
    const constraint = /check|plan_tier/i.test(msg);
    const missingCol = /column .* does not exist/i.test(msg);
    return NextResponse.json(
      {
        error: constraint
          ? "Bảng tenants chưa nhận gói plus_yearly. Chạy phần cuối supabase/schema.sql trên Supabase rồi thử lại."
          : missingCol
            ? "Bảng tenants chưa có cột is_suspended / admin_note. Chạy migration SQL admin trước."
            : `Chưa cập nhật được gói: ${msg}`,
      },
      { status: 500 },
    );
  }

  let createdPayment = null;
  if (paymentToInsert) {
    let lastErr: { code?: string; message?: string } | null = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const payload =
        attempt === 0
          ? paymentToInsert
          : { ...paymentToInsert, receipt_code: makeReceiptCode(new Date()) };
      const { data: insertedPay, error: payErr } = await admin
        .from("admin_payment_records")
        .insert(payload)
        .select("*")
        .single();
      if (!payErr && insertedPay) {
        createdPayment = mapPaymentRow(insertedPay as Record<string, unknown>);
        lastErr = null;
        break;
      }
      lastErr = payErr;
      if (payErr?.code !== "23505") break;
    }

    if (lastErr) {
      return NextResponse.json(
        { error: `Đã đổi gói nhưng chưa lưu được phiếu thu: ${lastErr.message ?? ""}` },
        { status: 500 },
      );
    }
  }

  let auditId: string | null = null;
  const { data: insertedAudit, error: auditErr } = await admin
    .from("admin_audit_logs")
    .insert({
      tenant_id: id,
      actor_email: gate.email,
      action,
      summary,
      before_state: beforeState,
      after_state: {
        ...beforeState,
        ...patch,
        ...(createdPayment ? { payment_id: createdPayment.id } : {}),
      },
      note: note || null,
    })
    .select("id")
    .single();
  if (auditErr) {
    console.error("admin_audit_logs insert failed:", auditErr.message);
  } else if (insertedAudit?.id) {
    auditId = String(insertedAudit.id);
  }

  const teachers = await listTeachers(admin).catch(() => []);
  const teacher = teachers.find((item) => item.id === id) ?? null;

  return NextResponse.json({
    ok: true,
    summary,
    payment: createdPayment,
    auditId,
    teacher,
  });
}
