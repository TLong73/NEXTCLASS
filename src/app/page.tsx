import type { Metadata } from "next";
import { LandingPage } from "@/components/landing/LandingPage";

export const metadata: Metadata = {
  title: "NextClass — Hệ thống quản lý lớp học & chấm bài mang thương hiệu riêng",
  description:
    "Công ty TNHH Công nghệ Giáo dục NextClass. Ít thao tác thủ công hơn. Nhiều thời gian cho chuyên môn hơn. Tạo bản demo lớp học theo tên thầy cô.",
};

export default function HomePage() {
  return <LandingPage />;
}
