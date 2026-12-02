import type { Metadata } from "next";
import { SubmitWork } from "@/components/SubmitWork";

export const metadata: Metadata = {
  title: "Nộp bài — NextClass",
  description: "Phiếu trắc nghiệm và ảnh bài tự luận trên một màn hình, không cần đăng nhập.",
};

export default async function SubmitPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <SubmitWork slug={slug} />;
}
