"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ChevronDown } from "lucide-react";
import { readGoogleAccount } from "@/lib/account";
import { canUseGrade, localISODate, useClassRoom, type DemoTab } from "@/lib/classStore";
import { detectHonorific } from "@/lib/honorific";
import { DemoHeader } from "@/components/demo/DemoHeader";
import { ClassFormModal, ClassroomBoard } from "@/components/demo/ClassroomBoard";
import { GradePanel } from "@/components/demo/GradePanel";
import { TuitionMonthSummary } from "@/components/demo/TuitionMonthSummary";
import { TuitionPanel } from "@/components/demo/TuitionPanel";
import { HelpDialog, OnboardingCoach, UpgradeCard, WelcomeModal } from "@/components/demo/WorkspaceChrome";

function dateForWeekday(weekday: number) {
  const date = new Date();
  const current = date.getDay() === 0 ? 7 : date.getDay();
  let delta = weekday - current;
  if (delta > 3) delta -= 7;
  if (delta < -3) delta += 7;
  date.setDate(date.getDate() + delta);
  return localISODate(date);
}

const CLASS_TABS: { id: DemoTab; label: string }[] = [
  { id: "classroom", label: "Danh sách lớp" },
  { id: "grade", label: "Chấm bài" },
  { id: "tuition", label: "Học phí" },
];

export function DemoApp() {
  const searchParams = useSearchParams();
  const room = useClassRoom();
  const [tab, setTab] = useState<DemoTab>("classroom");
  const [activeClassId, setActiveClassId] = useState<string | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [guideKey, setGuideKey] = useState(0);
  const [focusDate, setFocusDate] = useState("");
  const [creating, setCreating] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);

  const profile = room.state.profile;
  const teacher = profile?.teacherName || "";
  const subject = profile?.subject || "Toán";
  const selected = room.state.classes.find((item) => item.id === activeClassId) ?? null;
  const students = selected ? room.studentsFor(selected.id) : [];

  useEffect(() => {
    if (!room.ready) return;
    let cancel = false;
    void readGoogleAccount()
      .then((account) => {
        if (cancel || !account) return;
        const current = room.state.profile;
        if (current?.teacherName === account.name && current.email === account.email && current.avatarUrl === account.avatarUrl) return;
        room.setProfile({
          teacherName: account.name,
          subject: current?.subject || "Toán",
          honorific: current?.honorific ?? detectHonorific(account.name) ?? undefined,
          email: account.email,
          avatarUrl: account.avatarUrl,
        });
      })
      .finally(() => {
        if (!cancel) setAuthChecked(true);
      });
    return () => {
      cancel = true;
    };
  }, [room.ready]);

  useEffect(() => {
    if (activeClassId && !room.state.classes.some((item) => item.id === activeClassId)) {
      setActiveClassId(null);
    }
  }, [room.state.classes, activeClassId]);

  if (!room.ready) return <div className="min-h-screen bg-[#F1F5F9]" />;

  function handleSelectClass(nextClassId: string, weekday?: number) {
    if (typeof weekday === "number") setFocusDate(dateForWeekday(weekday));
    setActiveClassId(nextClassId);
    setTab("classroom");
  }

  function openTargetClass(nextTab: DemoTab) {
    const target = selected ?? room.state.classes[0];
    if (!target) {
      setCreating(true);
      return;
    }
    setActiveClassId(target.id);
    setTab(nextTab);
  }

  return (
    <div className="min-h-screen bg-[#F1F5F9] bg-[radial-gradient(ellipse_85%_35%_at_50%_0%,rgba(37,99,235,0.07),transparent)] text-[#0F172A]">
      <DemoHeader
        teacher={teacher}
        subject={subject}
        honorific={profile?.honorific ?? null}
        email={profile?.email}
        avatarUrl={profile?.avatarUrl}
        onHome={() => setActiveClassId(null)}
        onHelp={() => setHelpOpen(true)}
        onProfile={room.setProfile}
      />

      {!selected ? (
        <main className="mx-auto w-full max-w-7xl space-y-5 px-4 py-5 pb-16 md:px-8 md:py-6">
          <ClassroomBoard
            classes={room.state.classes}
            students={room.state.students}
            attendance={room.state.attendance}
            onSaveClass={room.saveClass}
            onDeleteClass={room.deleteClass}
            onAddStudents={room.addStudents}
            onSelectClass={handleSelectClass}
            onSaveStudent={room.saveStudent}
            onDeleteStudent={room.deleteStudent}
            onStatus={room.setStatus}
            onMarkAll={(id, date, studentIds) => room.markAll(id, date, studentIds, "present")}
          />
          {room.state.classes.length > 0 ? (
            <TuitionMonthSummary
              classes={room.state.classes}
              students={room.state.students}
              attendance={room.state.attendance}
              payments={room.state.payments}
              paymentSetup={room.state.paymentSetup}
              onOpenClass={(classId) => {
                setActiveClassId(classId);
                setTab("tuition");
              }}
            />
          ) : null}
        </main>
      ) : (
        <div>
          <div className="sticky top-0 z-20 border-b border-[#CBD5E1] bg-white">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-5 px-4 md:px-8">
              <div className="flex min-w-0 items-center gap-2 py-2.5">
                <button
                  type="button"
                  onClick={() => setActiveClassId(null)}
                  aria-label="Quay lại lịch tuần"
                  title="Quay lại lịch tuần"
                  className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-xl border border-[#CBD5E1] bg-white text-[#334155] transition hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#2563EB]"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div className="min-w-0">
                  <ClassSwitcher
                    classes={room.state.classes}
                    selectedId={selected.id}
                    countFor={(id) => room.studentsFor(id).length}
                    onChange={setActiveClassId}
                  />
                </div>
              </div>

              <div className="hidden h-5 w-px bg-[#E2E8F0] md:block" />

              <nav
                aria-label="Chức năng trong lớp"
                className="-mb-px flex w-full gap-1 overflow-x-auto border-t border-[#F1F5F9] md:w-auto md:border-t-0"
              >
                {CLASS_TABS.map((item) => {
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTab(item.id)}
                      className={`inline-flex shrink-0 cursor-pointer items-center border-b-2 px-3.5 py-3.5 text-sm font-semibold transition ${
                        active
                          ? "border-[#2563EB] text-[#2563EB]"
                          : "border-transparent text-[#64748B] hover:text-[#0F172A]"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>

          <main className="mx-auto w-full max-w-7xl px-4 py-5 pb-16 md:px-8 md:py-6">
            {tab === "classroom" ? (
              <ClassroomBoard
                embedded
                focusDate={focusDate}
                classes={[selected]}
                students={room.state.students}
                attendance={room.state.attendance}
                onSaveClass={room.saveClass}
                onAddStudents={room.addStudents}
                onSaveStudent={room.saveStudent}
                onDeleteStudent={room.deleteStudent}
                onStatus={room.setStatus}
                onMarkAll={(id, date, studentIds) => room.markAll(id, date, studentIds, "present")}
              />
            ) : null}

            {tab === "grade" ? (
              canUseGrade(room.state.profile) ? (
                <GradePanel
                  classId={selected.id}
                  classLabel={selected.name}
                  subject={subject}
                  teacher={teacher}
                  students={students}
                  exams={room.state.exams.filter((item) => item.classId === selected.id)}
                  attempts={room.state.attempts.filter((item) => item.classId === selected.id)}
                  onSaveExam={room.saveExam}
                  onExamAccess={room.setExamAccess}
                  onAttempt={room.addAttempt}
                />
              ) : (
                <UpgradeCard />
              )
            ) : null}

            {tab === "tuition" ? (
              students.length === 0 ? (
                <div className="space-y-3 rounded-2xl border border-[#CBD5E1] bg-white p-5 shadow-sm">
                  <p className="text-sm text-[#475569]">Lớp chưa có học sinh nên chưa có danh sách thu học phí.</p>
                  <button
                    type="button"
                    onClick={() => setTab("classroom")}
                    className="h-10 cursor-pointer rounded-xl bg-[#2563EB] px-3.5 text-sm font-semibold text-white hover:bg-[#1D4ED8]"
                  >
                    Sang Danh sách lớp
                  </button>
                </div>
              ) : (
                <TuitionPanel
                  classId={selected.id}
                  classes={room.state.classes}
                  onSaveClass={room.saveClass}
                  teacher={teacher}
                  attendance={room.state.attendance}
                  students={students}
                  payments={room.state.payments}
                  paymentSetup={room.state.paymentSetup}
                  onPaymentSetup={room.setPaymentSetup}
                  onTogglePaid={(input) => room.togglePaid({ ...input, classId: selected.id })}
                />
              )
            ) : null}
          </main>
        </div>
      )}

      {creating ? (
        <ClassFormModal
          title="Tạo lớp mới"
          existingClasses={room.state.classes}
          onClose={() => setCreating(false)}
          onSave={(next) => {
            room.saveClass(next);
            setCreating(false);
            setActiveClassId(next.id);
          }}
        />
      ) : null}

      {helpOpen ? (
        <HelpDialog
          onClose={() => setHelpOpen(false)}
          onRestartGuide={() => setGuideKey((value) => value + 1)}
        />
      ) : null}

      <OnboardingCoach
        key={guideKey}
        ready={authChecked && Boolean(profile)}
        classCount={room.state.classes.length}
        studentCount={room.state.students.length}
        examCount={room.state.exams.length}
        hasBank={Boolean(room.state.paymentSetup.bankAccount || room.state.paymentSetup.customQrUrl)}
        paused={creating || helpOpen}
        onCreateClass={() => setCreating(true)}
        onSample={() => room.loadSample()}
        onOpenClass={() => openTargetClass("classroom")}
        onOpenGrade={() => openTargetClass("grade")}
        onOpenTuition={() => openTargetClass("tuition")}
      />

      {authChecked && !profile ? (
        <WelcomeModal
          initialName={searchParams.get("gv")?.trim() || ""}
          initialSubject={searchParams.get("mon")?.trim() || "Toán"}
          onStart={room.setProfile}
        />
      ) : null}
    </div>
  );
}

function ClassSwitcher({
  classes,
  selectedId,
  countFor,
  onChange,
}: {
  classes: { id: string; name: string }[];
  selectedId: string;
  countFor: (id: string) => number;
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const boxRef = useRef<HTMLDivElement>(null);
  const selected = classes.find((item) => item.id === selectedId) ?? classes[0];
  const needle = query.trim().toLowerCase();
  const listed = classes.filter((item) => item.name.toLowerCase().includes(needle));

  useEffect(() => {
    if (!open) return;
    function onPointer(event: MouseEvent) {
      if (!boxRef.current?.contains(event.target as Node)) setOpen(false);
    }
    window.addEventListener("mousedown", onPointer);
    return () => window.removeEventListener("mousedown", onPointer);
  }, [open]);

  return (
    <div className="relative" ref={boxRef}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="font-heading inline-flex h-10 max-w-full cursor-pointer items-center gap-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 text-sm font-extrabold text-[#0F172A] hover:border-[#2563EB]"
      >
        <span className="truncate">{selected?.name}</span>
        <ChevronDown className="h-4 w-4 shrink-0 text-[#475569]" />
      </button>
      {open ? (
        <div className="absolute z-30 mt-1 w-72 rounded-xl border border-[#E2E8F0] bg-white p-2 shadow-lg">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Tìm tên lớp"
            className="h-9 w-full rounded-lg border border-[#E2E8F0] px-3 text-sm"
            autoFocus
          />
          <ul className="mt-2 max-h-64 overflow-y-auto">
            {listed.length === 0 ? <li className="px-2 py-2 text-sm text-[#64748B]">Không thấy lớp này.</li> : null}
            {listed.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(item.id);
                    setOpen(false);
                    setQuery("");
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2 py-2 text-left text-sm ${
                    item.id === selectedId ? "bg-[#EFF6FF] font-semibold text-[#2563EB]" : "hover:bg-[#F8FAFC]"
                  }`}
                >
                  <span className="truncate">{item.name}</span>
                  <span className="shrink-0 text-xs text-[#64748B]">{countFor(item.id)} em</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}