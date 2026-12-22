import { NextResponse } from "next/server";
import { ensureTenant, type SignupProfile } from "@/lib/auth/ensure-tenant";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  let raw: Record<string, unknown> | null = null;
  try {
    const parsed: unknown = await request.json();
    if (parsed && typeof parsed === "object") {
      raw = parsed as Record<string, unknown>;
    }
  } catch {
    raw = null;
  }

  const name = typeof raw?.name === "string" ? raw.name.trim() : "";
  const subject = typeof raw?.subject === "string" ? raw.subject.trim() : "";
  const phone = typeof raw?.phone === "string" ? raw.phone.trim() : "";
  const signup: SignupProfile | undefined =
    name || subject || phone
      ? {
          name: name || undefined,
          subject: subject || undefined,
          phone: phone || undefined,
        }
      : undefined;

  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    return NextResponse.json({ error: "Chưa có phiên đăng nhập." }, { status: 401 });
  }

  try {
    await ensureTenant(supabase, data.user, signup);
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (!/permission denied/i.test(message)) {
      console.error("ensureTenant failed:", message);
      return NextResponse.json(
        { error: "Đã đăng nhập nhưng chưa tạo được hồ sơ lớp." },
        { status: 500 },
      );
    }
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set("nc_signup", "", { path: "/", maxAge: 0 });
  return response;
}