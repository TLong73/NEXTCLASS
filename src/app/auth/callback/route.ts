import { NextResponse, type NextRequest } from "next/server";
import { ensureTenant, type SignupProfile } from "@/lib/auth/ensure-tenant";
import { createClient } from "@/lib/supabase/server";

function readSignup(request: NextRequest): SignupProfile | undefined {
  const raw = request.cookies.get("nc_signup")?.value;
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(decodeURIComponent(raw)) as SignupProfile;
    return {
      name: typeof parsed.name === "string" ? parsed.name : undefined,
      subject: typeof parsed.subject === "string" ? parsed.subject : undefined,
      phone: typeof parsed.phone === "string" ? parsed.phone : undefined,
    };
  } catch {
    return undefined;
  }
}

function safeNext(value: string | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/login")) return "/dashboard";
  return value;
}

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = safeNext(url.searchParams.get("next"));
  const fail = NextResponse.redirect(new URL("/login?error=google", url.origin));

  if (!code) return fail;

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return fail;

  const { data } = await supabase.auth.getUser();
  if (!data.user) return fail;

  try {
    await ensureTenant(supabase, data.user, readSignup(request));
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (!/permission denied/i.test(message)) {
      const response = NextResponse.redirect(new URL("/login?error=tenant", url.origin));
      response.cookies.set("nc_signup", "", { path: "/", maxAge: 0 });
      return response;
    }
  }

  const response = NextResponse.redirect(new URL(next, url.origin));
  response.cookies.set("nc_signup", "", { path: "/", maxAge: 0 });
  return response;
}
