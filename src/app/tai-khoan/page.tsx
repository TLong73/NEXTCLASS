import type { Metadata } from "next";
import Link from "next/link";
import { AccountPanel } from "@/components/account/AccountPanel";
import { NextClassLogo } from "@/components/NextClassLogo";

export const metadata: Metadata = {
  title: "Tài khoản",
  robots: { index: false, follow: false },
};

export default function AccountPage() {
  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <header className="border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex max-w-xl items-center justify-between px-4 py-3">
          <Link href="/dashboard" aria-label="Về lớp học">
            <NextClassLogo variant="brand" size="md" />
          </Link>
          <Link href="/dashboard" className="text-sm font-semibold text-[#2563EB]">
            Về lớp học
          </Link>
        </div>
      </header>
      <AccountPanel />
    </div>
  );
}
