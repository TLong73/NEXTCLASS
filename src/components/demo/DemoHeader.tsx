"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { PlanModal } from "@/components/account/PlanModal";
import { NextClassLogo } from "@/components/NextClassLogo";
import { useMenuDismiss } from "@/components/ui/MenuSelect";
import { signOutAccount } from "@/lib/account";
import { greetingForHour, greetingName, type Honorific } from "@/lib/honorific";
import { planBadge } from "@/lib/plans";

type AccountMenu = {
  email: string;
  name: string;
  phone: string;
  planTier: string;
  trialEndsAt: string | null;
  subscriptionEndsAt: string | null;
  isAdmin: boolean;
  avatarUrl: string;
};

export function DemoHeader({
  teacher,
  honorific,
  onHome,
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
  const [plansOpen, setPlansOpen] = useState(false);
  const [account, setAccount] = useState<AccountMenu | null>(null);
  const [greeting, setGreeting] = useState("Chào");
  const menuRef = useRef<HTMLDivElement>(null);
  const closeMenu = useCallback(() => setOpen(false), []);
  useMenuDismiss(open, menuRef, closeMenu);

  const called = greetingName(account?.name || teacher, honorific);
  const title = called ? `${greeting}, ${called}` : greeting;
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
    void fetch("/api/account")
      .then((response) => (response.ok ? response.json() : null))
      .then((data: AccountMenu | null) => setAccount(data));
  }, []);

  async function logout() {
    await signOutAccount();
    setOpen(false);
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="border-b border-[#E2E8F0] bg-white">
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 md:px-8">
        <div className="flex min-w-0 items-center gap-3.5">
          <button type="button" onClick={onHome} aria-label="Về lịch dạy" className="shrink-0 cursor-pointer">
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
            <Avatar name={called || teacher} avatarUrl={account?.avatarUrl} />
            <span>Tài khoản</span>
            <ChevronDown className="h-3.5 w-3.5 text-[#64748B]" />
          </button>
          {open ? (
            <div role="menu" className="absolute right-0 z-50 mt-2 w-[min(92vw,20rem)] rounded-xl border border-[#E2E8F0] bg-white p-3 shadow-lg">
              <p className="truncate font-heading text-sm font-bold">{account?.name || called || teacher || "Chưa có tên"}</p>
              <p className="truncate text-xs text-[#64748B]">{account?.email || "Chưa đăng nhập"}</p>
              {account?.phone ? <p className="truncate text-xs text-[#64748B]">Zalo {account.phone}</p> : null}
              {badge ? <p className="mt-2 inline-flex rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-semibold text-[#2563EB]">{badge}</p> : null}
              <div className="mt-3 space-y-1 border-t border-[#E2E8F0] pt-3">
                <Link href="/tai-khoan" onClick={() => setOpen(false)} className="flex h-9 items-center rounded-lg px-2 text-sm font-semibold hover:bg-[#F8FAFC]">
                  Thông tin tài khoản
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setPlansOpen(true);
                  }}
                  className="flex h-9 w-full cursor-pointer items-center rounded-lg px-2 text-left text-sm font-semibold hover:bg-[#F8FAFC]"
                >
                  Gói dịch vụ
                </button>
                {account?.isAdmin ? (
                  <Link href="/admin" onClick={() => setOpen(false)} className="flex h-9 items-center rounded-lg px-2 text-sm font-semibold hover:bg-[#F8FAFC]">
                    Quản trị Admin
                  </Link>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => void logout()}
                className="mt-2 h-9 w-full cursor-pointer rounded-lg border border-[#E2E8F0] text-sm font-semibold hover:bg-[#F8FAFC]"
              >
                Đăng xuất
              </button>
            </div>
          ) : null}
        </div>
      </div>
      {plansOpen ? <PlanModal onClose={() => setPlansOpen(false)} /> : null}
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
