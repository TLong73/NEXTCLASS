import { Suspense } from "react";
import { DemoApp } from "@/components/demo/DemoApp";
import type { DemoTab } from "@/lib/classStore";

export function WorkspacePage({ initialTab, openClass = false }: { initialTab?: DemoTab; openClass?: boolean }) {
  return (
    <Suspense fallback={<p className="min-h-screen bg-[#F8FAFC] p-6 text-sm text-[#64748B]">Đang mở lớp học...</p>}>
      <DemoApp initialTab={initialTab} openClass={openClass} />
    </Suspense>
  );
}
