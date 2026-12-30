import { createClient } from "@/lib/supabase/server";
import { canMutateWorkspace, READ_ONLY_MESSAGE } from "@/lib/plan-access";

export async function assertTeacherCanWrite() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: false as const, status: 401, error: "Đăng nhập lại rồi thử." };

  const { data: rows, error } = await supabase
    .from("tenants")
    .select("plan_tier, trial_ends_at, subscription_ends_at")
    .eq("owner_id", data.user.id)
    .limit(1);
  if (error || !rows?.[0]) {
    return { ok: false as const, status: 403, error: "Chưa thấy hồ sơ lớp." };
  }

  const row = rows[0] as {
    plan_tier?: string | null;
    trial_ends_at?: string | null;
    subscription_ends_at?: string | null;
  };
  if (
    !canMutateWorkspace({
      planTier: row.plan_tier,
      trialEndsAt: row.trial_ends_at,
      subscriptionEndsAt: row.subscription_ends_at,
    })
  ) {
    return { ok: false as const, status: 403, error: READ_ONLY_MESSAGE };
  }
  return { ok: true as const, userId: data.user.id };
}
