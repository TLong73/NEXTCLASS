"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { TrialRegisterModal } from "@/components/TrialRegisterModal";
import type { TodayStatus } from "@/lib/billing";
import { DEFAULT_ACCENT, DEFAULT_SUBJECT, DEFAULT_TEACHER, parseAccent } from "@/lib/format";
import { mockAttemptsFor, type DemoAttempt } from "@/data/mockDemoData";
import { DemoHeader } from "@/components/demo/DemoHeader";
import { TabNav, type DemoTab } from "@/components/demo/TabNav";
import { AttendancePanel } from "@/components/demo/AttendancePanel";
import { GradePanel } from "@/components/demo/GradePanel";
import { ScoreCardPanel } from "@/components/demo/ScoreCardPanel";
import { TuitionPanel } from "@/components/demo/TuitionPanel";

export function DemoApp() {
  const searchParams = useSearchParams();
  const teacher = searchParams.get("gv")?.trim() || DEFAULT_TEACHER;
  const subject = searchParams.get("mon")?.trim() || DEFAULT_SUBJECT;
  const accent = parseAccent(searchParams.get("color") ?? DEFAULT_ACCENT);
  const [tab, setTab] = useState<DemoTab>("attendance");
  const [classId, setClassId] = useState("12a1");
  const [today, setToday] = useState<Record<string, TodayStatus>>({});
  const [live, setLive] = useState<DemoAttempt[]>([]);

  const attempts = useMemo(
    () => [...live.filter((item) => item.classId === classId), ...mockAttemptsFor(classId)],
    [classId, live],
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <div className="md:grid md:grid-cols-[232px_minmax(0,1fr)]">
      <TabNav tab={tab} accent={accent} onChange={setTab} placement="side" />
      <div className="min-w-0">
        <TrialStatusBar />
        <DemoHeader teacher={teacher} subject={subject} accent={accent} />
        <main className="mx-auto w-full max-w-5xl px-4 py-4 pb-28 md:px-8 md:pb-10">
          {tab === "attendance" ? (
            <AttendancePanel
              classId={classId}
              onClassId={setClassId}
              today={today}
              onToday={(studentId, status) =>
                setToday((current) => ({ ...current, [`${classId}:${studentId}`]: status }))
              }
            />
          ) : null}
          {tab === "grade" ? (
            <GradePanel
              classId={classId}
              accent={accent}
              attempts={attempts}
              onAttempt={(attempt) => setLive((current) => [attempt, ...current])}
            />
          ) : null}
          {tab === "score" ? (
            <ScoreCardPanel teacher={teacher} subject={subject} accent={accent} attempts={attempts} />
          ) : null}
          {tab === "tuition" ? (
            <TuitionPanel classId={classId} teacher={teacher} subject={subject} accent={accent} today={today} />
          ) : null}
        </main>
      </div>
      </div>
      <TabNav tab={tab} accent={accent} onChange={setTab} placement="bottom" />
    </div>
  );
}

function TrialStatusBar() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="border-b border-[#A5F3FC] bg-[#ECFEFF]">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-2 px-4 py-2 sm:flex-row sm:items-center sm:justify-between md:px-8">
          <p className="text-xs leading-5 text-[#0F172A] sm:text-sm">
            Chế độ Dùng thử miễn phí (7 ngày trên lớp thật) • Nâng cấp gói Năm học để nhận tên miền riêng .vn
          </p>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex w-fit shrink-0 items-center rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
          >
            Đăng ký dùng thử thật
          </button>
        </div>
      </div>
      <TrialRegisterModal key={open ? "open" : "closed"} isOpen={open} onClose={() => setOpen(false)} />
    </>
  );
}
