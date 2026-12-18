import type { SupabaseClient } from "@supabase/supabase-js";
import { addMonths, planExpired } from "@/lib/plans";

export type TeacherRow = {
  id: string;
  ownerId: string | null;
  name: string;
  email: string;
  phone: string;
  subject: string;
  planTier: string;
  trialEndsAt: string | null;
  subscriptionEndsAt: string | null;
  classCount: number;
  studentCount: number;
  expired: boolean;
};

type TenantRecord = Record<string, string | number | null>;

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

export function mapTeacher(
  tenant: TenantRecord,
  email: string,
  classCount: number,
  studentCount: number,
): TeacherRow {
  const planTier = text(tenant.plan_tier) || "trial";
  const trialEndsAt = text(tenant.trial_ends_at) || null;
  const subscriptionEndsAt = text(tenant.subscription_ends_at) || null;
  return {
    id: text(tenant.id),
    ownerId: text(tenant.owner_id) || null,
    name: text(tenant.name) || text(tenant.teacher_name) || "Chưa có tên",
    email,
    phone: text(tenant.phone) || text(tenant.zalo_phone),
    subject: text(tenant.subject),
    planTier,
    trialEndsAt,
    subscriptionEndsAt,
    classCount,
    studentCount,
    expired: planExpired({ planTier, trialEndsAt, subscriptionEndsAt }),
  };
}

async function listAuthEmails(admin: SupabaseClient) {
  const emails = new Map<string, string>();
  for (let page = 1; page <= 20; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    for (const user of data.users) {
      if (user.email) emails.set(user.id, user.email);
    }
    if (data.users.length < 200) break;
  }
  return emails;
}

export async function listTeachers(admin: SupabaseClient): Promise<TeacherRow[]> {
  const [emails, tenantsResult, classesResult, studentsResult] = await Promise.all([
    listAuthEmails(admin),
    admin.from("tenants").select("*"),
    admin.from("classes").select("id, owner_id"),
    admin.from("students").select("id, owner_id"),
  ]);
  if (tenantsResult.error) throw tenantsResult.error;

  const classCount = new Map<string, number>();
  for (const row of classesResult.data ?? []) {
    const ownerId = (row as { owner_id?: string }).owner_id;
    if (!ownerId) continue;
    classCount.set(ownerId, (classCount.get(ownerId) ?? 0) + 1);
  }
  const studentCount = new Map<string, number>();
  for (const row of studentsResult.data ?? []) {
    const ownerId = (row as { owner_id?: string }).owner_id;
    if (!ownerId) continue;
    studentCount.set(ownerId, (studentCount.get(ownerId) ?? 0) + 1);
  }

  return ((tenantsResult.data ?? []) as TenantRecord[])
    .map((tenant) => {
      const ownerId = text(tenant.owner_id);
      return mapTeacher(
        tenant,
        emails.get(ownerId) || text(tenant.email),
        ownerId ? classCount.get(ownerId) ?? 0 : 0,
        ownerId ? studentCount.get(ownerId) ?? 0 : 0,
      );
    })
    .sort((a, b) => a.name.localeCompare(b.name, "vi"));
}

export async function applyPlanAction(admin: SupabaseClient, tenantId: string, action: string) {
  const { data, error } = await admin.from("tenants").select("plan_tier, trial_ends_at, subscription_ends_at").eq("id", tenantId).limit(1);
  if (error) throw error;
  const current = (data?.[0] ?? null) as {
    plan_tier?: string | null;
    trial_ends_at?: string | null;
    subscription_ends_at?: string | null;
  } | null;
  if (!current) return { error: "Không thấy giáo viên này." as const };

  const now = new Date();
  let patch: Record<string, string> = {};

  if (action === "plus") {
    patch = { plan_tier: "plus_yearly", subscription_ends_at: addMonths(now, 12).toISOString() };
  } else if (action === "pro") {
    patch = { plan_tier: "pro_yearly", subscription_ends_at: addMonths(now, 12).toISOString() };
  } else if (action === "extend") {
    const currentEnd = current.subscription_ends_at ? new Date(current.subscription_ends_at) : null;
    const base = currentEnd && currentEnd.getTime() > now.getTime() ? currentEnd : now;
    patch = { subscription_ends_at: addMonths(base, 12).toISOString() };
  } else if (action === "trial") {
    const currentEnd = current.trial_ends_at ? new Date(current.trial_ends_at) : null;
    const base = currentEnd && currentEnd.getTime() > now.getTime() ? currentEnd : now;
    patch = {
      plan_tier: "trial",
      trial_ends_at: new Date(base.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    };
  } else if (action === "expire") {
    const stamp = now.toISOString();
    patch = { plan_tier: "trial", trial_ends_at: stamp, subscription_ends_at: stamp };
  } else {
    return { error: "Thao tác không hợp lệ." as const };
  }

  let updated = await admin.from("tenants").update(patch).eq("id", tenantId).select("*").limit(1);
  if (updated.error && action === "plus" && /check|plan_tier/i.test(updated.error.message)) {
    updated = await admin
      .from("tenants")
      .update({ ...patch, plan_tier: "classroom_yearly" })
      .eq("id", tenantId)
      .select("*")
      .limit(1);
  }
  if (updated.error) throw updated.error;
  return { row: (updated.data?.[0] ?? null) as Record<string, string | number | null> | null };
}
