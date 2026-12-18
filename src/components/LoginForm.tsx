"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { NextClassLogo } from "@/components/NextClassLogo";
import { getSupabase } from "@/lib/supabaseClient";

const SESSION_KEY = "nextclass-session";
const ROOM_KEY = "nextclass-workspace-v2";

type Mode = "login" | "register";

function saveSession(session: {
  teacherName: string;
  phone: string;
  email: string;
  method: "password" | "google";
}) {
  window.localStorage.setItem(
    SESSION_KEY,
    JSON.stringify({ ...session, signedInAt: new Date().toISOString() }),
  );
}

function attachTeacher(name: string) {
  const trimmed = name.trim();
  if (!trimmed) return;
  const raw = window.localStorage.getItem(ROOM_KEY);
  const room = raw ? (JSON.parse(raw) as { profile?: { teacherName?: string; subject?: string } }) : {};
  room.profile = { ...(room.profile ?? {}), teacherName: trimmed, subject: room.profile?.subject || "Toán" };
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
  const [subject, setSubject] = useState("Toán");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [resetOpen, setResetOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState(
    params.get("error") === "google"
      ? "Chưa đăng nhập được bằng Google."
      : params.get("error") === "tenant"
        ? "Đã đăng nhập nhưng chưa tạo được hồ sơ lớp."
        : "",
  );
  const [busy, setBusy] = useState(false);

  function switchMode(next: Mode) {
    router.replace(next === "register" ? "/login?mode=register" : "/login", { scroll: false });
    setError("");
    setNotice("");
  }

  function destination() {
    const next = params.get("next");
    if (next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/login")) return next;
    return "/dashboard";
  }

  async function onLogin(event: FormEvent) {
    event.preventDefault();
    const emailValue = identity.trim();
    if (!emailValue.includes("@") || password.length < 6) {
      setError("Nhập email và mật khẩu từ 6 ký tự.");
      return;
    }
    setBusy(true);
    setError("");
    const supabase = getSupabase();
    if (!supabase) {
      setBusy(false);
      setError("Chưa kết nối được máy chủ đăng nhập.");
      return;
    }
    const { error: authError } = await supabase.auth.signInWithPassword({ email: emailValue, password });
    setBusy(false);
    if (authError) {
      setError("Email hoặc mật khẩu chưa đúng.");
      return;
    }
    saveSession({ teacherName: "", phone: "", email: emailValue, method: "password" });
    router.push(destination());
    router.refresh();
  }

  async function onRegister(event: FormEvent) {
    event.preventDefault();
    if (!teacherName.trim() || !subject.trim() || phone.replace(/\D/g, "").length < 9 || !email.includes("@") || password.length < 6) {
      setError("Điền tên, môn dạy, số Zalo, email và mật khẩu từ 6 ký tự.");
      return;
    }
    setBusy(true);
    setError("");
    const response = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: teacherName.trim(),
        subject: subject.trim(),
        phone: phone.trim(),
        email: email.trim(),
        password,
      }),
    });
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    if (!response.ok) {
      setBusy(false);
      setError(body.error || "Chưa tạo được tài khoản.");
      return;
    }
    const supabase = getSupabase();
    const signed = await supabase?.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (!supabase || signed?.error) {
      setError("Đã tạo tài khoản nhưng chưa vào được lớp. Thử đăng nhập lại.");
      return;
    }
    saveSession({ teacherName: teacherName.trim(), phone: phone.trim(), email: email.trim(), method: "password" });
    attachTeacher(teacherName.trim());
    router.push("/dashboard");
    router.refresh();
  }

  async function onGoogle() {
    setBusy(true);
    setError("");
    if (mode === "register") {
      const payload = JSON.stringify({
        name: teacherName.trim(),
        subject: subject.trim(),
        phone: phone.trim(),
      });
      document.cookie = `nc_signup=${encodeURIComponent(payload)}; Path=/; Max-Age=600; SameSite=Lax`;
    }
    const supabase = getSupabase();
    if (!supabase) {
      setBusy(false);
      setError("Chưa kết nối được máy chủ đăng nhập.");
      return;
    }
    const { error: authError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (authError) {
      setBusy(false);
      setError("Chưa mở được đăng nhập Google.");
    }
  }

  async function onReset() {
    if (!resetEmail.includes("@")) {
      setError("Nhập email để nhận lại mật khẩu.");
      return;
    }
    setError("");
    const supabase = getSupabase();
    if (!supabase) {
      setError("Chưa kết nối được máy chủ đăng nhập.");
      return;
    }
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(resetEmail.trim(), {
      redirectTo: `${window.location.origin}/login`,
    });
    if (resetError) {
      setError("Chưa gửi được email đặt lại mật khẩu.");
      return;
    }
    setNotice("Mình đã gửi email đặt lại mật khẩu.");
    setResetOpen(false);
  }

  return (
    <main className="relative isolate flex min-h-screen flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-[#F8FAFC] via-[#F1F6FF]/85 to-white px-4 py-8 sm:py-12">
      {/* Nền đồ họa đồng bộ Landing Page: lưới chấm + quầng sáng 2 tông màu */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(#CBD5E1_1px,transparent_1px)] [background-size:22px_22px] opacity-60"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-16 left-[12%] -z-10 h-80 w-80 rounded-full bg-[#06B6D4]/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-[10%] -bottom-20 -z-10 h-96 w-96 rounded-full bg-[#2563EB]/15 blur-3xl"
      />

      <div className="flex w-full max-w-[440px] flex-col">
        {/* Thanh trên cùng: Logo + Nút quay lại trang chủ thẳng hàng */}
        <div className="flex items-center justify-between gap-3">
          <Link href="/" aria-label="Về trang NextClass" className="inline-flex items-center">
            <NextClassLogo variant="brand" size="md" />
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200/90 bg-white/90 px-3 py-1.5 text-xs font-semibold text-slate-600 shadow-2xs backdrop-blur-xs transition hover:border-slate-300 hover:text-[#0F172A] sm:text-sm"
          >
            ← Trang chủ
          </Link>
        </div>

        {/* Thẻ đăng nhập / đăng ký trung tâm */}
        <div className="mt-5 w-full rounded-[28px] border border-slate-200/90 bg-white/95 p-6 shadow-[0_24px_60px_-24px_rgba(15,23,42,0.16)] backdrop-blur-xs sm:p-8">
          <div
            className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100/90 p-1 ring-1 ring-inset ring-slate-200/60"
            role="tablist"
            aria-label="Đăng nhập hoặc đăng ký"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "login"}
              onClick={() => switchMode("login")}
              className={`font-heading h-10 cursor-pointer rounded-lg px-2 text-xs font-bold transition sm:text-sm ${
                mode === "login"
                  ? "bg-white text-[#0F172A] shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Đăng nhập
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "register"}
              onClick={() => switchMode("register")}
              className={`font-heading h-10 cursor-pointer rounded-lg px-2 text-xs font-bold transition sm:text-sm ${
                mode === "register"
                  ? "bg-white text-[#0F172A] shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Đăng ký 
            </button>
          </div>

          {mode === "login" ? (
            <form onSubmit={onLogin} className="mt-6 space-y-4">
              <button
                type="button"
                onClick={onGoogle}
                className="flex h-11 w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#0F172A] shadow-2xs transition hover:border-slate-300 hover:bg-slate-50"
              >
                <GoogleIcon />
                Tiếp tục với Google
              </button>

              <div className="flex items-center gap-3 text-xs font-medium text-slate-400">
                <span className="h-px flex-1 bg-slate-200/80" />
                hoặc đăng nhập bằng tài khoản
                <span className="h-px flex-1 bg-slate-200/80" />
              </div>

              <label className="block text-sm font-medium text-[#0F172A]">
                Email
                <input
                  type="email"
                  value={identity}
                  onChange={(event) => setIdentity(event.target.value)}
                  autoComplete="username"
                  placeholder="thayhung@gmail.com"
                  className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-[#0F172A] outline-none transition placeholder:text-slate-400 focus:border-[#2563EB] focus:ring-3 focus:ring-blue-500/10"
                />
              </label>

              <label className="block text-sm font-medium text-[#0F172A]">
                Mật khẩu
                <span className="relative mt-1.5 block">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="current-password"
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 pr-11 text-sm text-[#0F172A] outline-none transition focus:border-[#2563EB] focus:ring-3 focus:ring-blue-500/10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((current) => !current)}
                    className="absolute top-1/2 right-3 flex -translate-y-1/2 cursor-pointer items-center text-slate-400 transition hover:text-slate-700"
                    aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </span>
              </label>

              <div className="text-right">
                <button
                  type="button"
                  onClick={() => setResetOpen((current) => !current)}
                  className="cursor-pointer text-xs font-semibold text-[#2563EB] transition hover:text-[#1D4ED8] sm:text-sm"
                >
                  Quên mật khẩu?
                </button>
              </div>

              {resetOpen ? (
                <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    Email nhận lại mật khẩu
                    <input
                      type="email"
                      value={resetEmail}
                      onChange={(event) => setResetEmail(event.target.value)}
                      placeholder="Nhập email đã đăng ký"
                      className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-[#2563EB] focus:ring-3 focus:ring-blue-500/10"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={onReset}
                    className="mt-2.5 h-9 cursor-pointer rounded-xl bg-[#0F172A] px-3.5 text-xs font-semibold text-white transition hover:bg-slate-800"
                  >
                    Gửi hướng dẫn
                  </button>
                </div>
              ) : null}

              {error ? (
                <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 sm:text-sm">
                  {error}
                </p>
              ) : null}
              {notice ? (
                <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700 sm:text-sm">
                  {notice}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={busy}
                className="font-heading h-11 w-full cursor-pointer rounded-xl bg-[#2563EB] text-sm font-bold text-white shadow-[0_12px_24px_-10px_rgba(37,99,235,0.65)] transition hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-60"
              >
                Đăng nhập vào lớp học →
              </button>

              <p className="border-t border-slate-100 pt-4 text-center text-xs leading-5 text-slate-500">
            
              </p>
            </form>
          ) : (
            <form onSubmit={onRegister} className="mt-6 space-y-4">
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50/80 px-3.5 py-2 text-xs font-semibold text-emerald-800">
                <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
                <span>Miễn phí dùng thử 30 ngày</span>
              </div>

              <label className="block text-sm font-medium text-[#0F172A]">
                Tên thầy/cô hoặc cơ sở
                <input
                  value={teacherName}
                  onChange={(event) => setTeacherName(event.target.value)}
                  spellCheck={false}
                  autoCorrect="off"
                  placeholder="Thầy Hùng"
                  className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-[#0F172A] outline-none transition placeholder:text-slate-400 focus:border-[#2563EB] focus:ring-3 focus:ring-blue-500/10"
                />
              </label>

              <label className="block text-sm font-medium text-[#0F172A]">
                Môn dạy
                <select
                  value={subject}
                  onChange={(event) => setSubject(event.target.value)}
                  className="mt-1.5 h-11 w-full cursor-pointer rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-[#0F172A] outline-none focus:border-[#2563EB]"
                >
                  {["Toán", "Vật lý", "Hóa học", "Tiếng Anh", "Sinh học", "Ngữ văn"].map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </label>

              <label className="block text-sm font-medium text-[#0F172A]">
                SĐT Zalo
                <input
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  inputMode="tel"
                  placeholder="0912 345 678"
                  className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-[#0F172A] outline-none transition placeholder:text-slate-400 focus:border-[#2563EB] focus:ring-3 focus:ring-blue-500/10"
                />
              </label>

              <label className="block text-sm font-medium text-[#0F172A]">
                Email
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="email"
                  placeholder="thayhung@gmail.com"
                  className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-[#0F172A] outline-none transition placeholder:text-slate-400 focus:border-[#2563EB] focus:ring-3 focus:ring-blue-500/10"
                />
              </label>

              <label className="block text-sm font-medium text-[#0F172A]">
                Mật khẩu
                <span className="relative mt-1.5 block">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="new-password"
                    placeholder="Tối thiểu 6 ký tự"
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 pr-11 text-sm text-[#0F172A] outline-none transition placeholder:text-slate-400 focus:border-[#2563EB] focus:ring-3 focus:ring-blue-500/10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((current) => !current)}
                    className="absolute top-1/2 right-3 flex -translate-y-1/2 cursor-pointer items-center text-slate-400 transition hover:text-slate-700"
                    aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </span>
              </label>

              {error ? (
                <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 sm:text-sm">
                  {error}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={busy}
                className="font-heading h-11 w-full cursor-pointer rounded-xl bg-[#2563EB] text-sm font-bold text-white shadow-[0_12px_24px_-10px_rgba(37,99,235,0.65)] transition hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-60"
              >
                Tạo lớp dùng thử 30 ngày miễn phí →
              </button>

              <div className="flex items-center gap-3 text-xs font-medium text-slate-400">
                <span className="h-px flex-1 bg-slate-200/80" />
                hoặc
                <span className="h-px flex-1 bg-slate-200/80" />
              </div>

              <button
                type="button"
                onClick={onGoogle}
                className="flex h-11 w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#0F172A] shadow-2xs transition hover:border-slate-300 hover:bg-slate-50"
              >
                <GoogleIcon />
                Đăng ký nhanh bằng Google
              </button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3.1l5.7-5.7C34.2 6.1 29.4 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.3-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.7 16 19 12 24 12c3.1 0 5.8 1.2 8 3.1l5.7-5.7C34.2 6.1 29.4 4 24 4 16.3 4 9.6 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.2 0 10-2 13.6-5.2l-6.3-5.3C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-1.1 3.2-3.5 5.7-6.6 7.1l6.3 5.3C37.4 38.4 44 33 44 24c0-1.2-.1-2.3-.4-3.5z"
      />
    </svg>
  );
}