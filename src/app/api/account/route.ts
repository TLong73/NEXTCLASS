import { NextResponse } from "next/server";
import { isAdminEmail } from "@/lib/auth/admin";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });

  const { data: rows } = await supabase.from("tenants").select("*").eq("owner_id", user.id).limit(1);
  const tenant = (rows?.[0] ?? null) as Record<string, string | null> | null;
  const meta = (user.user_metadata ?? {}) as Record<string, string | undefined>;
  const rawHonorific = tenant?.honorific;
  const honorific = rawHonorific === "thay" || rawHonorific === "co" ? rawHonorific : null;

  return NextResponse.json({
    email: user.email ?? tenant?.email ?? "",
    name: tenant?.name || tenant?.teacher_name || meta.full_name || meta.name || "",
    phone: tenant?.phone || tenant?.zalo_phone || meta.phone || "",
    subject: tenant?.subject || meta.subject || "Toán",
    honorific,
    planTier: tenant?.plan_tier === "classroom_yearly" ? "plus_yearly" : tenant?.plan_tier || "trial",
    trialEndsAt: tenant?.trial_ends_at ?? null,
    subscriptionEndsAt: tenant?.subscription_ends_at ?? null,
    bankBin: tenant?.bank_bin ?? "",
    bankAccount: tenant?.bank_account ?? "",
    avatarUrl: meta.avatar_url || meta.picture || "",
    isAdmin: isAdminEmail(user.email),
  });
}
