export type AuditLike = {
  id: string;
  action: string;
  createdAt: string;
  beforeState?: Record<string, unknown> | null;
  afterState?: Record<string, unknown> | null;
};

export function undoneAuditIds(logs: AuditLike[]): Set<string> {
  const ids = new Set<string>();
  for (const log of logs) {
    const undone = log.afterState?.undone_audit_id;
    if (undone) ids.add(String(undone));
  }
  return ids;
}

export function logChangesTenant(log: AuditLike): boolean {
  if (log.action === "undo_audit" || log.action === "void_payment") return true;
  const before = log.beforeState ?? {};
  const after = log.afterState ?? {};
  return (
    "plan_tier" in before ||
    "plan_tier" in after ||
    "subscription_ends_at" in before ||
    "subscription_ends_at" in after ||
    "trial_ends_at" in before ||
    "trial_ends_at" in after ||
    "is_suspended" in before ||
    "is_suspended" in after ||
    "admin_note" in before ||
    "admin_note" in after
  );
}

export function evaluateUndoTarget(opts: {
  target: AuditLike | null;
  logs: AuditLike[];
}): { ok: true } | { ok: false; status: 404 | 409; error: string } {
  if (!opts.target) {
    return { ok: false, status: 404, error: "Không tìm thấy thao tác phù hợp để hoàn tác." };
  }
  const undone = undoneAuditIds(opts.logs);
  if (undone.has(opts.target.id)) {
    return { ok: false, status: 409, error: "Thao tác này đã được hoàn tác rồi." };
  }
  const targetTime = new Date(opts.target.createdAt).getTime();
  const newer = opts.logs.some((log) => {
    if (log.id === opts.target?.id) return false;
    const t = new Date(log.createdAt).getTime();
    return Number.isFinite(t) && t > targetTime && logChangesTenant(log);
  });
  if (newer) {
    return {
      ok: false,
      status: 409,
      error: "Đã có thao tác mới hơn. Hoàn tác thao tác mới nhất trước.",
    };
  }
  return { ok: true };
}

export function findAuditByPaymentId(logs: AuditLike[], paymentId: string): AuditLike | null {
  for (const log of logs) {
    if (String(log.afterState?.payment_id ?? "") === paymentId) return log;
  }
  return null;
}
