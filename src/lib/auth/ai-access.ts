import { createClient } from "@/lib/supabase/server";

export async function assertCanUseAi() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: false as const, status: 401, error: "Đăng nhập lại rồi thử." };

  const { data: rows, error } = await supabase
    .from("tenants")
    .select("plan_tier, trial_ends_at, subscription_ends_at")
    .eq("owner_id", data.user.id)
    .limit(1);
  if (error || !rows?.[0]) {
    return { ok: false as const, status: 403, error: "Chưa thấy gói của thầy cô." };
  }

  const { canMutateWorkspace, READ_ONLY_MESSAGE } = await import("@/lib/plan-access");
  if (
    !canMutateWorkspace({
      planTier: rows[0].plan_tier ? String(rows[0].plan_tier) : "trial",
      trialEndsAt: rows[0].trial_ends_at ? String(rows[0].trial_ends_at) : null,
      subscriptionEndsAt: rows[0].subscription_ends_at ? String(rows[0].subscription_ends_at) : null,
    })
  ) {
    return { ok: false as const, status: 403, error: READ_ONLY_MESSAGE };
  }

  const tier = String(rows[0].plan_tier ?? "");
  const trialEnds = rows[0].trial_ends_at ? new Date(String(rows[0].trial_ends_at)).getTime() : 0;
  const trialOpen = tier === "trial" && trialEnds > Date.now();
  if (tier === "pro_yearly" || trialOpen) return { ok: true as const };
  return { ok: false as const, status: 403, error: "Phần này mở trong gói Pro hoặc 30 ngày dùng thử." };
}
