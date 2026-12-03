"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { NextClassLogo } from "@/components/NextClassLogo";
import { getSupabase } from "@/lib/supabaseClient";

const SESSION_KEY = "nextclass-session";
const ROOM_KEY = "nextclass-workspace-v2";

type Mode = "login" | "register";

function slugify(input: string) {
  return (
    input
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/[^a-z0-9]/g, "")
      .slice(0, 24) || "tengv"
  );
}

function saveSession(session: { teacherName: string; phone: string; email: string; method: "password" | "google" | "domain" }) {
  window.localStorage.setItem(SESSION_KEY, JSON.stringify({ ...session, signedInAt: new Date().toISOString() }));
}

function attachTeacher(name: string) {
  const trimmed = name.trim();
  if (!trimmed) return;
  const raw = window.localStorage.getItem(ROOM_KEY);
  const room = raw ? (JSON.parse(raw) as { profile?: { teacherName?: string; subject?: string } }) : {};
  room.profile = { teacherName: trimmed, subject: room.profile?.subject || "Toán" };
  window.localStorage.setItem(ROOM_KEY, JSON.stringify(room));
}

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const mode: Mode = params.get("mode") === "register" ? "register" : "login";
  const [identity, setIdentity] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [teacherName, setTeacherName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [domain, setDomain] = useState("");
  const [domainOpen, setDomainOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const slug = useMemo(() => slugify(teacherName), [teacherName]);
  const domainSlug = useMemo(() => slugify(domain), [domain]);

  function switchMode(next: Mode) {
    router.replace(next === "register" ? "/login?mode=register" : "/login", { scroll: false });
    setError("");
    setNotice("");
  }

  async function enterWorkspace(input: { teacherName: string; phone: string; email: string; method: "password" | "google" | "domain" }) {
    saveSession(input);
    if (input.teacherName) attachTeacher(input.teacherName);
    const supabase = getSupabase();
    if (supabase && input.email.includes("@") && password.length >= 6 && input.method === "password") {
      const auth = mode === "register"
        ? supabase.auth.signUp({
            email: input.email,
            password,
            options: { data: { name: input.teacherName, phone: input.phone } },
          })
        : supabase.auth.signInWithPassword({ email: input.email, password });
      await auth.catch(() => undefined);
    }
    const gv = input.teacherName.trim();
    router.push(gv ? `/demo?gv=${encodeURIComponent(gv).replace(/%20/g, "+")}` : "/demo");
  }

  async function onLogin(event: FormEvent) {
    event.preventDefault();
    if (!identity.trim() || !password) {
      setError("Nhập email hoặc số điện thoại, và mật khẩu.");
      return;
    }
    setBusy(true);
    setError("");
    const emailValue = identity.includes("@") ? identity.trim() : "";
    await enterWorkspace({ teacherName: "", phone: emailValue ? "" : identity.trim(), email: emailValue, method: "password" });
  }

  async function onRegister(event: FormEvent) {
    event.preventDefault();
    if (!teacherName.trim() || phone.replace(/\D/g, "").length < 9 || !email.includes("@") || password.length < 6) {
      setError("Điền tên, số Zalo, email và mật khẩu từ 6 ký tự.");
      return;
    }
    setBusy(true);
    setError("");
    await enterWorkspace({ teacherName: teacherName.trim(), phone: phone.trim(), email: email.trim(), method: "password" });
  }

  async function onGoogle() {
    setBusy(true);
    setError("");
    const name = mode === "register" ? teacherName.trim() : "";
    saveSession({ teacherName: name, phone: phone.trim(), email: email.trim(), method: "google" });
    if (name) attachTeacher(name);
    const supabase = getSupabase();
    if (supabase) {
      const { data } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/demo` },
      }).catch(() => ({ data: { url: null } }));
      if (data?.url) {
        window.location.assign(data.url);
        return;
      }
    }
    router.push(name ? `/demo?gv=${encodeURIComponent(name).replace(/%20/g, "+")}` : "/demo");
  }

  function onDomain(event: FormEvent) {
    event.preventDefault();
    const teacher = domain.trim() || "Thầy Hùng";
    saveSession({ teacherName: teacher, phone: "", email: "", method: "domain" });
    router.push(`/demo?gv=${encodeURIComponent(teacher).replace(/%20/g, "+")}`);
  }

  function onReset() {
    if (!resetEmail.includes("@")) {
      setError("Nhập email để nhận lại mật khẩu.");
      return;
    }
    setError("");
    setNotice("Đã ghi nhận. Mình nhắn lại mật khẩu trên Zalo.");
    setResetOpen(false);
  }

  return (
    <main className="flex min-h-screen flex-col items-center bg-slate-50 px-4 py-8">
      <div className="flex w-full max-w-md flex-col">
        <Link href="/" aria-label="Về trang NextClass">
          <NextClassLogo variant="brand" size="md" />
        </Link>
        <Link href="/" className="mt-3 text-sm text-slate-500 hover:text-slate-900">
          ← Quay lại trang chủ
        </Link>

        <div className="mt-6 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-200/50 sm:p-8">
          <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1" role="tablist" aria-label="Đăng nhập hoặc đăng ký">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "login"}
              onClick={() => switchMode("login")}
              className={`h-10 rounded-lg text-sm font-semibold ${mode === "login" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}
            >
              Đăng nhập
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "register"}
              onClick={() => switchMode("register")}
              className={`h-10 rounded-lg text-sm font-semibold ${mode === "register" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}
            >
              Đăng ký dùng thử 7 ngày
            </button>
          </div>

          {mode === "login" ? (
            <form onSubmit={onLogin} className="mt-6 space-y-4">
              <button
                type="button"
                onClick={onGoogle}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-900 hover:bg-slate-50"
              >
                <GoogleIcon />
                Tiếp tục với Google
              </button>
              <div className="flex items-center gap-3 text-xs text-slate-400">
                <span className="h-px flex-1 bg-slate-200" />
                hoặc đăng nhập bằng tài khoản
                <span className="h-px flex-1 bg-slate-200" />
              </div>
              <label className="block text-sm font-medium text-slate-900">
                Email hoặc Số điện thoại
                <input
                  value={identity}
                  onChange={(event) => setIdentity(event.target.value)}
                  autoComplete="username"
                  className="mt-1 h-11 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-[#2563EB]"
                />
              </label>
              <label className="block text-sm font-medium text-slate-900">
                Mật khẩu
                <span className="relative mt-1 block">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="current-password"
                    className="h-11 w-full rounded-lg border border-slate-200 px-3 pr-16 text-sm outline-none focus:border-[#2563EB]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((current) => !current)}
                    className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-1 text-xs font-semibold text-slate-500"
                    aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </span>
              </label>
              <div className="text-right">
                <button type="button" onClick={() => setResetOpen((current) => !current)} className="text-sm font-semibold text-[#2563EB]">
                  Quên mật khẩu?
                </button>
              </div>
              {resetOpen ? (
                <div className="rounded-xl border border-slate-200 p-3">
                  <label className="block text-xs font-medium text-slate-700">
                    Email nhận lại mật khẩu
                    <input
                      type="email"
                      value={resetEmail}
                      onChange={(event) => setResetEmail(event.target.value)}
                      className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-[#2563EB]"
                    />
                  </label>
                  <button type="button" onClick={onReset} className="mt-2 h-9 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white">
                    Gửi hướng dẫn
                  </button>
                </div>
              ) : null}
              {error ? <p className="text-sm text-red-700">{error}</p> : null}
              {notice ? <p className="text-sm text-emerald-700">{notice}</p> : null}
              <button type="submit" disabled={busy} className="h-11 w-full rounded-lg bg-[#2563EB] text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60">
                Đăng nhập vào lớp học →
              </button>
            </form>
          ) : (
            <form onSubmit={onRegister} className="mt-6 space-y-4">
              <p className="inline-flex rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                Miễn phí 7 ngày trên lớp thật • Không cần thẻ tín dụng
              </p>
              <label className="block text-sm font-medium text-slate-900">
                Tên thầy/cô hoặc cơ sở
                <input
                  value={teacherName}
                  onChange={(event) => setTeacherName(event.target.value)}
                  placeholder="Thầy Hùng"
                  className="mt-1 h-11 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-[#2563EB]"
                />
              </label>
              <p className="text-sm text-slate-600">
                Tên miền lớp của bạn: <span className="font-semibold text-[#2563EB]">{slug}.nextclass.vn</span>
              </p>
              <label className="block text-sm font-medium text-slate-900">
                Số điện thoại (Zalo)
                <input
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  inputMode="tel"
                  placeholder="0912 345 678"
                  className="mt-1 h-11 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-[#2563EB]"
                />
              </label>
              <label className="block text-sm font-medium text-slate-900">
                Email
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="email"
                  className="mt-1 h-11 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-[#2563EB]"
                />
              </label>
              <label className="block text-sm font-medium text-slate-900">
                Mật khẩu
                <span className="relative mt-1 block">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="new-password"
                    className="h-11 w-full rounded-lg border border-slate-200 px-3 pr-16 text-sm outline-none focus:border-[#2563EB]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((current) => !current)}
                    className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center text-slate-500"
                    aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </span>
              </label>
              <button
                type="button"
                onClick={onGoogle}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-slate-200 text-sm font-semibold text-slate-900 hover:bg-slate-50"
              >
                <GoogleIcon />
                Đăng ký nhanh bằng Google
              </button>
              {error ? <p className="text-sm text-red-700">{error}</p> : null}
              <button type="submit" disabled={busy} className="h-11 w-full rounded-lg bg-[#2563EB] text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60">
                Tạo lớp dùng thử 7 ngày miễn phí →
              </button>
            </form>
          )}

          {mode === "login" ? (
            <div className="mt-6 border-t border-slate-100 pt-4">
              <button type="button" onClick={() => setDomainOpen((current) => !current)} className="text-left text-xs leading-5 text-slate-500">
                Học sinh làm bài hoặc truy cập theo tên miền riêng? <span className="font-semibold text-[#2563EB]">Vào bằng tên miền lớp →</span>
              </button>
              {domainOpen ? (
                <form onSubmit={onDomain} className="mt-3">
                  <label className="block text-xs font-medium text-slate-700">
                    Tên miền phụ
                    <input
                      value={domain}
                      onChange={(event) => setDomain(event.target.value)}
                      placeholder="thayhung"
                      className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-[#2563EB]"
                    />
                  </label>
                  <p className="mt-2 text-xs text-slate-500">
                    Vào lớp tại <span className="font-semibold text-[#2563EB]">{domainSlug}.nextclass.vn</span>
                  </p>
                  <button type="submit" className="mt-2 h-10 w-full rounded-lg border border-slate-200 text-sm font-semibold">
                    Vào lớp
                  </button>
                </form>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </main>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3.1l5.7-5.7C34.2 6.1 29.4 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.3-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 16 19 12 24 12c3.1 0 5.8 1.2 8 3.1l5.7-5.7C34.2 6.1 29.4 4 24 4 16.3 4 9.6 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 10-2 13.6-5.2l-6.3-5.3C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-1.1 3.2-3.5 5.7-6.6 7.1l6.3 5.3C37.4 38.4 44 33 44 24c0-1.2-.1-2.3-.4-3.5z" />
    </svg>
  );
}
