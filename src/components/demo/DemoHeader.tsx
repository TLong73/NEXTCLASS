"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, CircleHelp } from "lucide-react";
import { signInWithGoogle, signOutAccount } from "@/lib/account";
import { getSupabase } from "@/lib/supabaseClient";
import { NextClassLogo } from "@/components/NextClassLogo";
import { greetingForHour, greetingName, type Honorific } from "@/lib/honorific";

export function DemoHeader({
  teacher,
  subject,
  honorific,
  email,
  avatarUrl,
  onHome,
  onHelp,
  onProfile,
}: {
  teacher: string;
  subject: string;
  honorific: Honorific | null;
  email?: string;
  avatarUrl?: string;
  onHome: () => void;
  onHelp: () => void;
  onProfile: (next: { teacherName: string; subject: string; honorific?: Honorific; email?: string; avatarUrl?: string }) => void;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [greeting, setGreeting] = useState("Chào");
  const menuRef = useRef<HTMLDivElement>(null);
  const called = greetingName(teacher, honorific);
  const title = called ? `${greeting}, ${called}` : greeting;

  useEffect(() => {
    const tick = () => setGreeting(greetingForHour(new Date().getHours()));
    tick();
    const id = window.setInterval(tick, 60_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    void supabase.auth.getUser().then(({ data }) => setSignedIn(Boolean(data.user)));
  }, [email]);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: MouseEvent) {
      if (!menuRef.current?.contains(event.target as Node)) setOpen(false);
    }
    window.addEventListener("mousedown", onPointer);
    return () => window.removeEventListener("mousedown", onPointer);
  }, [open]);

  function choose(next: Honorific) {
    if (!teacher.trim()) return;
    onProfile({ teacherName: teacher, subject, honorific: next, email, avatarUrl });
  }

  async function logout() {
    await signOutAccount();
    setOpen(false);
    router.push("/login");
  }

  return (
    <header className="border-b border-[#CBD5E1] bg-white">
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 md:px-8">
        <div className="flex min-w-0 items-center gap-3.5">
          <button type="button" onClick={onHome} aria-label="Về Lịch dạy" className="shrink-0 cursor-pointer">
            <NextClassLogo variant="brand" size="md" />
          </button>
          <span className="hidden h-7 w-px bg-[#E2E8F0] sm:block" aria-hidden="true" />
          <h1 className="font-heading min-w-0 truncate text-lg font-extrabold tracking-tight sm:text-xl">{title}</h1>
        </div>

        <div className="relative shrink-0" ref={menuRef}>
          <button
            type="button"
            aria-expanded={open}
            aria-haspopup="menu"
            onClick={() => setOpen((value) => !value)}
            className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#E2E8F0] bg-white py-1 pr-3 pl-1 text-xs font-semibold hover:bg-[#F8FAFC]"
          >
            <Avatar name={called || teacher} avatarUrl={avatarUrl} />
            <span>Tài khoản</span>
            <ChevronDown className="h-3.5 w-3.5 text-[#64748B]" />
          </button>
          {open ? (
            <div role="menu" className="absolute right-0 z-30 mt-2 w-72 rounded-xl border border-[#E2E8F0] bg-white p-3 shadow-lg">
              <p className="truncate font-heading text-sm font-bold">{called || teacher || "Chưa có tên"}</p>
              <p className="truncate text-xs text-[#64748B]">{email || "Chưa đăng nhập"}</p>
              <p className="mt-3 text-xs font-medium text-[#475569]">Xưng hô</p>
              <div className="mt-1 grid grid-cols-2 gap-1">
                <HonorificButton active={honorific === "thay"} onClick={() => choose("thay")}>
                  Thầy
                </HonorificButton>
                <HonorificButton active={honorific === "co"} onClick={() => choose("co")}>
                  Cô
                </HonorificButton>
              </div>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onHelp();
                }}
                className="mt-3 inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#E2E8F0] text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]"
              >
                <CircleHelp className="h-3.5 w-3.5 text-[#64748B]" />
                <span>Hướng dẫn sử dụng</span>
              </button>
              {signedIn ? (
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="mt-2 h-9 w-full cursor-pointer rounded-lg border border-[#E2E8F0] text-sm font-semibold hover:bg-[#F8FAFC]"
                >
                  Đăng xuất
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="mt-2 h-9 w-full cursor-pointer rounded-lg bg-[#2563EB] text-sm font-semibold text-white hover:bg-[#1D4ED8]"
                >
                  Đăng nhập Google
                </button>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}

function Avatar({ name, avatarUrl }: { name: string; avatarUrl?: string }) {
  const initial = (name.trim()[0] || "N").toUpperCase();
  if (avatarUrl) {
    return <img src={avatarUrl} alt="" className="h-8 w-8 rounded-full object-cover" />;
  }
  return <span className="grid h-8 w-8 place-items-center rounded-full bg-[#2563EB] text-xs font-bold text-white">{initial}</span>;
}

function HonorificButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-9 cursor-pointer rounded-lg text-sm font-semibold ${active ? "bg-[#EFF6FF] text-[#2563EB] ring-1 ring-[#BFDBFE]" : "border border-[#E2E8F0] text-[#0F172A] hover:bg-[#F8FAFC]"}`}
    >
      {children}
    </button>
  );
}