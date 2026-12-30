import type { SupabaseClient } from "@supabase/supabase-js";

export type PlanPaymentRpcResult = {
  ok?: boolean;
  tenant_id?: string;
  audit_id?: string;
  payment?: Record<string, unknown> | null;
};

export async function commitPlanPayment(
  admin: SupabaseClient,
  args: {
    tenantId: string;
    actorEmail: string;
    action: string;
    summary: string;
    tenantPatch: Record<string, unknown>;
    payment: Record<string, unknown> | null;
    beforeState: Record<string, unknown>;
    afterState: Record<string, unknown>;
    note: string | null;
  },
): Promise<{ data: PlanPaymentRpcResult | null; error: { message: string } | null }> {
  const { data, error } = await admin.rpc("admin_commit_plan_payment", {
    p_tenant_id: args.tenantId,
    p_actor_email: args.actorEmail,
    p_action: args.action,
    p_summary: args.summary,
    p_tenant_patch: args.tenantPatch,
    p_payment: args.payment,
    p_before_state: args.beforeState,
    p_after_state: args.afterState,
    p_note: args.note,
  });
  return { data: (data ?? null) as PlanPaymentRpcResult | null, error };
}

export function rpcMissing(message: string): boolean {
  return /admin_commit_plan_payment|schema cache|could not find the function/i.test(message);
}
