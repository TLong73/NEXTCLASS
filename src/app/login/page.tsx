import { Suspense } from "react";
import type { Metadata } from "next";
import { LoginForm } from "@/components/LoginForm";

export const metadata: Metadata = {
  title: "Đăng nhập",
  description: "Giáo viên đăng nhập hoặc đăng ký dùng thử 30 ngày trên lớp thật.",
};

export default function LoginPage() {
  return (
    <Suspense fallback={<p className="bg-slate-50 p-6 text-sm text-slate-500">Đang mở trang đăng nhập...</p>}>
      <LoginForm />
    </Suspense>
  );
}
