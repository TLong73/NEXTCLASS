import { planExpired, type PlanTier } from "@/lib/plans";

export type PlanAccessInput = {
  planTier?: string | null;
  trialEndsAt?: string | null;
  subscriptionEndsAt?: string | null;
  trialStartedAt?: string | null;
};

export function trialEndsFromStart(trialStartedAt: string | null | undefined): string | null {
  if (!trialStartedAt) return null;
  const start = new Date(trialStartedAt).getTime();
  if (!Number.isFinite(start)) return null;
  return new Date(start + 30 * 24 * 60 * 60 * 1000).toISOString();
}

export function canMutateWorkspace(input: PlanAccessInput | null | undefined, now = Date.now()): boolean {
  if (!input) return true;
  const trialEndsAt = input.trialEndsAt || trialEndsFromStart(input.trialStartedAt);
  return !planExpired(
    {
      planTier: (input.planTier as PlanTier | undefined) ?? "trial",
      trialEndsAt,
      subscriptionEndsAt: input.subscriptionEndsAt ?? null,
    },
    now,
  );
}

export const READ_ONLY_MESSAGE = "Tài khoản đã hết hạn. Đang ở chế độ chỉ xem. Gia hạn để ghi dữ liệu mới.";
