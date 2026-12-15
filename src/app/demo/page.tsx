import { Suspense } from "react";
import type { Metadata } from "next";
import { DemoApp } from "@/components/demo/DemoApp";

export const metadata: Metadata = {
  title: "Lớp học mẫu",
  description: "Điểm danh, chấm bài 3 phần, phiếu điểm Zalo và thiệp học phí VietQR.",
};

export default function DemoPage() {
  return (
    <Suspense fallback={<p className="min-h-screen bg-[#F1F5F9] p-6 text-sm text-[#64748B]">Đang mở bản demo...</p>}>
      <DemoApp />
    </Suspense>
  );
}
