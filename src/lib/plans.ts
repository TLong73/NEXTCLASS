export type PlanTier = "trial" | "plus" | "pro" | "plus_yearly" | "pro_yearly" | "classroom_yearly";

export function isPlusTier(tier: string | null | undefined) {
  return tier === "plus" || tier === "plus_yearly" || tier === "classroom_yearly";
}

export function isProTier(tier: string | null | undefined) {
  return tier === "pro" || tier === "pro_yearly";
}

export function daysUntil(iso: string | null | undefined, now = Date.now()) {
  if (!iso) return 0;
  const end = new Date(iso).getTime();
  if (Number.isNaN(end)) return 0;
  return Math.max(0, Math.ceil((end - now) / (24 * 60 * 60 * 1000)));
}

export function planExpired(input: {
  planTier: string | null | undefined;
  trialEndsAt: string | null | undefined;
  subscriptionEndsAt: string | null | undefined;
}, now = Date.now()) {
  if (isPlusTier(input.planTier) || isProTier(input.planTier)) {
    if (!input.subscriptionEndsAt) return false;
    return new Date(input.subscriptionEndsAt).getTime() < now;
  }
  if (!input.trialEndsAt) return false;
  return new Date(input.trialEndsAt).getTime() < now;
}

export function planBadge(input: {
  planTier: string | null | undefined;
  trialEndsAt: string | null | undefined;
  subscriptionEndsAt: string | null | undefined;
}) {
  if (planExpired(input)) return "Hết hạn";
  if (isProTier(input.planTier)) return "NextClass Pro";
  if (isPlusTier(input.planTier)) return "NextClass Plus";
  if (!input.trialEndsAt) return "Dùng thử";
  const left = daysUntil(input.trialEndsAt);
  return `Dùng thử • Còn ${left} ngày`;
}

export function planLabel(tier: string | null | undefined) {
  if (isProTier(tier)) return "NextClass Pro";
  if (isPlusTier(tier)) return "NextClass Plus";
  return "Dùng thử";
}

export function formatViDay(iso: string | null | undefined) {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${day}/${month}/${date.getFullYear()}`;
}

export function addMonths(from: Date, months: number) {
  const next = new Date(from);
  next.setMonth(next.getMonth() + months);
  return next;
}
