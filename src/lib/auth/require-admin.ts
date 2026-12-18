import { NextResponse } from "next/server";
import { isAdminEmail } from "@/lib/auth/admin";
import { createClient } from "@/lib/supabase/server";

export async function requireAdmin() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const email = data.user?.email;
  if (!data.user || !isAdminEmail(email)) {
    return { ok: false as const, response: NextResponse.json({ error: "Không thấy trang này." }, { status: 404 }) };
  }
  return { ok: true as const, email: email ?? "" };
}
