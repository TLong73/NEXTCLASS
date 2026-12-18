"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

type SlideItem = {
  src: string;
  alt: string;
  w: number;
  h: number;
};

type Slide = {
  id: string;
  board: SlideItem;
  card: SlideItem;
};

const SLIDES: Slide[] = [
  {
    id: "attendance-tuition-card",
    board: {
      src: "/images/attendance.webp.jpg",
      alt: "Danh sách lớp và điểm danh trên NextClass",
      w: 1600,
      h: 760,
    },
    card: {
      src: "/images/tuition-card.webp.jpg",
      alt: "Phiếu báo học phí VietQR gửi Zalo",
      w: 1080,
      h: 980,
    },
  },
  {
    id: "grading-score-card",
    board: {
      src: "/images/grading.webp.jpg",
      alt: "Chấm bài và thống kê phổ điểm trên NextClass",
      w: 1600,
      h: 760,
    },
    card: {
      src: "/images/score-card-v2.webp", // sửa lại đúng tên + đuôi file từ lệnh ls
      alt: "Phiếu báo điểm gửi Zalo kèm nhận xét AI",
      w: 1080,
      h: 980,
    },
  },

  {
    id: "tuition-tuition-card",
    board: {
      src: "/images/tuition.webp.jpg",
      alt: "Bảng theo dõi học phí theo lớp trên NextClass",
      w: 1600,
      h: 760,
    },
    card: {
      src: "/images/tuition-card.webp.jpg",
      alt: "Phiếu báo học phí VietQR gửi Zalo",
      w: 1080,
      h: 980,
    },
  },
];

const INTERVAL_MS = 4000;

export function HeroShowcaseCarousel() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => {
      setActive((prev) => (prev + 1) % SLIDES.length);
    }, INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [paused, active]);

  return (
    <div
      className="w-full"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="relative w-full pb-[20%]">
        {/* Neo cố định chiều cao khung để chuyển cảnh không bị giật */}
        <div
          className="invisible aspect-[2.1/1] w-[92%]"
          aria-hidden="true"
        />

        {SLIDES.map((slide, index) => {
          const isActive = index === active;
          return (
            <div
              key={slide.id}
              aria-hidden={!isActive}
              className={`absolute inset-0 transition-opacity duration-700 ease-in-out ${
                isActive ? "z-10 opacity-100" : "pointer-events-none z-0 opacity-0"
              }`}
            >
              {/* Lớp nền trên trái: ảnh bảng ngang */}
              <div className="relative w-[92%] overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_18px_40px_-20px_rgba(15,23,42,0.18)]">
                <Image
                  src={slide.board.src}
                  alt={slide.board.alt}
                  width={slide.board.w}
                  height={slide.board.h}
                  priority={index === 0}
                  loading={index === 0 ? undefined : "eager"}
                  sizes="(max-width: 1024px) 90vw, 680px"
                  className="block h-auto w-full object-contain"
                />
              </div>

              {/* Lớp nổi góc dưới phải: ảnh phiếu gửi Zalo */}
              <div
                className={`absolute right-0 bottom-0 w-[44%] overflow-hidden rounded-2xl border-2 border-white bg-white shadow-[0_24px_50px_-14px_rgba(15,23,42,0.3)] ring-1 ring-slate-200/90 transition-transform duration-700 ease-out sm:w-[45%] ${
                  isActive ? "translate-y-0" : "translate-y-2"
                }`}
              >
                <Image
                  src={slide.card.src}
                  alt={slide.card.alt}
                  width={slide.card.w}
                  height={slide.card.h}
                  priority={index === 0}
                  loading={index === 0 ? undefined : "eager"}
                  sizes="(max-width: 1024px) 44vw, 340px"
                  className="block h-auto w-full object-contain"
                />
              </div>
            </div>
          );
        })}

        {/* Ô chấm nhỏ nằm gọn ở góc trống dưới bên trái */}
        <div className="absolute bottom-1 left-2 z-20 sm:bottom-2 sm:left-3">
          <div
            role="tablist"
            aria-label="Chuyển đổi ảnh minh họa"
            className="inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-white/95 px-3 py-1.5 shadow-sm backdrop-blur-xs"
          >
            {SLIDES.map((slide, index) => {
              const isActive = index === active;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={`Xem cảnh ${index + 1}/${SLIDES.length}`}
                  onClick={() => setActive(index)}
                  className={`h-2 cursor-pointer rounded-full transition-all duration-300 ${
                    isActive
                      ? "w-6 bg-[#2563EB]"
                      : "w-2 bg-slate-300 hover:bg-slate-400"
                  }`}
                />
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export { HeroShowcaseCarousel as HeroPreviewCard };
