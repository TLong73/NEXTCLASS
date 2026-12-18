import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { ensureTenant } from "@/lib/auth/ensure-tenant";
import { createAdminClient } from "@/lib/supabase/admin";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase/env";

export async function POST(request: Request) {
  let body: {
    name?: string;
    subject?: string;
    phone?: string;
    email?: string;
    password?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Thiếu dữ liệu đăng ký." }, { status: 400 });
  }

  const name = body.name?.trim() ?? "";
  const subject = body.subject?.trim() ?? "";
  const phone = body.phone?.trim() ?? "";
  const email = body.email?.trim().toLowerCase() ?? "";
  const password = body.password ?? "";

  if (!name || !subject || phone.replace(/\D/g, "").length < 9 || !email.includes("@") || password.length < 6) {
    return NextResponse.json({ error: "Điền tên, môn dạy, số Zalo, email và mật khẩu từ 6 ký tự." }, { status: 400 });
  }

  try {
    const admin = createAdminClient();
    const created = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: name, name, phone, subject },
    });
    if (created.error || !created.data.user) {
      const message = created.error?.message ?? "";
      const taken = /already|registered|exists/i.test(message);
      return NextResponse.json(
        { error: taken ? "Email này đã có tài khoản. Đăng nhập giúp mình." : "Chưa tạo được tài khoản. Thử lại sau ít phút." },
        { status: taken ? 409 : 400 },
      );
    }
    const session = createClient(supabaseUrl(), supabaseAnonKey(), {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const signed = await session.auth.signInWithPassword({ email, password });
    if (signed.data.user) {
      try {
        await ensureTenant(session, signed.data.user, { name, subject, phone });
      } catch (error) {
        const message = error instanceof Error ? error.message : "";
        if (!/permission denied/i.test(message)) throw error;
      }
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Chưa tạo được tài khoản. Kiểm tra kết nối Supabase." }, { status: 500 });
  }
}
