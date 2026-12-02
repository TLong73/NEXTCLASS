import { Suspense } from "react";
import type { Metadata } from "next";
import { DemoApp } from "@/components/demo/DemoApp";

export const metadata: Metadata = {
  title: "Demo lớp học — NextClass",
  description: "Điểm danh, chấm bài 3 phần, phiếu điểm Zalo và thiệp học phí VietQR.",
};

export default function DemoPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-[#64748B]">Đang mở bản demo...</p>}>
      <DemoApp />
    </Suspense>
  );
}
