import type { Metadata } from "next";
import { WorkspacePage } from "@/components/demo/WorkspacePage";

export const metadata: Metadata = { title: "Lớp học", robots: { index: false, follow: false } };

export default function ClassesPage() {
  return <WorkspacePage initialTab="classroom" />;
}
