"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";

const GRADE_POINTS = [
  "Phần I — trắc nghiệm A/B/C/D, chia đều điểm.",
  "Phần II — Đúng/Sai 4 ý, lũy tiến 0,1 / 0,25 / 0,5 / 1,0 điểm.",
  "Phần III — trả lời ngắn, nhận cả dấu phẩy và dấu chấm.",
  "Thống kê tỷ lệ câu sai của cả lớp.",
  "Xuất phiếu báo điểm ảnh, copy một chạm gửi Zalo.",
];

const CLASSROOM_POINTS = [
  "Quản lý ca học theo từng lớp.",
  "Điểm danh 1 chạm ngay trên điện thoại.",
  "Điểm danh Có mặt hoặc Nghỉ. Buổi nghỉ không tính học phí.",
  "Xuất thiệp học phí VietQR đúng số tiền từng học sinh.",
];

export function ModuleTabs() {
  const [tab, setTab] = useState<"grade" | "classroom">("grade");
  const points = tab === "grade" ? GRADE_POINTS : CLASSROOM_POINTS;

  return (
    <div className="mt-8 rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-6">
      <div role="tablist" aria-label="Phân hệ NextClass" className="grid grid-cols-2 gap-2">
        <TabButton active={tab === "grade"} onClick={() => setTab("grade")} id="tab-grade" controls="panel-grade">
          NextClass Grade
        </TabButton>
        <TabButton
          active={tab === "classroom"}
          onClick={() => setTab("classroom")}
          id="tab-classroom"
          controls="panel-classroom"
        >
          NextClass Classroom
        </TabButton>
      </div>
      <div
        role="tabpanel"
        id={tab === "grade" ? "panel-grade" : "panel-classroom"}
        aria-labelledby={tab === "grade" ? "tab-grade" : "tab-classroom"}
        className="mt-6"
      >
        <p className="font-heading text-lg font-bold">
          {tab === "grade" ? "Chấm bài 3 phần, báo điểm bằng ảnh" : "Lớp học, điểm danh và học phí"}
        </p>
        <ul className="mt-4 space-y-3">
          {points.map((point) => (
            <li key={point} className="flex gap-3 text-sm leading-6">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#06B6D4]" />
              <span>{point}</span>
            </li>
          ))}
        </ul>
        <Link href="/demo" className="mt-6 inline-flex text-sm font-semibold text-[#2563EB]">
          Xem phân hệ này trên bản demo
        </Link>
      </div>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  id,
  controls,
  children,
}: {
  active: boolean;
  onClick: () => void;
  id: string;
  controls: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      id={id}
      aria-selected={active}
      aria-controls={controls}
      onClick={onClick}
      className={`rounded-lg px-3 py-3 text-sm font-semibold ${
        active ? "bg-[#0F172A] text-white" : "border border-[#E2E8F0] bg-white text-[#0F172A]"
      }`}
    >
      {children}
    </button>
  );
}
