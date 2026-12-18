"use client";

import { Check, X } from "lucide-react";
import { PLUS_FEATURES, PRO_FEATURES } from "@/data/landing-content";
import { SUPPORT_PHONE, SUPPORT_ZALO } from "@/lib/support";

const PLANS = [
  {
    name: "NextClass Plus",
    price: "3.500.000đ",
    monthly: "tương đương ~290.000đ/tháng",
    renew: "Gia hạn từ năm thứ 2: 1.500.000đ/năm",
    points: PLUS_FEATURES,
    featured: false,
  },
  {
    name: "NextClass Pro",
    price: "5.500.000đ",
    monthly: "tương đương ~458.000đ/tháng",
    renew: "Gia hạn từ năm thứ 2: 2.200.000đ/năm",
    points: PRO_FEATURES,
    featured: true,
  },
] as const;

export function PlanModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0F172A]/40 p-3 sm:items-center">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-heading text-lg font-extrabold">Gói dịch vụ</p>
            <p className="mt-1 text-sm text-[#475569]"></p>
          </div>
          <button type="button" aria-label="Đóng" onClick={onClose} className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-[#64748B] hover:bg-[#F8FAFC]">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {PLANS.map((plan) => (
            <article key={plan.name} className={`rounded-xl border bg-white p-4 ${plan.featured ? "border-[#2563EB]" : "border-[#E2E8F0]"}`}>
              <div className="flex items-center justify-between gap-2">
                <p className="font-heading text-base font-extrabold">{plan.name}</p>
                {plan.featured ? <span className="rounded-full bg-[#2563EB] px-2 py-0.5 text-[11px] font-bold text-white">Khuyên dùng</span> : null}
              </div>
              <p className="mt-2 font-heading text-2xl font-extrabold text-[#0F172A]">
                {plan.price}
                <span className="ml-1 text-sm font-semibold text-[#64748B]">/ năm đầu</span>
              </p>
              <p className="mt-1 text-xs text-[#64748B]">({plan.monthly})</p>
              <p className="mt-2 rounded-lg bg-[#F8FAFC] px-2.5 py-2 text-xs font-medium text-[#334155]">{plan.renew}</p>
              <ul className="mt-3 space-y-2 text-sm text-[#334155]">
                {plan.points.map((point) => (
                  <li key={point} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2563EB]" strokeWidth={3} />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
        <a
          href={SUPPORT_ZALO}
          target="_blank"
          rel="noreferrer"
          className="mt-4 flex h-11 items-center justify-center rounded-xl bg-[#2563EB] text-sm font-semibold text-white hover:bg-[#1D4ED8]"
        >
          Liên hệ {SUPPORT_PHONE} 
        </a>
      </div>
    </div>
  );
}
