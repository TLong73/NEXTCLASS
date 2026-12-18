"use client";

import { usePathname } from "next/navigation";

const ZALO_PHONE = process.env.NEXT_PUBLIC_ZALO_PHONE || "0982417689";

const WORKSPACE = ["/dashboard", "/lop-hoc", "/cham-bai", "/hoc-phi", "/tai-khoan", "/admin"];

export function ZaloFloatingButton() {
  const pathname = usePathname();
  const inWorkspace = WORKSPACE.some((path) => pathname === path || pathname.startsWith(`${path}/`));
  if (inWorkspace || pathname.startsWith("/thi/") || pathname.startsWith("/demo")) return null;

  return (
    <a
      href={`https://zalo.me/${ZALO_PHONE}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Nhắn Zalo tư vấn NextClass"
      className="group fixed right-5 bottom-5 z-40 sm:right-6 sm:bottom-6"
    >
      <span className="pointer-events-none absolute right-0 bottom-full mb-2 hidden rounded-lg bg-[#0F172A] px-2.5 py-1.5 text-xs font-medium whitespace-nowrap text-white opacity-0 transition-opacity duration-150 group-hover:opacity-100 sm:block">
        Nhắn Zalo tư vấn
      </span>
      <span className="grid h-12 w-12 place-items-center rounded-full bg-[#0068FF] shadow-lg transition-all hover:scale-105 hover:shadow-xl sm:h-[52px] sm:w-[52px]">
        <ZaloMark />
      </span>
    </a>
  );
}

function ZaloMark() {
  return (
    <svg viewBox="0 0 48 48" className="h-7 w-7 sm:h-8 sm:w-8" aria-hidden="true">
      <text
        x="24"
        y="29"
        textAnchor="middle"
        fill="#FFFFFF"
        fontFamily="Arial, Helvetica, sans-serif"
        fontSize="13"
        fontWeight="700"
      >
        Zalo
      </text>
    </svg>
  );
}
