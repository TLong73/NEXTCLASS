import type { Metadata } from "next";
import { WorkspacePage } from "@/components/demo/WorkspacePage";

export const metadata: Metadata = { title: "Học phí", robots: { index: false, follow: false } };

export default function TuitionPage() {
  return <WorkspacePage initialTab="tuition" openClass />;
}