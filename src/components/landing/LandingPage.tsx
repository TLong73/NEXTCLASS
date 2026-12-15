"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  Award,
  BarChart3,
  Bot,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  MessageCircle,
  QrCode,
  RefreshCw,
  UserCheck,
  X,
} from "lucide-react";
import { NextClassLogo } from "@/components/NextClassLogo";
import { HeroShowcaseCarousel } from "@/components/landing/HeroPreviewCards";
import { SiteHeader } from "@/components/landing/SiteHeader";
import { TrialSignupButton } from "@/components/landing/TrialSignup";
import {
  COMPARE_ROWS,
  HOME_FAQS,
  JOURNEY_STEPS,
  LANDING_REVIEWS,
  PLUS_FEATURES,
  PRO_FEATURES,
} from "@/data/landing-content";

const ZALO_URL = "https://zalo.me/0982417689";
const SUPPORT_PHONE = "0982 417 689";


const TRUST_POINTS = ["Không cần thẻ tín dụng", "Bảo mật nội dung ", "Hỗ trợ sử dụng 1-1"] as const;


const COMPARE_COLS = "md:grid-cols-[0.95fr_1.15fr_1.15fr]";

export function LandingPage() {
  return (
    <div className="min-h-screen bg-white text-[#0F172A] antialiased">
      <SiteHeader />
      <main>
        <Hero />
        <Comparison />
        <Journey />
        <Pricing />
        <Reviews />
        <Faq />
      </main>
      <SiteFooter />
    </div>
  );
}

function SectionHeading({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <h2 className="font-heading text-balance text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl sm:leading-[1.15]">
        {title}
      </h2>
      {subtitle ? <p className="mt-3 text-base leading-7 text-slate-600">{subtitle}</p> : null}
    </div>
  );
}

function Hero() {
  return (
    <section className="relative isolate overflow-hidden bg-[#F8FAFC]">
      {/* Lớp lưới chấm bi đồng bộ với các section bên dưới */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          backgroundImage: "radial-gradient(rgba(148, 163, 184, 0.28) 1px, transparent 1px)",
          backgroundSize: "22px 22px",
        }}
      />

      {/* Vầng sáng xanh nhạt lan từ trên xuống giống phần So sánh & Bảng giá */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_85%_60%_at_50%_0%,rgba(59,130,246,0.10),transparent_72%)]"
      />

      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:gap-12 lg:py-14">
        <div>
          <p className="inline-flex rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-1.5 text-xs font-semibold text-[#2563EB]">
            Giải pháp quản lý cho cơ sở bồi dưỡng và giáo viên
          </p>
          <h1 className="font-heading mt-5 text-balance text-[2rem] font-extrabold leading-[1.12] tracking-tight text-[#0F172A] sm:text-5xl lg:text-[3.25rem]">
            Quản lý lớp, chấm bài cùng AI và thu học phí{" "}
            <span className="text-[#2563EB]">nhanh gọn.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-7 text-[#475569]">
            Vận hành lớp học khó — Đã có NextClass lo.
          </p>
          <ul className="mt-7 space-y-3 text-sm font-medium text-[#334155] sm:text-base">
            {TRUST_POINTS.map((point) => (
              <li key={point} className="flex items-center gap-2.5">
                <Check className="h-4 w-4 shrink-0 text-[#2563EB]" strokeWidth={2.5} aria-hidden="true" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>

        <HeroShowcaseCarousel />
      </div>
    </section>
  );
}

const ROW_VISUALS = [
  {
    icon: CalendarDays,
    iconBg: "from-blue-600 to-indigo-600",
  },
  {
    icon: UserCheck,
    iconBg: "from-sky-500 to-blue-600",
  },
  {
    icon: RefreshCw,
    iconBg: "from-cyan-500 to-teal-600",
  },
  {
    icon: Bot,
    iconBg: "from-indigo-600 to-violet-600",
  },
  {
    icon: Award,
    iconBg: "from-blue-600 to-cyan-500",
  },
  {
    icon: QrCode,
    iconBg: "from-emerald-500 to-teal-600",
  },
  {
    icon: BarChart3,
    iconBg: "from-slate-800 to-blue-900",
  },
] as const;

function Comparison() {
  return (
    <section
      id="tinh-nang"
      className="relative isolate scroll-mt-20 overflow-hidden border-t border-slate-200 bg-gradient-to-b from-[#EEF4FF] via-[#F8FAFC] to-white py-11 sm:py-14"
    >
      {/* Nền đồ họa kiểu Slide: lưới chấm + luồng sáng màu */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(#CBD5E1_1px,transparent_1px)] [background-size:22px_22px] opacity-60"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 -z-10 h-72 w-[680px] -translate-x-1/2 rounded-full bg-blue-400/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-0 bottom-10 -z-10 h-64 w-64 rounded-full bg-cyan-400/15 blur-3xl"
      />

<div className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* Tiêu đề trung tâm + 2 Sticker Trước / Sau hai bên */}
        <div className="relative mx-auto flex max-w-6xl items-center justify-center py-2">
          {/* STICKER TRÁI: Cách làm cũ (Sổ giấy, Excel) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-1/2 hidden w-[178px] -translate-y-1/2 -rotate-3 select-none lg:block xl:w-[208px]"
          >
            <div className="rounded-2xl border-2 border-white bg-white/95 p-3 shadow-[0_14px_30px_-12px_rgba(15,23,42,0.18)] ring-1 ring-slate-200/90">
              <div className="flex items-center justify-between gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-md bg-red-50 px-1.5 py-0.5 text-[10px] font-bold text-red-500">
                  <FileSpreadsheet className="h-3 w-3" />
                  Cách cũ
                </span>
                <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-red-100 text-red-500">
                  <X className="h-2.5 w-2.5" strokeWidth={3} />
                </span>
              </div>

              {/* Mô phỏng lưới sổ giấy / Excel chằng chịt */}
              <div className="mt-2 grid grid-cols-3 gap-1 rounded-lg border border-slate-200/80 bg-slate-50 p-1.5">
                <span className="h-2 rounded-xs bg-slate-300/80" />
                <span className="h-2 rounded-xs bg-red-200/80" />
                <span className="h-2 rounded-xs bg-slate-300/80" />
                <span className="h-2 rounded-xs bg-amber-200/80" />
                <span className="h-2 rounded-xs bg-slate-300/80" />
                <span className="h-2 rounded-xs bg-red-200/80" />
              </div>

              <p className="mt-2 text-[11px] font-semibold text-slate-400 line-through">
                Sổ giấy, Excel rời rạc
              </p>
            </div>
          </div>

          <div className="max-w-xl">
            <SectionHeading
              title="NextClass mang đến sự tiện lợi, khoa học"
              subtitle="Tối ưu hóa quản lý, tập trung vào việc giảng dạy"
            />
          </div>

          {/* STICKER PHẢI: Cách làm mới (Điểm danh & Lịch học NextClass) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-0 top-1/2 hidden w-[178px] -translate-y-1/2 rotate-3 select-none lg:block xl:w-[208px]"
          >
            <div className="rounded-2xl border-2 border-white bg-white/95 p-3 shadow-[0_14px_30px_-12px_rgba(37,99,235,0.24)] ring-1 ring-blue-200/90">
              <div className="flex items-center justify-between gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-[#2563EB]">
                  <CalendarDays className="h-3 w-3" />
                  T2 – CN
                </span>
                <span className="text-[10px] font-semibold text-emerald-600">32/32 HS</span>
              </div>

              {/* Mô phỏng thẻ điểm danh trên điện thoại */}
              <div className="mt-2 space-y-1 rounded-lg border border-blue-100/80 bg-blue-50/40 p-1.5 text-[10px]">
                <div className="flex items-center justify-between rounded bg-white px-1.5 py-1 shadow-2xs">
                  <span className="font-semibold text-slate-700">Minh Khang</span>
                  <span className="inline-flex items-center gap-0.5 font-bold text-emerald-600">
                    <Check className="h-2.5 w-2.5" strokeWidth={3} />
                    Có mặt
                  </span>
                </div>
                <div className="flex items-center justify-between rounded bg-white px-1.5 py-1 shadow-2xs">
                  <span className="font-semibold text-slate-700">Gia Hân</span>
                  <span className="font-bold text-[#B91C1C]">Nghỉ</span>
                </div>
              </div>
            </div>
          </div>
        </div>
        {/* Khung Slide trình chiếu chính */}
        <div className="mt-8 rounded-[28px] border border-white/80 bg-white/75 p-3 shadow-[0_24px_60px_-24px_rgba(15,23,42,0.16)] ring-1 ring-slate-200/80 backdrop-blur-md sm:p-6">
          {/* Thanh tiêu đề 3 cột bo tròn đồng bộ trên Slide (Desktop) */}
          <div className="hidden items-center gap-4 pb-4 lg:grid lg:grid-cols-[230px_1fr_1.18fr]">
            <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200/90 bg-white px-4 py-3 text-slate-900 shadow-2xs">
              <span className="h-2 w-2 rounded-full bg-[#2563EB]" aria-hidden="true" />
              <span className="font-heading text-sm font-bold">Công việc</span>
            </div>

            <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200/90 bg-slate-100/90 px-4 py-3 text-slate-500">
              <FileSpreadsheet className="h-4 w-4 text-slate-400" aria-hidden="true" />
              <span className="font-heading text-sm font-bold">Sổ giấy, Excel</span>
            </div>

            <div className="flex items-center justify-center rounded-2xl bg-gradient-to-r from-[#0F172A] via-[#1E3A8A] to-[#2563EB] px-4 py-3 text-white shadow-[0_10px_24px_-10px_rgba(37,99,235,0.65)]">
              <span className="font-heading text-sm font-extrabold tracking-wide">
                Phần mềm NextClass
              </span>
            </div>
          </div>

          {/* Danh sách từng hàng dạng thẻ Slide */}
          <div className="space-y-3">
            {COMPARE_ROWS.map((row, idx) => {
              const visual = ROW_VISUALS[idx % ROW_VISUALS.length];
              const TaskIcon = visual.icon;

              return (
                <div
                  key={row.task}
                  className="group rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-2xs transition duration-200 hover:border-blue-200 hover:shadow-md sm:p-4 lg:grid lg:grid-cols-[230px_1fr_1.18fr] lg:items-center lg:gap-4 lg:p-3"
                >
                  {/* Cột 1: Huy hiệu hình ảnh + Tên công việc */}
                  <div className="flex items-center gap-3 pb-3 lg:px-2 lg:pb-0">
                    <span
                      className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${visual.iconBg} text-white shadow-sm transition group-hover:scale-105`}
                    >
                      <TaskIcon className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />
                    </span>
                    <h3 className="font-heading text-base font-extrabold text-slate-900">
                      {row.task}
                    </h3>
                  </div>

                  {/* Cột 2: Thẻ Sổ giấy, Excel */}
                  <div className="rounded-xl border border-slate-200/70 bg-slate-50/90 px-3.5 py-3 lg:flex lg:h-full lg:items-center">
                    <div className="w-full">
                      <span className="mb-1 block text-[11px] font-bold tracking-wide text-slate-400 uppercase lg:hidden">
                        Sổ giấy, Excel
                      </span>
                      <p className="flex items-start gap-2.5 text-sm leading-6 text-slate-500">
                        <span className="mt-1 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-red-100/90 text-red-500">
                          <X className="h-3 w-3" strokeWidth={2.75} aria-hidden="true" />
                        </span>
                        <span>{row.old}</span>
                      </p>
                    </div>
                  </div>

                  {/* Cột 3: Thẻ Phần mềm NextClass */}
                  <div className="mt-2.5 rounded-xl border border-blue-200/80 bg-gradient-to-r from-blue-50/90 via-blue-50/50 to-cyan-50/60 px-3.5 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] lg:mt-0 lg:flex lg:h-full lg:items-center">
                    <div>
                      <span className="mb-1 block text-[11px] font-bold tracking-wide text-[#2563EB] uppercase lg:hidden">
                        Phần mềm NextClass
                      </span>
                      <p className="flex items-start gap-2.5 text-sm font-semibold leading-6 text-slate-900">
                        <span className="mt-1 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#2563EB] text-white shadow-2xs">
                          <Check className="h-3 w-3" strokeWidth={3.25} aria-hidden="true" />
                        </span>
                        <span>{row.next}</span>
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

const STEP_STYLES = [
  {
    badgeBg: "from-[#06B6D4] to-[#0284C7]",
    ringColor: "ring-cyan-100",
  },
  {
    badgeBg: "from-[#2563EB] to-[#1D4ED8]",
    ringColor: "ring-blue-100",
  },
  {
    badgeBg: "from-[#0F172A] to-[#1E3A8A]",
    ringColor: "ring-slate-200",
  },
] as const;

function Journey() {
  return (
    <section
      id="huong-dan"
      className="relative isolate scroll-mt-20 overflow-hidden border-t border-slate-200 bg-gradient-to-br from-[#F0F7FF] via-white to-[#ECFEFF]/70 py-14 sm:py-20"
    >
      {/* Nền đồ họa trải tràn: lưới chấm + quầng sáng + vòng tròn trang trí */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(#CBD5E1_1px,transparent_1px)] [background-size:24px_24px] opacity-65"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-8 -z-10 h-80 w-80 rounded-full bg-cyan-400/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-0 -bottom-24 -z-10 h-96 w-96 rounded-full bg-blue-500/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-[6%] -z-10 hidden h-[440px] w-[440px] -translate-y-1/2 rounded-full border border-blue-200/45 lg:block"
      />

      <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-[1.06fr_0.94fr] lg:gap-14">
        {/* CỘT TRÁI: Tiêu đề + 3 bước nối trục dọc */}
        <div>
          <h2 className="font-heading text-balance text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl sm:leading-[1.15]">
            Bắt đầu ngay
          </h2>
          <p className="mt-2.5 max-w-xl text-base leading-7 text-slate-600">
            Ba bước gọn nhẹ để đưa lớp học lên NextClass mà không làm gián đoạn lịch dạy
          </p>

          <ol className="relative mt-8 space-y-4">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-6 bottom-6 left-[31px] w-[3px] rounded-full bg-gradient-to-b from-[#06B6D4] via-[#2563EB] to-[#0F172A] sm:left-[35px]"
            />

            {JOURNEY_STEPS.map((step, i) => {
              const style = STEP_STYLES[i] ?? STEP_STYLES[0];

              return (
                <li
                  key={step.index}
                  className="group relative flex items-start gap-4 rounded-2xl p-2.5 transition duration-200 hover:bg-white/85 hover:shadow-[0_12px_30px_-15px_rgba(15,23,42,0.14)] hover:ring-1 hover:ring-slate-200/80 sm:gap-5 sm:p-3"
                >
                  <span
                    className={`relative z-10 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br font-heading text-base font-extrabold text-white shadow-sm ring-4 transition group-hover:scale-105 sm:h-12 sm:w-12 sm:text-lg ${style.badgeBg} ${style.ringColor}`}
                  >
                    {step.index}
                  </span>

                  <div className="min-w-0 flex-1 pt-0.5">
                    <h3 className="font-heading text-base font-extrabold text-slate-900 sm:text-lg">
                      {step.title}
                    </h3>
                    <p className="mt-1 text-sm leading-6 text-slate-600">{step.text}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>

        {/* CỘT PHẢI: Khung ảnh giáo viên (đã bỏ 2 sticker chéo) */}
        <div className="relative mx-auto w-full max-w-md lg:max-w-none">
          {/* Lớp nền nghiêng phía sau tạo chiều sâu Slide */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-2.5 rotate-2 rounded-[30px] bg-gradient-to-br from-[#06B6D4]/25 via-[#2563EB]/20 to-[#0F172A]/20"
          />

          <div className="relative aspect-[4/4.3] w-full overflow-hidden rounded-[26px] border-4 border-white bg-slate-100 shadow-[0_24px_52px_-20px_rgba(15,23,42,0.28)] ring-1 ring-slate-200/80">
            <img
              src="/images/giao-vien-nextclass.png"
              alt="Giáo viên sử dụng NextClass quản lý lớp học"
              className="h-full w-full object-cover object-[50%_25%]"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
function Pricing() {
  return (
    <section
      id="bang-gia"
      className="relative isolate scroll-mt-20 overflow-hidden border-t border-slate-200 bg-gradient-to-b from-[#F8FAFC] via-[#F2F7FF]/75 to-white py-14 sm:py-20"
    >
      {/* Nền đồ họa kiểu Slide: lưới chấm + quầng sáng dịu */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(#CBD5E1_1px,transparent_1px)] [background-size:22px_22px] opacity-60"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-24 left-[14%] -z-10 h-72 w-72 rounded-full bg-cyan-400/12 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-[14%] bottom-16 -z-10 h-80 w-80 rounded-full bg-blue-500/12 blur-3xl"
      />

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading title="Bảng giá gói năm học" />

        <div className="mx-auto mt-10 grid max-w-4xl grid-cols-1 items-stretch gap-8 md:grid-cols-2">
          <PriceCard
            name="NextClass Plus"
            price="3.500.000đ"
            monthly="tương đương ~290.000đ/tháng"
            renew="Gia hạn từ năm thứ 2: 1.500.000đ/năm"
            plan="classroom"
            features={PLUS_FEATURES}
            actionLabel="Dùng thử gói Plus 7 ngày miễn phí"
            actionVariant="dark"
          />
          <PriceCard
            name="NextClass Pro"
            price="5.500.000đ"
            monthly="tương đương ~458.000đ/tháng"
            renew="Gia hạn từ năm thứ 2: 2.200.000đ/năm"
            plan="pro"
            badge="Khuyên dùng"
            features={PRO_FEATURES}
            actionLabel="Dùng thử gói Pro 7 ngày miễn phí"
            actionVariant="solid"
            featured
          />
        </div>
      </div>
    </section>
  );
}

function PriceCard({
  name,
  description,
  price,
  monthly,
  renew,
  features,
  plan,
  badge,
  actionLabel,
  actionVariant,
  featured = false,
}: {
  name: string;
  description?: string;
  price: string;
  monthly: string;
  renew: string;
  features: readonly string[];
  plan: "classroom" | "pro";
  badge?: string;
  actionLabel: string;
  actionVariant: "dark" | "solid";
  featured?: boolean;
}) {
  return (
    <article
      className={`relative flex flex-col overflow-hidden rounded-[26px] transition duration-200 hover:-translate-y-1 ${
        featured
          ? "border-2 border-[#2563EB] bg-gradient-to-b from-[#EFF6FF]/75 via-white to-white shadow-[0_24px_54px_-24px_rgba(37,99,235,0.34)] md:-my-1.5"
          : "border border-slate-200/90 bg-white/95 shadow-[0_18px_44px_-24px_rgba(15,23,42,0.14)] hover:border-blue-200"
      }`}
    >
      <div className="flex flex-1 flex-col p-7 sm:p-8">
        {/* Tên gói & Tem Khuyên dùng */}
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-heading text-xl font-extrabold text-slate-900 sm:text-[22px]">
            {name}
          </h3>
          {badge ? (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#2563EB] px-3 py-1 font-heading text-xs font-bold text-white shadow-xs">
              <Award className="h-3.5 w-3.5" strokeWidth={2.4} aria-hidden="true" />
              {badge}
            </span>
          ) : null}
        </div>

        {description ? <p className="mt-1.5 text-sm leading-6 text-slate-600">{description}</p> : null}

        {/* Giá năm đầu */}
        <div className="mt-4 flex items-baseline gap-2">
          <span className="font-heading text-4xl font-extrabold tracking-tight text-slate-900 sm:text-[2.6rem]">
            {price}
          </span>
          <span className="whitespace-nowrap text-sm font-medium text-slate-500">/ năm đầu</span>
        </div>

        <p className="mt-1.5 text-sm text-slate-500">({monthly})</p>

        {/* Mức gia hạn từ năm thứ 2 */}
        <div
          className={`mt-4 flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-700 ring-1 ring-inset ${
            featured
              ? "bg-blue-50/80 ring-blue-200/80"
              : "bg-slate-50/90 ring-slate-200/80"
          }`}
        >
          <RefreshCw
            className={`h-4 w-4 shrink-0 ${featured ? "text-[#2563EB]" : "text-slate-500"}`}
            strokeWidth={2.2}
            aria-hidden="true"
          />
          <span>{renew}</span>
        </div>

        <div className="my-5 border-t border-dashed border-slate-200" />

        {/* Danh sách tính năng đồng nhất */}
        <ul className="flex-1 space-y-3 text-sm leading-6 text-slate-700">
          {features.map((feature) => (
            <li key={feature} className="flex items-start gap-3">
              <span
                className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                  featured
                    ? "bg-[#2563EB] text-white shadow-2xs"
                    : "bg-blue-50 text-[#2563EB] ring-1 ring-blue-200/80"
                }`}
              >
                <Check className="h-3 w-3" strokeWidth={3.25} aria-hidden="true" />
              </span>
              <span>{feature}</span>
            </li>
          ))}
        </ul>

        <div className="mt-7">
          <TrialSignupButton fullWidth plan={plan} label={actionLabel} variant={actionVariant} />
        </div>
      </div>
    </article>
  );
}

const REVIEW_AVATAR_GRADIENTS = [
  "from-[#06B6D4] to-[#0284C7]",
  "from-[#2563EB] to-[#1D4ED8]",
  "from-[#0F172A] to-[#1E3A8A]",
] as const;

function Reviews() {
  const trackRef = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);

  const updateScrollState = () => {
    const el = trackRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  useEffect(() => {
    updateScrollState();
    window.addEventListener("resize", updateScrollState);
    return () => window.removeEventListener("resize", updateScrollState);
  }, []);

  const slide = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const firstCard = el.firstElementChild as HTMLElement | null;
    const step = firstCard ? firstCard.offsetWidth + 24 : el.clientWidth * 0.8;
    el.scrollBy({ left: direction * step, behavior: "smooth" });
  };

  return (
    <section
      id="danh-gia"
      className="relative isolate scroll-mt-20 overflow-x-clip border-t border-slate-200 bg-gradient-to-b from-white via-[#F4F8FF]/80 to-[#F8FAFC] py-14 sm:py-20"
    >
      {/* Nền đồ họa kiểu Slide: lưới chấm + quầng sáng dịu */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(#CBD5E1_1px,transparent_1px)] [background-size:22px_22px] opacity-60"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-20 left-[10%] -z-10 h-72 w-72 rounded-full bg-cyan-400/12 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-[10%] bottom-16 -z-10 h-80 w-80 rounded-full bg-blue-500/12 blur-3xl"
      />

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading
          title="Chia sẻ từ các thầy cô"
          subtitle="Trải nghiệm thực tế của các giáo viên đang dùng NextClass"
        />

        <div className="relative mt-10">
          <button
            type="button"
            onClick={() => slide(-1)}
            disabled={!canPrev}
            aria-label="Xem đánh giá trước"
            className="hidden xl:inline-flex absolute -left-14 top-1/2 z-10 h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200/90 bg-white/95 text-[#0F172A] shadow-md backdrop-blur-xs transition hover:border-[#2563EB] hover:bg-[#2563EB] hover:text-white disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-slate-200/90 disabled:hover:bg-white/95 disabled:hover:text-[#0F172A]"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>

          <div
            ref={trackRef}
            onScroll={updateScrollState}
            className="flex snap-x snap-mandatory gap-6 overflow-x-auto scroll-smooth py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {LANDING_REVIEWS.map((review, index) => {
              const initials = review.name
                .split(" ")
                .map((part) => part[0])
                .join("")
                .slice(0, 2)
                .toUpperCase();
              const avatarGradient =
                REVIEW_AVATAR_GRADIENTS[index % REVIEW_AVATAR_GRADIENTS.length];

              return (
                <article
                  key={review.name}
                  className="group relative flex w-full shrink-0 snap-start flex-col rounded-[24px] border border-slate-200/90 bg-white/95 p-5 shadow-[0_18px_40px_-24px_rgba(15,23,42,0.14)] backdrop-blur-xs transition duration-200 hover:-translate-y-1 hover:border-blue-200 hover:shadow-[0_24px_48px_-22px_rgba(37,99,235,0.2)] sm:p-6 md:w-[calc(50%-12px)] lg:w-[calc(33.333%-16px)]"
                >
                  {/* Phần đầu thẻ: Avatar chuyển sắc theo bộ màu NextClass + thông tin giáo viên */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${avatarGradient} font-heading text-sm font-extrabold text-white shadow-xs ring-2 ring-white`}
                      >
                        {initials}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-heading text-[15px] font-bold text-slate-900">
                          {review.name}
                        </p>
                        <p className="truncate text-xs font-medium text-slate-500">
                          {review.schoolOrClass}
                        </p>
                      </div>
                    </div>

                    <span
                      className="shrink-0 rounded-full bg-amber-50/90 px-2.5 py-0.5 text-xs tracking-wider text-amber-400 ring-1 ring-amber-200/70"
                      aria-label="5 sao"
                    >
                      ★★★★★
                    </span>
                  </div>

                  {/* Khung minh họa tin nhắn Zalo hoặc ảnh thực tế */}
                  {review.imageUrl ? (
                    <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200/85 bg-slate-50 shadow-2xs">
                      <img
                        src={review.imageUrl}
                        alt={`Tin nhắn Zalo của ${review.name}`}
                        className="aspect-[4/5] w-full object-cover transition duration-300 group-hover:scale-[1.01]"
                      />
                    </div>
                  ) : (
                    <ZaloPreview
                      sender={review.chatPreview.sender}
                      message={review.chatPreview.message}
                      reply={review.chatPreview.reply}
                      time={review.chatPreview.time}
                    />
                  )}

                  {/* Khối trích dẫn cảm nhận kiểu Infographic Callout */}
                  <blockquote className="relative mt-4 flex-1 rounded-2xl border border-slate-200/75 bg-gradient-to-br from-slate-50/95 via-white to-blue-50/35 p-4 text-[14.5px] leading-6 text-slate-700">
                    <div className="flex items-start gap-3">
                      <span
                        aria-hidden="true"
                        className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]"
                      >
                        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current">
                          <path d="M9.983 3v7.391c0 5.704-3.731 9.57-8.983 10.609l-.995-2.151c2.432-.917 3.995-3.638 3.995-5.849h-4v-10h9.983zm14.017 0v7.391c0 5.704-3.748 9.571-9 10.609l-.996-2.151c2.433-.917 3.996-3.638 3.996-5.849h-3.983v-10h9.983z" />
                        </svg>
                      </span>
                      <p className="min-w-0 flex-1">{review.quote}</p>
                    </div>
                  </blockquote>
                </article>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => slide(1)}
            disabled={!canNext}
            aria-label="Xem đánh giá tiếp theo"
            className="hidden xl:inline-flex absolute -right-14 top-1/2 z-10 h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200/90 bg-white/95 text-[#0F172A] shadow-md backdrop-blur-xs transition hover:border-[#2563EB] hover:bg-[#2563EB] hover:text-white disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-slate-200/90 disabled:hover:bg-white/95 disabled:hover:text-[#0F172A]"
          >
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>

          <div className="mt-6 flex items-center justify-center gap-3 xl:hidden">
            <button
              type="button"
              onClick={() => slide(-1)}
              disabled={!canPrev}
              aria-label="Xem đánh giá trước"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200/90 bg-white text-[#0F172A] shadow-sm transition hover:border-[#2563EB] hover:bg-[#2563EB] hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => slide(1)}
              disabled={!canNext}
              aria-label="Xem đánh giá tiếp theo"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200/90 bg-white text-[#0F172A] shadow-sm transition hover:border-[#2563EB] hover:bg-[#2563EB] hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

function ZaloPreview({
  sender,
  message,
  reply,
  time,
}: {
  sender: string;
  message: string;
  reply: string;
  time: string;
}) {
  return (
    <div className="mt-4 overflow-hidden rounded-2xl border border-[#CFE3FF] bg-gradient-to-b from-[#EAF3FF] to-[#F4F9FF] shadow-2xs">
      {/* Thanh tiêu đề khung chat Zalo */}
      <div className="flex items-center justify-between border-b border-[#CFE3FF]/90 bg-white/85 px-3.5 py-2 backdrop-blur-xs">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-[#0068FF] font-heading text-[10px] font-extrabold text-white">
            Z
          </span>
          <p className="text-xs font-bold text-[#0068FF]">Zalo</p>
        </div>
        <div className="flex items-center gap-1" aria-hidden="true">
          <span className="h-1.5 w-1.5 rounded-full bg-slate-300" />
          <span className="h-1.5 w-1.5 rounded-full bg-slate-300" />
          <span className="h-1.5 w-1.5 rounded-full bg-[#0068FF]/60" />
        </div>
      </div>

      {/* Nội dung hội thoại */}
      <div className="space-y-2.5 p-3.5">
        <div className="max-w-[92%] rounded-2xl rounded-tl-md border border-blue-100/80 bg-white px-3.5 py-2.5 text-sm leading-5 text-slate-800 shadow-2xs">
          <p className="text-[11px] font-semibold text-slate-500">{sender}</p>
          <p className="mt-0.5">{message}</p>
          <p className="mt-1 text-right text-[10px] text-slate-400">{time}</p>
        </div>

        <div className="ml-auto max-w-[92%] rounded-2xl rounded-tr-md bg-gradient-to-br from-[#0068FF] to-[#0055D4] px-3.5 py-2.5 text-sm leading-5 text-white shadow-xs">
          <p>{reply}</p>
          <p className="mt-1 flex items-center justify-end gap-1 text-[10px] text-white/85">
            <span>{time} · Đã xem</span>
            <Check className="h-3 w-3" strokeWidth={2.75} aria-hidden="true" />
          </p>
        </div>
      </div>
    </div>
  );
}

const FAQ_BADGE_GRADIENTS = [
  "from-[#06B6D4] to-[#0284C7]",
  "from-[#2563EB] to-[#1D4ED8]",
  "from-[#0F172A] to-[#1E3A8A]",
] as const;

function Faq() {
  return (
    <section
      id="hoi-dap"
      className="relative isolate scroll-mt-20 overflow-x-clip border-t border-slate-200 bg-gradient-to-b from-[#F8FAFC] via-[#F2F7FF]/75 to-white py-14 sm:py-20"
    >
      {/* Nền đồ họa kiểu Slide: lưới chấm + quầng sáng dịu đồng bộ */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(#CBD5E1_1px,transparent_1px)] [background-size:22px_22px] opacity-60"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-16 left-[8%] -z-10 h-72 w-72 rounded-full bg-cyan-400/12 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-[8%] bottom-12 -z-10 h-80 w-80 rounded-full bg-blue-500/12 blur-3xl"
      />

      <div className="mx-auto grid max-w-6xl gap-8 px-4 sm:px-6 lg:grid-cols-[minmax(0,0.72fr)_minmax(0,1.28fr)] lg:gap-12">
        {/* Cột trái cố định khi cuộn trên Desktop */}
        <div className="lg:sticky lg:top-24 lg:self-start">
          <h2 className="font-heading text-balance text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl sm:leading-[1.15]">
            Câu hỏi thường gặp
          </h2>

          <div className="mt-6 inline-block">
            <a
              href={ZALO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-heading inline-flex items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] px-6 py-3.5 text-sm font-bold text-white shadow-[0_14px_28px_-12px_rgba(37,99,235,0.65)] ring-1 ring-blue-500/20 transition hover:-translate-y-0.5 hover:from-[#1D4ED8] hover:to-[#1E40AF]"
            >
              <MessageCircle className="h-4 w-4" strokeWidth={2.3} aria-hidden="true" />
              Liên hệ Zalo
            </a>
          </div>
        </div>

        {/* Cột phải: Danh sách thẻ hỏi đáp đánh số theo bộ màu NextClass */}
        <div className="space-y-3.5">
          {HOME_FAQS.map((item, index) => {
            const badgeGradient =
              FAQ_BADGE_GRADIENTS[index % FAQ_BADGE_GRADIENTS.length];
            const stepNumber = String(index + 1).padStart(2, "0");

            return (
              <details
                key={item.question}
                open={index === 0}
                className="group rounded-2xl border border-slate-200/90 bg-white/95 px-4 py-4 shadow-[0_12px_32px_-20px_rgba(15,23,42,0.14)] backdrop-blur-xs transition duration-200 hover:border-blue-200 open:border-[#2563EB]/45 open:bg-gradient-to-br open:from-white open:via-white open:to-[#EFF6FF]/65 open:shadow-[0_20px_44px_-22px_rgba(37,99,235,0.22)] sm:px-5 sm:py-4.5"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold text-slate-900 sm:gap-4 [&::-webkit-details-marker]:hidden">
                  <div className="flex min-w-0 items-center gap-3 sm:gap-4">
                    <span
                      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${badgeGradient} font-heading text-xs font-extrabold text-white shadow-2xs sm:h-9 sm:w-9`}
                    >
                      {stepNumber}
                    </span>
                    <span className="font-heading text-[15px] font-bold leading-snug text-slate-900 sm:text-base">
                      {item.question}
                    </span>
                  </div>

                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-100/90 text-slate-500 transition group-hover:bg-blue-50 group-hover:text-[#2563EB] group-open:rotate-180 group-open:bg-[#2563EB] group-open:text-white">
                    <ChevronDown className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
                  </span>
                </summary>

                <p className="mt-3.5 border-l-2 border-blue-200 pl-3.5 text-sm leading-6 text-slate-600 sm:ml-13">
                  {item.answer}
                </p>
              </details>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function SiteFooter() {
  return (
    <footer className="relative border-t border-slate-200 bg-gradient-to-b from-[#F8FAFC] to-[#F1F5F9]/75">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
        <div>
          <NextClassLogo size="sm" />
          <p className="mt-4 max-w-xs text-sm leading-6 text-slate-600">
            Quản lý lớp học, chấm bài cùng AI và thu học phí nhanh gọn cho lớp dạy thêm. Phụ huynh không cần tải app.
          </p>
          <div className="mt-5 flex gap-2.5">
            <Social href="https://www.facebook.com/Nextclass.vn" label="Facebook">
              <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
                <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5Z" />
              </svg>
            </Social>

            <Social href="https://www.youtube.com/@NEXTCLASS-VN" label="YouTube">
              <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
                <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
              </svg>
            </Social>

            <Social href="mailto:hotro@nextclass.vn" label="Email">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4"
                aria-hidden="true"
              >
                <rect width="20" height="16" x="2" y="4" rx="2" />
                <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
              </svg>
            </Social>
          </div>
        </div>

        <FooterCol title="Sản phẩm">
          <FooterLink href="#tinh-nang">Tính năng</FooterLink>
          <FooterLink href="#huong-dan">Hướng dẫn</FooterLink>
          <FooterLink href="#bang-gia">Bảng giá</FooterLink>
          <FooterLink href="/demo">Lớp học mẫu</FooterLink>
        </FooterCol>

        <FooterCol title="Hỗ trợ">
          <FooterLink href="#hoi-dap">Hỏi đáp</FooterLink>
          <FooterLink href="#danh-gia">Đánh giá</FooterLink>
          <FooterLink href="/dieu-khoan">Điều khoản sử dụng</FooterLink>
          <FooterLink href="/chinh-sach">Chính sách bảo mật</FooterLink>
        </FooterCol>

        <div>
          <p className="font-heading text-sm font-bold text-slate-900">Liên hệ</p>
          <a
            href="mailto:hotro@nextclass.vn"
            className="mt-3 block text-sm text-slate-600 transition hover:text-[#2563EB]"
          >
            Email: hotro@nextclass.vn
          </a>
          <a
            href={`tel:${SUPPORT_PHONE.replace(/\s/g, "")}`}
            className="mt-1.5 block text-sm text-slate-600 transition hover:text-[#2563EB]"
          >
            Zalo: {SUPPORT_PHONE}
          </a>
          <a
            href={ZALO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="font-heading mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] px-5 py-2.5 text-sm font-bold text-white shadow-[0_12px_24px_-12px_rgba(37,99,235,0.65)] transition hover:-translate-y-0.5 hover:from-[#1D4ED8] hover:to-[#1E40AF]"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            Liên hệ Zalo
          </a>
        </div>
      </div>

      <div className="border-t border-slate-200/80">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-[#64748B] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>© {new Date().getFullYear()} Công ty TNHH Công nghệ Giáo dục NextClass</p>
          <div className="flex gap-4">
            <FooterLink href="/dieu-khoan">Điều khoản sử dụng</FooterLink>
            <FooterLink href="/chinh-sach">Chính sách bảo mật</FooterLink>
          </div>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="font-heading text-sm font-bold text-slate-900">{title}</p>
      <div className="mt-3 flex flex-col gap-2.5">{children}</div>
    </div>
  );
}

function FooterLink({ href, children }: { href: string; children: ReactNode }) {
  const className = "text-sm text-slate-600 transition hover:text-[#2563EB]";
  if (href.startsWith("/")) {
    return (
      <Link href={href} className={className}>
        {children}
      </Link>
    );
  }
  return (
    <a href={href} className={className}>
      {children}
    </a>
  );
}

function Social({ href, label, children }: { href: string; label: string; children: ReactNode }) {
  const isExternal = href.startsWith("http");
  return (
    <a
      href={href}
      target={isExternal ? "_blank" : undefined}
      rel={isExternal ? "noopener noreferrer" : undefined}
      aria-label={label}
      className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/90 bg-white text-[#0F172A] shadow-2xs transition hover:-translate-y-0.5 hover:border-[#2563EB] hover:bg-[#2563EB] hover:text-white"
    >
      {children}
    </a>
  );
}