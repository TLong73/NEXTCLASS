import type { Metadata } from "next";
import { WorkspacePage } from "@/components/demo/WorkspacePage";

export const metadata: Metadata = { title: "Chấm bài", robots: { index: false, follow: false } };

export default function GradePage() {
  return <WorkspacePage initialTab="grade" openClass />;
}
