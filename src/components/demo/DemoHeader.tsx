"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, HelpCircle } from "lucide-react";
import { PlanModal } from "@/components/account/PlanModal";
import { NextClassLogo } from "@/components/NextClassLogo";
import { useMenuDismiss } from "@/components/ui/MenuSelect";
import { signOutAccount } from "@/lib/account";
import { detectHonorific, greetingForHour, greetingName, type Honorific } from "@/lib/honorific";

import { planBadge } from "@/lib/plans";

type AccountMenu = {
  email: string;
  name: string;
  phone: string;
  honorific?: Honorific | null;
  planTier: string;
  trialEndsAt: string | null;
  subscriptionEndsAt: string | null;
  isAdmin: boolean;
  avatarUrl: string;
};


export function DemoHeader({
  teacher,
  honorific,
  email,
  avatarUrl,
  onHome,
  onHelp,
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
  const [open, setOpen] = useState(false);
  const [plansOpen, setPlansOpen] = useState(false);
  const [account, setAccount] = useState<AccountMenu | null>(null);
  const [greeting, setGreeting] = useState("Chào");
  const menuRef = useRef<HTMLDivElement>(null);
  const closeMenu = useCallback(() => setOpen(false), []);
  useMenuDismiss(open, menuRef, closeMenu);

  const effectiveHonorific =
  account?.honorific ?? honorific ?? detectHonorific(account?.name || teacher);
const called = greetingName(account?.name || teacher, effectiveHonorific);

  const title = called ? `${greeting}, ${called}` : greeting;
  const displayAvatar = account?.avatarUrl?.trim() || avatarUrl?.trim() || "";
  const displayEmail = account?.email || email || "Chưa đăng nhập";
  const badge = account
    ? planBadge({
        planTier: account.planTier,
        trialEndsAt: account.trialEndsAt,
        subscriptionEndsAt: account.subscriptionEndsAt,
      })
    : "";

  useEffect(() => {
    const tick = () => setGreeting(greetingForHour(new Date().getHours()));
    tick();
    const id = window.setInterval(tick, 60_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    void fetch("/api/account", { signal: controller.signal })
      .then((response) => (response.ok ? response.json().catch(() => null) : null))
      .then((data: AccountMenu | null) => {
        if (!cancelled) setAccount(data);
      })
      .catch(() => {
        if (!cancelled) setAccount(null);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  async function logout() {
    try {
      await signOutAccount();
    } finally {
      setOpen(false);
      window.location.replace("/");
    }
  }

  return (
    <header className="border-b border-[#E2E8F0] bg-white">
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-2 px-3 py-3 sm:gap-3 sm:px-4 md:px-8">
        <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3.5">
          <button
            type="button"
            onClick={onHome}
            aria-label="Về lịch dạy"
            className="inline-flex min-h-10 shrink-0 cursor-pointer items-center"
          >
            <span className="sm:hidden">
              <NextClassLogo variant="brand" size="md" showText={false} />
            </span>
            <span className="hidden sm:inline-flex">
              <NextClassLogo variant="brand" size="md" />
            </span>
          </button>
          <span className="hidden h-7 w-px shrink-0 bg-[#E2E8F0] sm:block" aria-hidden="true" />
          <h1 className="font-heading min-w-0 flex-1 truncate text-base font-extrabold tracking-tight sm:text-xl">
            <span className="sm:hidden">{called ? `Xin chào, ${called}` : "Xin chào"}</span>
            <span className="hidden sm:inline">{title}</span>
          </h1>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onHelp}
            aria-label="Hướng dẫn sử dụng"
            title="Hướng dẫn sử dụng"
            className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#475569] transition hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#2563EB] sm:w-auto sm:gap-1.5 sm:px-3"
          >
            <HelpCircle className="h-4 w-4 shrink-0" />
            <span className="hidden text-xs font-semibold sm:inline">Hướng dẫn</span>
          </button>

          <div className="relative shrink-0" ref={menuRef}>
            <button
              type="button"
              aria-expanded={open}
              aria-haspopup="menu"
              aria-label="Tài khoản"
              onClick={() => setOpen((value) => !value)}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white py-1 pr-2 pl-1 text-xs font-semibold transition hover:bg-[#F8FAFC] sm:gap-2 sm:pr-3"
            >
              <Avatar name={account?.name || teacher || called} avatarUrl={displayAvatar} />
              <span className="hidden sm:inline">Tài khoản</span>
              <ChevronDown className="h-3.5 w-3.5 text-[#64748B]" />
            </button>
            {open ? (
              <div
                role="menu"
                className="absolute right-0 z-50 mt-2 w-[min(calc(100vw-1.5rem),20rem)] rounded-xl border border-[#E2E8F0] bg-white p-3 shadow-lg"
              >
                <p className="truncate font-heading text-sm font-bold">{account?.name || called || teacher || "Chưa có tên"}</p>
                <p className="truncate text-xs text-[#64748B]">{displayEmail}</p>
                {account?.phone ? <p className="truncate text-xs text-[#64748B]">Zalo {account.phone}</p> : null}
                {badge ? (
                  <p className="mt-2 inline-flex rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-semibold text-[#2563EB]">
                    {badge}
                  </p>
                ) : null}
                <div className="mt-3 space-y-1 border-t border-[#E2E8F0] pt-3">
                  <Link
                    href="/tai-khoan"
                    onClick={() => setOpen(false)}
                    className="flex h-10 items-center rounded-lg px-2 text-sm font-semibold hover:bg-[#F8FAFC]"
                  >
                    Thông tin tài khoản
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      setPlansOpen(true);
                    }}
                    className="flex h-10 w-full cursor-pointer items-center rounded-lg px-2 text-left text-sm font-semibold hover:bg-[#F8FAFC]"
                  >
                    Gói dịch vụ
                  </button>
                  {account?.isAdmin ? (
                    <Link
                      href="/admin"
                      onClick={() => setOpen(false)}
                      className="flex h-10 items-center rounded-lg px-2 text-sm font-semibold hover:bg-[#F8FAFC]"
                    >
                      Quản trị Admin
                    </Link>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="mt-2 h-10 w-full cursor-pointer rounded-lg border border-[#E2E8F0] text-sm font-semibold hover:bg-[#F8FAFC]"
                >
                  Đăng xuất
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>
      {plansOpen ? <PlanModal onClose={() => setPlansOpen(false)} /> : null}
    </header>
  );
}

function Avatar({ name, avatarUrl }: { name: string; avatarUrl?: string }) {
  const src = avatarUrl?.trim() || "";
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const trimmedName = name.trim();
  const initial = (trimmedName[0] || "N").toUpperCase();

  const imgRef = useCallback(
    (img: HTMLImageElement | null) => {
      if (img && img.complete && img.naturalWidth === 0) {
        setFailedSrc((prev) => (prev === src ? prev : src));
      }
    },
    [src],
  );

  if (src && failedSrc !== src) {
    return (
      <img
        key={src}
        ref={imgRef}
        src={src}
        alt={trimmedName || "Ảnh đại diện"}
        referrerPolicy="no-referrer"
        onError={() => setFailedSrc(src)}
        className="h-8 w-8 shrink-0 rounded-full object-cover"
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#2563EB] text-xs font-bold text-white"
    >
      {initial}
    </span>
  );
}
