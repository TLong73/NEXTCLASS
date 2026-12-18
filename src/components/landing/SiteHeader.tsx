"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { NextClassLogo } from "@/components/NextClassLogo";

const NAV = [
  { href: "#tinh-nang", id: "tinh-nang", label: "Tính năng" },
  { href: "#huong-dan", id: "huong-dan", label: "Hướng dẫn" },
  { href: "#bang-gia", id: "bang-gia", label: "Bảng giá" },
  /*{ href: "#danh-gia", id: "danh-gia", label: "Đánh giá" },*/
  { href: "#hoi-dap", id: "hoi-dap", label: "Hỏi đáp" },
] as const;

export function SiteHeader() {
  const [active, setActive] = useState("");

  useEffect(() => {
    const nodes = NAV.map((item) => document.getElementById(item.id)).filter(
      (node): node is HTMLElement => node != null,
    );
    if (nodes.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible?.target.id) setActive(visible.target.id);
      },
      { rootMargin: "-20% 0px -55% 0px", threshold: [0.15, 0.35, 0.6] },
    );

    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <div className="border-b border-[#DBEAFE] bg-[#EFF6FF] px-4 py-2 text-[#0F172A]">
        <p className="mx-auto flex max-w-6xl items-center justify-center gap-2 text-center text-xs font-medium sm:text-sm">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#2563EB]" aria-hidden="true" />
          <span>
            <Link
              href="/login?mode=register"
              className="font-heading font-bold text-[#2563EB] underline decoration-[#93C5FD] underline-offset-4 transition hover:text-[#1D4ED8]"
            >
              Đăng ký ngay
            </Link>{" "}
            để nhận 30 ngày dùng thử miễn phí trên lớp thật
          </span>
        </p>
      </div>

      <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/" aria-label="NextClass" className="inline-flex items-center">
            <span className="sm:hidden">
              <NextClassLogo size="md" />
            </span>
            <span className="hidden sm:inline-flex">
              <NextClassLogo size="lg" />
            </span>
          </Link>

          <nav className="hidden items-center gap-1 lg:flex" aria-label="Mục lục">
            {NAV.map((item) => (
              <a
                key={item.id}
                href={item.href}
                onClick={() => setActive(item.id)}
                className={navClass(active === item.id)}
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="font-heading rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-bold text-[#0F172A] transition hover:border-[#2563EB] hover:text-[#2563EB] sm:px-4 sm:text-sm"
            >
              Đăng nhập
            </Link>
            <Link
              href="/login?mode=register"
              className="font-heading rounded-xl bg-[#2563EB] px-3.5 py-2 text-xs font-bold text-white shadow-[0_8px_18px_-8px_rgba(37,99,235,0.65)] transition hover:bg-[#1D4ED8] sm:px-4 sm:text-sm"
            >
              Đăng ký
            </Link>
          </div>
        </div>

        <nav
          className="flex gap-1 overflow-x-auto border-t border-[#E2E8F0] px-4 py-2 lg:hidden"
          aria-label="Mục lục"
        >
          {NAV.map((item) => (
            <a
              key={item.id}
              href={item.href}
              onClick={() => setActive(item.id)}
              className={`${navClass(active === item.id)} shrink-0 text-xs`}
            >
              {item.label}
            </a>
          ))}
        </nav>
      </header>
    </>
  );
}

function navClass(on: boolean) {
  return on
    ? "rounded-xl bg-blue-50 px-3 py-1.5 text-sm font-semibold text-blue-600"
    : "rounded-xl px-3 py-1.5 text-sm font-medium text-[#0F172A] transition hover:text-[#2563EB]";
}