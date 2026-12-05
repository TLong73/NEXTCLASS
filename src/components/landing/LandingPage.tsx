import type { ReactNode } from "react";
import Link from "next/link";
import {
  Check,
  ChevronDown,
  Eye,
  Globe,
  Smartphone,
  X,
} from "lucide-react";
import { NextClassLogo } from "@/components/NextClassLogo";
import { DemoLinkBox } from "@/components/landing/DemoLinkBox";
import { HeroPreviewCards } from "@/components/landing/HeroPreviewCards";
import { SiteHeader } from "@/components/landing/SiteHeader";
import { TrialSignupButton } from "@/components/landing/TrialSignup";
import { COMPARE_ROWS, HOME_FAQS, JOURNEY_STEPS, LANDING_REVIEWS, PLUS_FEATURES, PRO_FEATURES } from "@/data/landing-content";

const ZALO_URL = "https://zalo.me/0982417689";
const SUPPORT_PHONE = "0982 417 689";

const STEP_ICONS = {
  preview: Eye,
  trial: Smartphone,
  domain: Globe,
} as const;

export function LandingPage() {
  return (
    <div className="min-h-screen bg-white text-[#0F172A]">
      <SiteHeader />
      <main>
        <Hero />
        <Comparison />
        <Journey />
        <Pricing />
        <Reviews />
        <Faq />
        <ClosingBanner />
      </main>
      <SiteFooter />
    </div>
  );
}

const TRUST_POINTS = ["Không cần thẻ tín dụng", "Bảo mật nội dung ", "Hỗ trợ sử dụng 1-1"] as const;

function Hero() {
  return (
    <section className="bg-gradient-to-b from-slate-50 via-white to-white">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-8 lg:py-20">
        <div>
          <p className="inline-flex rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
            Giải pháp quản lý cho cơ sở bồi dưỡng và giáo viên
          </p>
          <h1 className="font-heading mt-4 text-[1.75rem] font-extrabold leading-[1.15] tracking-tight text-slate-900 sm:text-[2.65rem]">
            <>Quản lý lớp, chấm bài cùng AI và thu học phí <span className="text-blue-600">nhanh gọn.</span></>
          </h1>
          <p className="mt-4 max-w-xl text-base leading-7 text-slate-600">
            Vận hành lớp học khó — Đã có NextClass lo.
          </p>
          <div className="mt-6">
            <DemoLinkBox />
          </div>
          <Link href="/login?mode=register" className="mt-3 inline-block text-sm font-semibold text-[#2563EB] hover:underline">
           
          </Link>
          <ul className="mt-3 flex flex-col gap-1 text-xs text-slate-500 sm:flex-row sm:flex-wrap sm:gap-x-4">
            {TRUST_POINTS.map((point) => (
              <li key={point}>✓ {point}</li>
            ))}
          </ul>
        </div>
        <HeroPreviewCards />
      </div>
    </section>
  );
}


function Comparison() {
  return (
    <section id="so-sanh" className="scroll-mt-28 border-t border-slate-200 bg-[#F8FAFC] py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="font-heading text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
           NextClass mang đến sự tiện lợi, khoa học
          </h2>
          <p className="mt-3 text-sm leading-6 text-slate-600 sm:text-base">
            Tối ưu hóa quản lý, tập trung vào việc giảng dạy
          </p>
        </div>
        <div className="mt-8 overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
          <div className="min-w-[760px]">
            <div className="grid grid-cols-[1.05fr_1fr_1.15fr] divide-x divide-slate-200 border-b border-[#E2E8F0] text-sm font-semibold text-slate-900">
              <p className="px-4 py-3">Công việc</p>
              <p className="px-4 py-3">Sổ giấy, Excel</p>
              <p className="relative bg-blue-50/40 px-4 py-3 font-medium">
                <span className="absolute inset-y-0 left-0 w-0.5 bg-[#2563EB]" aria-hidden="true" />
                Phần mềm NextClass
              </p>
            </div>
            {COMPARE_ROWS.map((row) => {
              return (
                <div key={row.task} className="grid grid-cols-[1.05fr_1fr_1.15fr] divide-x divide-slate-200 border-b border-[#E2E8F0] text-sm last:border-b-0">
                  <p className="px-4 py-3.5 font-semibold text-slate-900">{row.task}</p>
                  <p className="flex items-start gap-2 px-4 py-3.5 text-slate-500">
                    <X className="mt-0.5 h-4 w-4 shrink-0 text-red-600" strokeWidth={1.5} aria-hidden="true" />
                    {row.old}
                  </p>
                  <p className="relative flex items-start gap-2 bg-blue-50/40 px-4 py-3.5 font-medium text-slate-900">
                    <span className="absolute inset-y-0 left-0 w-0.5 bg-[#2563EB]" aria-hidden="true" />
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" strokeWidth={2.5} aria-hidden="true" />
                    {row.next}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

function Journey() {
  return (
    <section className="border-t border-slate-200 bg-white py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <h2 className="font-heading text-center text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          Bắt đầu ngay
        </h2>
        <div className="relative mt-10">
          <div className="pointer-events-none absolute top-8 right-[16%] left-[16%] hidden h-px bg-slate-200 md:block" />
          <ol className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {JOURNEY_STEPS.map((step) => {
              const Icon = STEP_ICONS[step.icon];
              return (
                <li
                  key={step.index}
                  className="relative rounded-2xl border border-slate-200 bg-white p-5 transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#2563EB] font-heading text-sm font-extrabold text-white">
                      {step.index}
                    </span>
                    <Icon className="h-5 w-5 text-[#06B6D4]" aria-hidden="true" />
                  </div>
                  <h3 className="font-heading mt-4 text-base font-bold text-slate-900">{step.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{step.text}</p>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}

function Pricing() {
  return (
    <section id="bang-gia" className="scroll-mt-28 border-t border-slate-200 bg-[#F8FAFC] py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="font-heading text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">Bảng giá hợp đồng năm học</h2>
          <p className="mt-3 text-sm leading-6 text-slate-600 sm:text-base">
        
          </p>
        </div>
        <div className="mx-auto mt-10 grid max-w-4xl items-stretch grid-cols-1 gap-8 md:grid-cols-2">
          <PriceCard
            name="NextClass Plus"
            price="3.500.000đ"
            monthly="tương đương ~290.000đ/tháng"
            renew="Gia hạn từ năm thứ 2: 1.500.000đ/năm"
            plan="classroom"
            features={PLUS_FEATURES}
            actionLabel="Dùng thử gói Plus 7 ngày"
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
      className={`relative flex h-full flex-col rounded-2xl p-6 ${
        featured
          ? "border-2 border-[#2563EB] bg-gradient-to-b from-blue-50/40 to-white shadow-xl shadow-blue-900/5"
          : "border border-slate-200 bg-white"
      }`}
    >
      {badge ? (
        <p className="absolute -top-3 left-6 rounded-full bg-[#2563EB] px-3 py-1 text-xs font-semibold text-white">
          {badge}
        </p>
      ) : null}

      <h3 className={`font-heading text-xl font-extrabold text-slate-900 ${badge ? "mt-2" : ""}`}>
        {name}
      </h3>

      {description ? (
        <p className="mt-1.5 text-sm leading-6 text-slate-600">{description}</p>
      ) : null}

      <div className="mt-4 flex items-baseline gap-1.5">
        <span className="font-heading text-3xl font-extrabold tracking-tight text-slate-900">
          {price}
        </span>
        <span className="whitespace-nowrap text-sm font-medium text-slate-500">
          / năm đầu
        </span>
      </div>

      <p className="mt-1 text-xs text-slate-500">({monthly})</p>
      <p className="mt-2 text-sm text-slate-500">{renew}</p>

      <ul className="mt-5 flex-1 space-y-2.5 text-sm leading-6 text-slate-700">
        {features.map((feature) => (
          <li key={feature} className="flex items-start gap-2">
            <Check className="mt-1 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            {feature}
          </li>
        ))}
      </ul>

      <div className="mt-6">
        <TrialSignupButton fullWidth plan={plan} label={actionLabel} variant={actionVariant} />
      </div>
    </article>
  );
}

function Reviews() {
  return (
    <section id="danh-gia" className="scroll-mt-28 border-t border-slate-200 bg-white py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <h2 className="font-heading text-center text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          Chia sẻ từ các thầy cô
        </h2>
        <p className="mx-auto mt-3 max-w-2xl text-center text-sm leading-6 text-slate-600 sm:text-base">
          Trải nghiệm thực tế của các giáo viên đang dùng NextClass
        </p>
        <div className="mt-8 grid gap-4 lg:grid-cols-3">
          {LANDING_REVIEWS.map((review) => {
            const initials = review.name
              .split(" ")
              .map((part) => part[0])
              .join("")
              .slice(0, 2)
              .toUpperCase();
            return (
              <article key={review.name} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 font-heading text-sm font-bold text-[#2563EB]">
                    {initials}
                  </span>
                  <div>
                    <p className="font-semibold text-slate-900">
                      {review.name}
                      <span className="font-normal text-slate-500"> • {review.schoolOrClass}</span>
                    </p>
                    <p className="text-sm tracking-wide text-amber-400" aria-label="5 sao">
                      ★★★★★
                    </p>
                  </div>
                </div>
                {review.imageUrl ? (
                  <img
                    src={review.imageUrl}
                    alt={`Tin nhắn Zalo của ${review.name}`}
                    className="mt-4 aspect-[4/5] w-full rounded-xl border border-slate-200 object-cover"
                  />
                ) : (
                  <ZaloPreview sender={review.chatPreview.sender} message={review.chatPreview.message} reply={review.chatPreview.reply} time={review.chatPreview.time} />
                )}
                <blockquote className="mt-4 border-l-2 border-slate-200 pl-3 text-sm leading-6 text-slate-700">{review.quote}</blockquote>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function ZaloPreview({ sender, message, reply, time }: { sender: string; message: string; reply: string; time: string }) {
  return (
    <div className="mt-4 rounded-xl border border-slate-200 bg-[#E7F3FF] p-3">
      <p className="text-xs font-bold text-[#0068FF]">Zalo</p>
      <div className="mt-2 max-w-[92%] rounded-2xl rounded-tl-md bg-white px-3 py-2 text-sm leading-5 text-slate-800">
        <p className="text-[11px] font-semibold text-slate-500">{sender}</p>
        <p>{message}</p>
        <p className="mt-1 text-right text-[10px] text-slate-400">{time}</p>
      </div>
      <div className="mt-2 ml-auto max-w-[92%] rounded-2xl rounded-tr-md bg-[#0068FF] px-3 py-2 text-sm leading-5 text-white">
        <p>{reply}</p>
        <p className="mt-1 text-right text-[10px] text-white/80">
          {time} · Đã xem
        </p>
      </div>
    </div>
  );
}

function Faq() {
  return (
    <section id="hoi-dap" className="scroll-mt-28 border-t border-slate-200 bg-[#F8FAFC] py-16 sm:py-20">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 sm:px-6 lg:grid-cols-[minmax(0,0.72fr)_minmax(0,1.28fr)] lg:gap-12">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <h2 className="font-heading text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">Hỏi đáp</h2>
         
          <div className="mt-5 flex flex-col gap-2 sm:flex-row lg:flex-col">
            <TrialSignupButton label="Dùng thử 7 ngày miễn phí" />
            <a
              href={ZALO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-900 hover:border-[#2563EB]"
            >
              Liên hệ Zalo
            </a>
          </div>
        </div>
        <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {HOME_FAQS.map((item, index) => (
            <details key={item.question} open={index === 0} className="group px-4 py-3">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold text-slate-900 [&::-webkit-details-marker]:hidden">
                {item.question}
                <ChevronDown className="h-4 w-4 shrink-0 text-slate-400 transition group-open:rotate-180" aria-hidden="true" />
              </summary>
              <p className="mt-2 pr-6 text-sm leading-6 text-slate-600">{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function ClosingBanner() {
  return (
    <section className="bg-white px-4 pb-16 sm:px-6 sm:pb-20">
      <div className="mx-auto max-w-6xl rounded-3xl bg-[#0F172A] px-6 py-10 text-white sm:px-10 sm:py-12">
        <h2 className="font-heading max-w-2xl text-2xl font-extrabold tracking-tight sm:text-3xl">
          Sẵn sàng trải nghiệm lớp học gọn gàng hơn ngay hôm nay?
        </h2>
        <p className="mt-3 max-w-xl text-sm leading-6 text-slate-300">
          Dùng thử 7 ngày trên chính lớp của thầy cô
        </p>
        <div className="mt-6">
          <TrialSignupButton label="Dùng thử 7 ngày miễn phí" />
        </div>
      </div>
    </section>
  );
}

function SiteFooter() {
  return (
    <footer className="border-t border-[#E2E8F0] bg-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-2 lg:grid-cols-4">
        <div>
          <NextClassLogo size="sm" />
          <p className="mt-3 text-sm leading-6 text-[#475569]">
            Điểm danh, chấm bài và gửi phiếu Zalo cho lớp dạy thêm. Phụ huynh không cần tải app.
          </p>
          <div className="mt-4 flex gap-2">
          <Social href="https://www.facebook.com/Nextclass.vn" label="Facebook">
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    className="h-4 w-4"
    aria-hidden="true"
  >
    <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5Z" />
  </svg>
</Social>

<Social href="https://www.youtube.com/@NEXTCLASS-VN" label="YouTube">
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    className="h-4 w-4"
    aria-hidden="true"
  >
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
          <FooterLink href="#so-sanh">So sánh</FooterLink>
          <FooterLink href="#bang-gia">Bảng giá</FooterLink>
          <FooterLink href="/demo">Lớp học mẫu</FooterLink>
          <FooterLink href="/login">Đăng nhập</FooterLink>
        </FooterCol>
        <FooterCol title="Hỗ trợ">
          <FooterLink href="#hoi-dap">Hỏi đáp</FooterLink>
          <FooterLink href="#danh-gia">Đánh giá</FooterLink>
          <FooterLink href="/dieu-khoan">Điều khoản sử dụng</FooterLink>
          <FooterLink href="/chinh-sach">Chính sách bảo mật</FooterLink>
        </FooterCol>
        <div>
          <p className="text-sm font-semibold">Liên hệ</p>
          <a href="mailto:hotro@nextclass.vn" className="mt-3 block text-sm text-[#334155] hover:text-[#2563EB]">
            hotro@nextclass.vn
          </a>
          <a href={`tel:${SUPPORT_PHONE.replace(/\s/g, "")}`} className="mt-1 block text-sm text-[#334155] hover:text-[#2563EB]">
            Zalo {SUPPORT_PHONE}
          </a>
          <a
            href={ZALO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex rounded-full bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1D4ED8]"
          >
            Liên hệ Zalo
          </a>
        </div>
      </div>
      <div className="border-t border-[#E2E8F0]">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-4 text-xs text-[#64748B] sm:flex-row sm:items-center sm:justify-between sm:px-6">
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
      <p className="text-sm font-semibold">{title}</p>
      <div className="mt-3 flex flex-col gap-2">{children}</div>
    </div>
  );
}

function FooterLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} className="text-sm text-[#334155] hover:text-[#2563EB]">
      {children}
    </a>
  );
}

function Social({ href, label, children }: { href: string; label: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E8F0] text-sm font-semibold text-[#0F172A] hover:border-[#2563EB] hover:text-[#2563EB]"
    >
      {children}
    </a>
  );
}
