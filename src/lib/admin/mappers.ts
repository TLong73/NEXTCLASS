import { normalizePlanTier, type AuditLogEntry, type PaymentRecord } from "./billing";

export function mapPaymentRow(row: Record<string, unknown>): PaymentRecord {
  const tenantRel = row.tenants as { name?: string; phone?: string } | null | undefined;
  const rawCustomer = row.customer_snapshot as Partial<PaymentRecord["customerSnapshot"]> | null | undefined;
  return {
    id: String(row.id ?? ""),
    receiptCode: String(row.receipt_code ?? ""),
    tenantId: String(row.tenant_id ?? ""),
    teacherName: tenantRel?.name ?? undefined,
    teacherPhone: tenantRel?.phone ?? undefined,
    action: String(row.action ?? ""),
    planTier: normalizePlanTier(String(row.plan_tier ?? "trial")),
    billingCycle: (row.billing_cycle as PaymentRecord["billingCycle"]) ?? "first_year",
    amountVnd: Number(row.amount_vnd ?? 0),
    paymentMethod: (row.payment_method as PaymentRecord["paymentMethod"]) ?? "bank_transfer",
    transferRef: row.transfer_ref ? String(row.transfer_ref) : null,
    status: row.status === "voided" ? "voided" : "confirmed",
    voidReason: row.void_reason ? String(row.void_reason) : null,
    paidAt: String(row.paid_at ?? row.created_at ?? ""),
    periodStart: row.period_start ? String(row.period_start) : null,
    periodEnd: row.period_end ? String(row.period_end) : null,
    months: typeof row.months === "number" ? row.months : null,
    note: row.note ? String(row.note) : null,
    customerSnapshot: {
      name: rawCustomer?.name ?? tenantRel?.name ?? "",
      email: rawCustomer?.email ?? "",
      phone: rawCustomer?.phone ?? tenantRel?.phone ?? "",
      subject: rawCustomer?.subject ?? "",
    },
    issuerSnapshot: (row.issuer_snapshot as PaymentRecord["issuerSnapshot"]) ?? {},
    createdByEmail: row.created_by_email ? String(row.created_by_email) : null,
    createdAt: String(row.created_at ?? ""),
  };
}

export function mapAuditRow(row: Record<string, unknown>): AuditLogEntry {
  return {
    id: String(row.id ?? ""),
    tenantId: String(row.tenant_id ?? ""),
    actorEmail: row.actor_email ? String(row.actor_email) : null,
    action: String(row.action ?? ""),
    summary: String(row.summary ?? ""),
    beforeState: (row.before_state as Record<string, unknown>) ?? {},
    afterState: (row.after_state as Record<string, unknown>) ?? {},
    note: row.note ? String(row.note) : null,
    createdAt: String(row.created_at ?? ""),
  };
}
