import type { SupabaseClient, User } from "@supabase/supabase-js";

export type SignupProfile = {
  name?: string;
  subject?: string;
  phone?: string;
};

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export async function ensureTenant(supabase: SupabaseClient, user: User, extra?: SignupProfile) {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const name = text(extra?.name) || text(meta.full_name) || text(meta.name) || "Giáo viên";
  const subject = text(extra?.subject) || text(meta.subject) || "Toán";
  const phone = text(extra?.phone) || text(meta.phone);
  const email = user.email ?? "";
  const trialEnds = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

  const { data: existing, error: readError } = await supabase
    .from("tenants")
    .select("id, phone, subject, name")
    .eq("owner_id", user.id)
    .limit(1);

  if (readError) throw readError;

  if (existing && existing.length > 0) {
    const row = existing[0] as {
      id: string;
      phone?: string | null;
      subject?: string | null;
      name?: string | null;
    };
    const patch: Record<string, string> = {};
    if (extra?.name && !text(row.name)) patch.name = name;
    if (extra?.subject && !text(row.subject)) patch.subject = subject;
    if (phone && !text(row.phone)) patch.phone = phone;
    if (email) patch.email = email;
    if (Object.keys(patch).length > 0) {
      await supabase.from("tenants").update(patch).eq("id", row.id);
    }
    return row.id;
  }

  const full = {
    owner_id: user.id,
    name,
    email,
    subject,
    phone: phone || "Chưa có",
    plan_tier: "trial",
    trial_ends_at: trialEnds,
    is_active: true,
    invoice_title: "PHIẾU BÁO HỌC PHÍ",
    transfer_template: "[Ten Hoc Sinh] [Ma Lop]",
  };

  let inserted = await supabase.from("tenants").insert(full).select("id").limit(1);
  if (inserted.error && /column|schema cache/i.test(inserted.error.message)) {
    inserted = await supabase
      .from("tenants")
      .insert({
        owner_id: user.id,
        name,
        email,
        subject,
        phone: phone || "Chưa có",
        plan_tier: "trial",
        trial_ends_at: trialEnds,
      })
      .select("id")
      .limit(1);
  }
  if (inserted.error && /duplicate|unique/i.test(inserted.error.message)) {
    const again = await supabase.from("tenants").select("id").eq("owner_id", user.id).limit(1);
    return (again.data?.[0] as { id: string } | undefined)?.id ?? null;
  }
  if (inserted.error) throw inserted.error;
  return (inserted.data?.[0] as { id: string } | undefined)?.id ?? null;
}
