import Link from "next/link";
import type { ReactNode } from "react";
import { NextClassLogo } from "@/components/NextClassLogo";
import { DemoLinkBox } from "@/components/landing/DemoLinkBox";
import { ModuleTabs } from "@/components/landing/ModuleTabs";
import { TrialSignupButton } from "@/components/landing/TrialSignup";

const ZALO_ADVISORY_URL = "https://zalo.me";

const NAV = [
  { href: "#giai-phap", label: "Giải pháp" },
  { href: "#phan-he", label: "Phân hệ Grade & Classroom" },
  { href: "#bang-gia", label: "Bảng giá" },
] as const;

const COMPARISONS = [
  {
    topic: "Giao đề & Chấm bài",
    old: "Azota lỗi công thức Toán/Lý/Hóa, tốn point xuất file.",
    next: "Giữ thói quen gửi đề PDF qua Zalo, chấm phiếu trả lời 3 phần GDPT 2026 chuẩn xác 100%.",
  },
  {
    topic: "Báo điểm phụ huynh",
    old: "Nhắn tin tay 60 người mất 2 tiếng, gửi bảng chung thì mất lòng phụ huynh.",
    next: "Xuất ảnh Phiếu báo điểm cá nhân hóa trong 3 giây.",
  },
  {
    topic: "Điểm danh & Học bù",
    old: "Sổ tay/Excel dễ nhầm buổi nghỉ có phép.",
    next: "Điểm danh 1 chạm trên điện thoại, tự động cộng trừ buổi.",
  },
  {
    topic: "Nhắc học phí",
    old: "Ngại nhắn tin đòi tiền học.",
    next: "Xuất thiệp báo học phí lịch sự kèm mã VietQR điền sẵn số tiền từng học sinh.",
  },
] as const;

export function LandingPage() {
  return (
    <div className="min-h-screen bg-white text-[#0F172A]">
      <SiteHeader />
      <main>
        <Hero />
        <Comparison />
        <Modules />
        <Journey />
        <Pricing />
      </main>
      <SiteFooter />
    </div>
  );
}

function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/80 backdrop-blur-md">
      <div className="mx-auto hidden max-w-6xl grid-cols-[1fr_auto_1fr] items-center gap-4 px-6 py-3 lg:grid">
        <Link href="/" className="justify-self-start" aria-label="NextClass">
          <NextClassLogo size="sm" />
        </Link>
        <NavLinks />
        <DemoCta className="justify-self-end" />
      </div>
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 lg:hidden">
        <Link href="/" aria-label="NextClass">
          <NextClassLogo size="sm" />
        </Link>
        <DemoCta />
      </div>
      <nav className="flex flex-wrap justify-center gap-x-4 gap-y-1 border-t border-[#E2E8F0] px-4 py-2 lg:hidden" aria-label="Mục lục">
        <NavLinks compact />
      </nav>
    </header>
  );
}

function NavLinks({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`flex flex-wrap items-center justify-center ${compact ? "gap-x-4 gap-y-1" : "gap-6"}`}>
      {NAV.map((item) => (
        <a
          key={item.href}
          href={item.href}
          className={`font-medium text-[#0F172A] ${compact ? "text-xs" : "text-sm"}`}
        >
          {item.label}
        </a>
      ))}
    </div>
  );
}

function DemoCta({ className = "" }: { className?: string }) {
  return (
    <Link
      href="/demo"
      className={`inline-flex shrink-0 items-center rounded-lg bg-[#2563EB] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] sm:text-sm ${className}`}
    >
      Xem Demo trực tiếp
    </Link>
  );
}

function Hero() {
  return (
    <section className="bg-white">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:py-20">
        <div>
          <p className="inline-flex rounded-full border border-[#A5F3FC] bg-[#ECFEFF] px-3 py-1 text-xs font-semibold text-[#0E7490]">
            Giải pháp số hóa lớp học may đo cho giáo viên tự do
          </p>
          <h1 className="font-heading mt-5 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-[2.6rem]">
            Hệ thống quản lý lớp học & chấm bài tự động mang thương hiệu riêng của thầy/cô.
          </h1>
          <p className="mt-4 max-w-xl text-base leading-7 text-[#334155]">
            Ít thao tác thủ công hơn. Nhiều thời gian cho chuyên môn hơn. Vận hành trọn gói trên tên miền riêng — học sinh và phụ huynh không cần tải app.
          </p>
          <DemoLinkBox />
          <div className="mt-3">
            <TrialSignupButton prominent />
          </div>
        </div>
        <HeroPhones />
      </div>
    </section>
  );
}

function HeroPhones() {
  return (
    <div className="flex items-end justify-center gap-3 sm:gap-5" aria-hidden="true">
      <Phone>
        <div className="h-1.5 bg-[#2563EB]" />
        <div className="flex flex-1 flex-col px-3 py-3">
          <p className="text-[9px] font-semibold uppercase tracking-wide text-[#64748B]">Phiếu báo điểm</p>
          <p className="font-heading text-sm font-extrabold leading-tight">Lớp Toán Thầy Hùng</p>
          <p className="mt-2 text-[10px] text-[#64748B]">Nguyễn Minh Anh</p>
          <p className="font-heading text-3xl font-extrabold tracking-tight">8,75</p>
          <p className="text-[10px] text-[#64748B]">Xếp hạng 4/32</p>
          <p className="mt-2 text-[10px] font-semibold text-[#64748B]">Câu cần ôn lại</p>
          <p className="text-[10px] leading-4">Câu 7 (Phần II) · Câu 12 (Phần III)</p>
          <p className="mt-auto pt-3 text-[8px] leading-3 text-[#94A3B8]">
            Hệ thống quản lý lớp học của Lớp Toán Thầy Hùng • Vận hành bởi NextClass
          </p>
        </div>
      </Phone>
      <Phone className="mb-6">
        <div className="h-1.5 bg-[#06B6D4]" />
        <div className="flex flex-1 flex-col px-3 py-3">
          <p className="text-[9px] font-semibold uppercase tracking-wide text-[#64748B]">Thông báo học phí</p>
          <p className="font-heading text-sm font-extrabold leading-tight">Lớp Toán Thầy Hùng</p>
          <p className="mt-1 text-[10px] text-[#64748B]">Tháng 11 · Trần Gia Bảo</p>
          <p className="mt-2 text-[10px] text-[#64748B]">8 buổi · nghỉ phép 1</p>
          <p className="font-heading text-xl font-extrabold tracking-tight">1.200.000đ</p>
          <div className="mx-auto mt-2 grid h-16 w-16 grid-cols-5 gap-0.5 bg-white p-1">
            {Array.from({ length: 25 }, (_, index) => (
              <span key={index} className={index % 3 === 0 ? "bg-[#0F172A]" : "bg-[#E2E8F0]"} />
            ))}
          </div>
          <p className="mt-1 text-center text-[9px] text-[#64748B]">VietQR · số tiền sẵn</p>
          <p className="mt-auto pt-2 text-[8px] leading-3 text-[#94A3B8]">
            Hệ thống quản lý lớp học của Lớp Toán Thầy Hùng • Vận hành bởi NextClass
          </p>
        </div>
      </Phone>
    </div>
  );
}

function Phone({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`w-[168px] rounded-[26px] border border-[#E2E8F0] bg-white p-1.5 sm:w-[200px] ${className}`}>
      <div className="flex h-[280px] flex-col overflow-hidden rounded-[20px] border border-[#E2E8F0] bg-white sm:h-[320px]">
        {children}
      </div>
    </div>
  );
}

function Comparison() {
  return (
    <section id="giai-phap" className="scroll-mt-28 bg-[#F8FAFC] py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <h2 className="font-heading text-2xl font-extrabold tracking-tight sm:text-3xl">
          Cách làm cũ chắp vá và NextClass All-in-One
        </h2>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-[#475569] sm:text-base">
          Bốn điểm nghẽn giáo viên tự do gặp mỗi tuần, và cách NextClass gỡ trong một hệ thống mang tên lớp của thầy/cô.
        </p>
        <div className="mt-8 grid gap-4">
          {COMPARISONS.map((item) => (
            <article key={item.topic} className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
              <h3 className="font-heading border-b border-[#E2E8F0] px-4 py-3 text-base font-bold">{item.topic}</h3>
              <div className="grid md:grid-cols-2">
                <div className="px-4 py-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">Cách làm cũ chắp vá</p>
                  <p className="mt-2 text-sm leading-6">{item.old}</p>
                </div>
                <div className="border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-4 md:border-t-0 md:border-l">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#2563EB]">NextClass All-in-One</p>
                  <p className="mt-2 text-sm leading-6">{item.next}</p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function Modules() {
  return (
    <section id="phan-he" className="scroll-mt-28 bg-white py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <h2 className="font-heading text-2xl font-extrabold tracking-tight sm:text-3xl">Hai phân hệ, một sản phẩm</h2>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-[#475569] sm:text-base">
          NextClass Grade chấm bài. NextClass Classroom vận hành lớp. Giáo viên dùng chung một không gian, học sinh chỉ cần trình duyệt.
        </p>
        <ModuleTabs />
      </div>
    </section>
  );
}

function Journey() {
  const steps = [
    { step: "Bước 1", text: "Xem thử Demo 2 phút" },
    { step: "Bước 2", text: "Dùng thử 7 ngày trên lớp thật (miễn phí)" },
    { step: "Bước 3", text: "Hài lòng mới ký hợp đồng 1 năm và nhận tên miền riêng .vn" },
  ];

  return (
    <section className="border-y border-[#E2E8F0] bg-white py-12">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <h2 className="font-heading text-2xl font-extrabold tracking-tight sm:text-3xl">Ba bước để vận hành lớp thật</h2>
        <ol className="mt-6 grid gap-3 md:grid-cols-3">
          {steps.map((item) => (
            <li key={item.step} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#2563EB]">{item.step}</p>
              <p className="mt-2 text-sm font-medium leading-6">{item.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Pricing() {
  return (
    <section id="bang-gia" className="scroll-mt-28 bg-[#F8FAFC] py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <h2 className="font-heading text-2xl font-extrabold tracking-tight sm:text-3xl">
          Hợp đồng trọn gói theo năm học
        </h2>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-[#475569] sm:text-base">
          Một hợp đồng 12 tháng, không thu phí tháng. Năm đầu gồm bàn giao và vận hành. Gia hạn năm sau thấp hơn, không phát sinh chi phí ẩn.
        </p>
        <div className="mt-8 grid items-stretch gap-4 lg:grid-cols-2">
          <article className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
            <h3 className="font-heading text-xl font-extrabold">Gói NextClass Classroom</h3>
            <p className="font-heading mt-4 text-3xl font-extrabold tracking-tight">3.500.000đ</p>
            <p className="text-sm font-medium text-[#475569]">/ năm đầu</p>
            <p className="mt-2 text-sm italic text-[#64748B]">Gia hạn từ năm thứ 2: 1.500.000đ/năm</p>
            <ul className="mt-5 space-y-2 text-sm leading-6">
              <li>Tên miền phụ tengv.nextclass.vn</li>
              <li>Tối đa 2 lớp (80 học sinh)</li>
              <li>Điểm danh 1 chạm và quản lý ca học</li>
              <li>Xuất và copy thiệp học phí VietQR gửi Zalo</li>
            </ul>
            <div className="mt-5">
              <TrialSignupButton fullWidth plan="classroom" />
            </div>
          </article>
          <article className="relative rounded-2xl border-2 border-[#2563EB] bg-white p-6">
            <p className="absolute -top-3 left-6 max-w-[16rem] rounded-full bg-[#2563EB] px-3 py-1 text-xs font-semibold text-white">
              Khuyên dùng • Tặng tên miền .vn
            </p>
            <h3 className="font-heading mt-2 text-xl font-extrabold">Gói NextClass Pro</h3>
            <p className="font-heading mt-4 text-3xl font-extrabold tracking-tight">5.500.000đ</p>
            <p className="text-sm font-medium text-[#475569]">/ năm đầu</p>
            <p className="mt-2 text-sm italic text-[#64748B]">Gia hạn từ năm thứ 2: 2.200.000đ/năm</p>
            <ul className="mt-5 space-y-2 text-sm leading-6">
              <li>Tặng tên miền riêng .vn năm đầu, ví dụ toanthayhung.vn</li>
              <li>Không giới hạn lớp, tối đa 250 học sinh</li>
              <li>Toàn bộ gói Classroom và chấm phiếu 3 phần GDPT 2026</li>
              <li>Xuất và copy phiếu báo điểm ảnh Zalo</li>
            </ul>
            <div className="mt-5">
              <TrialSignupButton fullWidth plan="pro" />
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}

function SiteFooter() {
  return (
    <footer className="border-t border-[#E2E8F0] bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6">
        <NextClassLogo size="sm" />
        <div>
          <p className="font-heading text-base font-bold">Công ty TNHH Công nghệ Giáo dục NextClass</p>
          <p className="mt-2 max-w-xl text-sm leading-6 text-[#475569]">
            Hỗ trợ kỹ thuật trực tiếp qua Zalo. Hợp đồng theo năm học được nêu rõ trên bảng giá, không phát sinh chi phí ẩn.
          </p>
        </div>
        <a
          href={ZALO_ADVISORY_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex w-full items-center justify-center rounded-lg bg-[#2563EB] px-4 py-3 text-sm font-semibold text-white hover:bg-[#1D4ED8] sm:w-fit"
        >
          Nhận tư vấn & bản Demo miễn phí qua Zalo
        </a>
      </div>
    </footer>
  );
}
