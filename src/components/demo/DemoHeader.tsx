"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { NextClassLogo } from "@/components/NextClassLogo";
import { classTitle } from "@/lib/format";
import { PersonalizeDialog } from "@/components/demo/PersonalizeDialog";

export function DemoHeader({
  teacher,
  subject,
  accent,
  onProfile,
}: {
  teacher: string;
  subject: string;
  accent: string;
  onProfile?: (next: { teacher: string; subject: string; accent: string }) => void;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const title = !teacher ? "Lớp học của thầy cô" : teacher.startsWith("Lớp") ? teacher : classTitle(subject, teacher);

  function apply(next: { teacher: string; subject: string; accent: string }, close: boolean) {
    const params = new URLSearchParams();
    params.set("gv", next.teacher);
    params.set("mon", next.subject);
    params.set("color", next.accent);
    router.replace(`/demo?${params.toString()}`, { scroll: false });
    onProfile?.(next);
    if (close) setOpen(false);
  }

  return (
    <header className="border-b border-[#E2E8F0] bg-white">
      <div className="mx-auto flex w-full max-w-5xl items-start justify-between gap-3 px-4 py-3 md:px-8">
        <div className="min-w-0">
          <Link href="/" className="mb-2 inline-flex" aria-label="Về trang NextClass">
            <NextClassLogo variant="brand" size="sm" />
          </Link>
          <h1 className="font-heading text-xl font-extrabold tracking-tight md:text-2xl">{title}</h1>
          <span className="mt-2 inline-flex rounded-full border border-[#E2E8F0] px-2 py-0.5 text-[11px] font-semibold text-[#64748B]">
            Chế độ Demo tương tác
          </span>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="shrink-0 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-2 text-xs font-semibold"
        >
          Đổi tên GV Demo
        </button>
      </div>
      {open ? (
        <PersonalizeDialog
          teacher={teacher}
          subject={subject}
          accent={accent}
          onClose={() => setOpen(false)}
          onApply={apply}
        />
      ) : null}
    </header>
  );
}
