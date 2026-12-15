import type { Metadata } from "next";
import { TakeExam } from "@/components/exam/TakeExam";

export const metadata: Metadata = {
  title: "Làm bài",
  description: "Chọn tên trong lớp, tô đáp án và nộp. Không cần đăng nhập.",
};

export default async function ExamPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <TakeExam slug={slug} />;
}
