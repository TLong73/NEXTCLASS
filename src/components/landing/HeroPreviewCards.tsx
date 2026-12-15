"use client";

import { type ReactNode, useEffect, useState } from "react";
import { NextClassLogo } from "@/components/NextClassLogo";

const SLIDES = [
  { id: "schedule", label: "Lịch & Điểm danh" },
  { id: "grading", label: "Chấm bài & Phổ điểm" },
  { id: "score-slip", label: "Phiếu báo điểm" },
  { id: "tuition-slip", label: "Học phí VietQR" },
] as const;

export function HeroShowcaseCarousel() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % SLIDES.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [paused]);

  function prevSlide() {
    setActiveIndex((current) => (current - 1 + SLIDES.length) % SLIDES.length);
  }

  function nextSlide() {
    setActiveIndex((current) => (current + 1) % SLIDES.length);
  }

  return (
    <div
      className="w-full"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      onTouchEnd={() => setPaused(false)}
    >
      {/* Khung sân khấu cố định chiều cao */}
      <div className="relative h-[490px] w-full overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_20px_50px_-24px_rgba(15,23,42,0.18)] sm:h-[510px]">
        {/* Thanh tiêu đề cửa sổ + Nút điều hướng Trái/Phải */}
        <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <div className="hidden items-center gap-1.5 sm:flex">
              <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
              <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
              <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
            </div>
            <span className="truncate rounded-md border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-bold text-[#2563EB]">
              {activeIndex + 1}/{SLIDES.length} · {SLIDES[activeIndex].label}
            </span>
          </div>

          <span className="hidden text-[11px] font-medium text-[#64748B] md:inline">
            nextclass.vn
          </span>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={prevSlide}
              aria-label="Màn hình trước"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#0F172A] transition hover:border-[#CBD5E1] hover:bg-[#F1F5F9]"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>
            <button
              type="button"
              onClick={nextSlide}
              aria-label="Màn hình tiếp theo"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#0F172A] transition hover:border-[#CBD5E1] hover:bg-[#F1F5F9]"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>
          </div>
        </div>

        {/* Thanh 4 vạch tiến trình bấm chọn nhanh từng bước */}
        <div className="grid grid-cols-4 gap-1.5 border-b border-[#E2E8F0] bg-white px-3.5 py-2">
          {SLIDES.map((slide, index) => {
            const active = index === activeIndex;
            const passed = index < activeIndex;
            return (
              <button
                key={slide.id}
                type="button"
                onClick={() => setActiveIndex(index)}
                aria-label={`Xem bước ${index + 1}: ${slide.label}`}
                className="group py-0.5 text-left"
              >
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      active || passed ? "w-full bg-[#2563EB]" : "w-0 bg-transparent group-hover:w-1/2 group-hover:bg-[#93C5FD]"
                    }`}
                  />
                </div>
              </button>
            );
          })}
        </div>

        {/* Nội dung 4 màn hình */}
        <div className="relative h-[calc(100%-61px)] w-full bg-[#F8FAFC]">
         {/* Slide 1: Thời khóa biểu & Điểm danh 4 trạng thái */}
         <SlideFrame visible={activeIndex === 0}>
            <div className="flex h-full flex-col space-y-3.5 p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-heading text-sm font-extrabold text-[#0F172A]">Thời khóa biểu tuần (T2 – CN)</p>
                </div>
                <span className="shrink-0 rounded-lg bg-[#2563EB] px-2.5 py-1 text-[11px] font-semibold text-white">
                  Có mặt cả lớp
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {[
                  { day: "Thứ 2 · 18:00", room: "Toán 12A1", count: "28/28 em", tone: "#1E3A8A" },
                  { day: "Thứ 4 · 18:00", room: "Toán 11A2", count: "24/25 em", tone: "#2563EB" },
                  { day: "Thứ 6 · 19:30", room: "Luyện đề 12", count: "32/32 em", tone: "#1E3A8A" },
                ].map((slot) => (
                  <div key={slot.day} className="rounded-xl p-2.5 text-white" style={{ backgroundColor: slot.tone }}>
                    <p className="text-[10px] text-white/80">{slot.day}</p>
                    <p className="mt-0.5 truncate text-xs font-bold">{slot.room}</p>
                    <p className="mt-1 text-[10.5px] font-medium text-cyan-200">{slot.count}</p>
                  </div>
                ))}
              </div>

              <div className="flex-1 rounded-xl border border-[#E2E8F0] bg-white p-3">
                <div className="mb-2.5 flex items-center justify-between">
                  <p className="text-[11px] font-bold text-[#475569]">Điểm danh buổi tối · Lớp Toán 12A1</p>
                  <span className="text-[10.5px] font-medium text-[#64748B]">08/12/2026</span>
                </div>
                <div className="space-y-2 text-xs">
                  {[
                    { name: "Nguyễn Minh Khang", status: "Có mặt", bg: "#15803D", color: "#FFFFFF" },
                    { name: "Trần Bảo Ngọc", status: "Nghỉ", bg: "#B91C1C", color: "#FFFFFF" },
                    { name: "Vũ Gia Huy", status: "Có mặt", bg: "#15803D", color: "#FFFFFF" },
                    { name: "Lê Hoàng Nam", status: "Nghỉ", bg: "#B91C1C", color: "#FFFFFF" },
                    { name: "Đặng Khánh Linh", status: "Có mặt", bg: "#15803D", color: "#FFFFFF" },
                  ].map((st) => (
                    <div
                      key={st.name}
                      className="flex items-center justify-between border-b border-[#F1F5F9] pb-1.5 last:border-0 last:pb-0"
                    >
                      <span className="font-medium text-[#0F172A]">{st.name}</span>
                      <span
                        className="rounded-md px-2 py-0.5 text-[10.5px] font-semibold"
                        style={{ backgroundColor: st.bg, color: st.color }}
                      >
                        {st.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </SlideFrame>

          {/* Slide 2: Chấm bài 3 phần & Phổ điểm */}
          <SlideFrame visible={activeIndex === 1}>
            <div className="flex h-full flex-col justify-between p-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-heading text-sm font-extrabold text-[#0F172A]">Đề khảo sát Hàm số - Số 01</p>
                    <p className="text-[11px] text-[#64748B]">Gửi link nextclass.vn/thi/hs01 qua Zalo · Chấm 3 phần</p>
                  </div>
                  <span className="shrink-0 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-1 text-[11px] font-semibold text-[#2563EB]">
                    Copy link Zalo
                  </span>
                </div>

                <div className="mt-3 rounded-xl border border-[#E2E8F0] bg-white p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0F172A]">Phổ điểm lớp 12A1</span>
                    <span className="text-[11px] font-semibold text-[#15803D]">TB: 8,15đ · Đạt ≥8đ: 68%</span>
                  </div>
                  <div className="mt-2 flex h-24 items-end gap-3">
                    {[
                      { label: "< 5đ", count: 1, h: 12, color: "#B91C1C" },
                      { label: "5 - 6.9đ", count: 4, h: 28, color: "#B45309" },
                      { label: "7 - 8.4đ", count: 11, h: 52, color: "#2563EB" },
                      { label: "8.5 - 10đ", count: 15, h: 72, color: "#15803D" },
                    ].map((b) => (
                      <div key={b.label} className="flex flex-1 flex-col items-center justify-end">
                        <span className="mb-1 text-[10px] font-bold text-[#0F172A]">{b.count}</span>
                        <div className="w-full rounded-t" style={{ height: b.h, backgroundColor: b.color }} />
                        <span className="mt-1 text-[10px] text-[#64748B]">{b.label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-white p-3 text-xs">
                {[
                  { name: "Nguyễn Minh Khang", detail: "I: 2,75 · II: 4,00 · III: 3,00", total: "9,75", grading: false },
                  { name: "Trần Bảo Ngọc", detail: "I: 2,50 · II: 3,50 · III: 2,50", total: "8,50", grading: false },
                  { name: "Phạm Thu Hà", detail: "Đang đối chiếu đáp án 3 phần...", total: "Đang chấm", grading: true },
                ].map((row) => (
                  <div key={row.name} className="flex items-center justify-between border-b border-[#F1F5F9] py-1.5 last:border-0">
                    <div>
                      <p className="font-semibold text-[#0F172A]">{row.name}</p>
                      <p className="text-[10.5px] text-[#64748B]">{row.detail}</p>
                    </div>
                    {row.grading ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-semibold text-[#2563EB]">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#2563EB]" />
                        {row.total}
                      </span>
                    ) : (
                      <span className="font-heading text-sm font-extrabold text-[#2563EB]">{row.total}</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </SlideFrame>

          {/* Slide 3: Phiếu báo kết quả gửi Zalo */}
          <SlideFrame visible={activeIndex === 2}>
            <div className="flex h-full items-center justify-center p-3">
              <div className="flex h-full w-full max-w-[335px] flex-col justify-between overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
                <div>
                  <div className="h-1.5 w-full bg-[#2563EB]" />
                  <div className="flex items-center justify-between px-4 pt-2.5">
                    <span className="rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-0.5 text-[9px] font-bold tracking-wider text-[#2563EB]">
                      PHIẾU BÁO KẾT QUẢ
                    </span>
                    <span className="text-[10px] font-semibold text-[#64748B]">01/12/2026</span>
                  </div>
                  <div className="px-4 pt-1.5">
                    <p className="font-heading text-sm font-extrabold text-[#0F172A]">Lớp Toán Thầy Minh Quân</p>
                    <p className="text-[10.5px] text-[#64748B]">Đề khảo sát Hàm số - Số 01</p>
                  </div>
                  <div className="mx-4 mt-2 flex items-center justify-between rounded-xl border border-[#DBEAFE] bg-[#F0F7FF] px-3 py-2">
                    <div>
                      <p className="font-heading text-sm font-extrabold text-[#0F172A]">Nguyễn Minh Khang</p>
                      <span className="mt-1 inline-block rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#2563EB]">
                        Xếp hạng 1/32
                      </span>
                    </div>
                    <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-full border-2 border-[#2563EB] bg-white">
                      <span className="font-heading text-lg font-extrabold text-[#2563EB]">9,75</span>
                    </div>
                  </div>
                  <div className="mx-4 mt-2 space-y-1 rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-[11px]">
                    <div className="flex justify-between"><span>Phần I · Trắc nghiệm</span><b>2,75 / 3,00</b></div>
                    <div className="flex justify-between"><span>Phần II · Đúng/Sai</span><b>4,00 / 4,00</b></div>
                    <div className="flex justify-between"><span>Phần III · Trả lời ngắn</span><b>3,00 / 3,00</b></div>
                  </div>
                  <div className="mx-4 mt-2 rounded-lg bg-[#F8FAFC] px-3 py-2 text-[10.5px] text-[#334155]">
                    <p className="font-bold text-[#2563EB]">NHẬN XÉT CỦA GIÁO VIÊN</p>
                    <p className="mt-0.5">Nắm chắc phần khảo sát hàm số, trình bày cẩn thận.</p>
                  </div>
                </div>
                <CardFooter />
              </div>
            </div>
          </SlideFrame>

          {/* Slide 4: Phiếu báo học phí VietQR */}
          <SlideFrame visible={activeIndex === 3}>
            <div className="flex h-full items-center justify-center p-3">
              <div className="flex h-full w-full max-w-[335px] flex-col justify-between overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
                <div>
                  <div className="h-1.5 w-full bg-[#2563EB]" />
                  <div className="flex items-center justify-between px-4 pt-2">
                    <span className="rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-0.5 text-[9px] font-bold tracking-wider text-[#2563EB]">
                      PHIẾU BÁO HỌC PHÍ
                    </span>
                    <span className="text-[10px] font-semibold text-[#64748B]">Tháng 12/2026</span>
                  </div>
                  <div className="px-4 pt-1">
                    <p className="font-heading text-sm font-extrabold text-[#0F172A]">Lớp Toán Thầy Minh Quân</p>
                  </div>
                  <div className="mx-4 mt-1.5 flex items-center justify-between rounded-xl border border-[#DBEAFE] bg-[#F0F7FF] px-3 py-1.5">
                    <div>
                      <p className="font-heading text-sm font-extrabold text-[#0F172A]">Nguyễn Minh Khang</p>
                      <span className="mt-0.5 inline-block rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#2563EB]">
                        8 buổi tính phí
                      </span>
                    </div>
                    <p className="font-heading text-lg font-extrabold text-[#2563EB]">1.200.000đ</p>
                  </div>
                  <div className="mx-4 mt-1.5 space-y-0.5 rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-[10.5px]">
                    <div className="flex justify-between"><span>Có mặt trong tháng</span><b>8 buổi</b></div>
                    <div className="flex justify-between"><span>Số buổi nghỉ</span><b>1 buổi</b></div>
                    <div className="flex justify-between"><span>Số buổi tính phí</span><b>8 buổi</b></div>
                    <div className="flex justify-between"><span>Đơn giá mỗi buổi</span><b>150.000đ</b></div>
                    <div className="mt-1 flex justify-between border-t border-[#E2E8F0] pt-1 font-bold text-[#0F172A]">
                      <span>TỔNG SỐ TIỀN</span>
                      <span className="text-[#2563EB]">1.200.000đ</span>
                    </div>
                  </div>
                  <div className="mx-4 mt-1.5 flex items-center gap-3">
                    <div className="flex w-[104px] shrink-0 flex-col items-center text-center">
                      <span className="text-[8.5px] font-extrabold tracking-widest text-[#0F172A]">VIETQR</span>
                      <div className="mt-0.5 h-[78px] w-[78px] rounded border border-[#E2E8F0] p-1">
                        <VietQrMatrix />
                      </div>
                      <span className="mt-0.5 text-[8.5px] font-bold text-[#334155]">napas 247 | MB</span>
                      <span className="text-[8px] text-[#64748B]">0987654321</span>
                    </div>
                    <div className="space-y-1 text-left">
                      <div>
                        <p className="text-[9px] text-[#64748B]">Số tiền</p>
                        <p className="font-heading text-xs font-extrabold text-[#0F172A]">1.200.000 VND</p>
                      </div>
                      <div>
                        <p className="text-[9px] text-[#64748B]">Nội dung</p>
                        <p className="text-[10.5px] font-semibold text-[#0F172A]">Nguyen Minh Khang 12A1</p>
                      </div>
                    </div>
                  </div>
                </div>
                <CardFooter />
              </div>
            </div>
          </SlideFrame>
        </div>
      </div>
    </div>
  );
}

export { HeroShowcaseCarousel as HeroPreviewCards };

function SlideFrame({ visible, children }: { visible: boolean; children: ReactNode }) {
  return (
    <div
      aria-hidden={!visible}
      className={`absolute inset-0 transition-all duration-300 ${
        visible ? "pointer-events-auto scale-100 opacity-100" : "pointer-events-none scale-[0.99] opacity-0"
      }`}
    >
      {children}
    </div>
  );
}

function CardFooter() {
  return (
    <div className="flex items-center gap-2 border-t border-[#F1F5F9] bg-[#F8FAFC] px-4 py-1.5">
      <NextClassLogo variant="mono" size="sm" showText={false} />
      <div className="text-[9.5px] leading-tight">
        <p className="font-medium text-[#64748B]">Hệ thống quản lý lớp học của Lớp Toán Thầy Minh Quân</p>
        <p className="text-[#94A3B8]">Vận hành bởi NextClass</p>
      </div>
    </div>
  );
}

function VietQrMatrix() {
  const dots: [number, number][] = [
    [8, 1], [10, 1], [12, 1], [8, 3], [11, 3], [12, 3], [9, 5], [11, 5],
    [1, 8], [3, 8], [5, 8], [7, 8], [9, 8], [12, 8], [15, 8], [17, 8], [19, 8],
    [2, 10], [4, 10], [8, 10], [10, 10], [13, 10], [16, 10], [18, 10],
    [1, 12], [5, 12], [7, 12], [11, 12], [14, 12], [17, 12], [19, 12],
    [8, 14], [10, 14], [12, 14], [15, 14], [18, 14],
    [9, 16], [11, 16], [13, 16], [16, 16], [19, 16],
    [8, 18], [12, 18], [14, 18], [17, 18],
    [10, 19], [13, 19], [15, 19], [18, 19],
  ];

  return (
    <svg viewBox="0 0 21 21" className="h-full w-full" fill="#0F172A" aria-hidden="true">
      <path d="M0 0h7v7H0V0zm1 1v5h5V1H1zm1 1h3v3H2V2z" />
      <path d="M14 0h7v7h-7V0zm1 1v5h5V1h-5zm1 1h3v3h-3V2z" />
      <path d="M0 14h7v7H0v-7zm1 1v5h5v-5H1zm1 1h3v3H2v-3z" />
      {dots.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width="1.15" height="1.15" />
      ))}
    </svg>
  );
}