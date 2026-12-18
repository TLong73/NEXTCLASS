import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase/env";

const GUARDED = ["/dashboard", "/lop-hoc", "/cham-bai", "/hoc-phi", "/tai-khoan", "/admin"];

function isGuarded(pathname: string) {
  return GUARDED.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

function safeNext(value: string | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/login")) return null;
  return value;
}

function carryCookies(from: NextResponse, to: NextResponse) {
  from.cookies.getAll().forEach((cookie) => {
    to.cookies.set(cookie);
  });
  return to;
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });
  const url = supabaseUrl();
  const key = supabaseAnonKey();
  const pathname = request.nextUrl.pathname;
  const guarded = isGuarded(pathname);
  const adminApi = pathname === "/api/admin" || pathname.startsWith("/api/admin/");

  if (!url || !key) {
    if (guarded) {
      const login = request.nextUrl.clone();
      login.pathname = "/login";
      login.search = "";
      login.searchParams.set("next", pathname);
      return NextResponse.redirect(login);
    }
    return supabaseResponse;
  }

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => supabaseResponse.cookies.set(name, value, options));
      },
    },
  });

  let user: { id: string } | null = null;
  try {
    const { data } = await supabase.auth.getUser();
    user = data.user;
  } catch {
    user = null;
  }

  if (!user && (guarded || adminApi)) {
    if (adminApi) {
      return carryCookies(supabaseResponse, NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 }));
    }
    const login = request.nextUrl.clone();
    login.pathname = "/login";
    login.search = "";
    login.searchParams.set("next", `${pathname}${request.nextUrl.search}`);
    return carryCookies(supabaseResponse, NextResponse.redirect(login));
  }

  if (user && (pathname === "/login" || pathname === "/dang-nhap")) {
    const dest = request.nextUrl.clone();
    const next = safeNext(request.nextUrl.searchParams.get("next"));
    dest.pathname = next?.split("?")[0] || "/dashboard";
    dest.search = next?.includes("?") ? `?${next.split("?")[1]}` : "";
    return carryCookies(supabaseResponse, NextResponse.redirect(dest));
  }

  return supabaseResponse;
}
