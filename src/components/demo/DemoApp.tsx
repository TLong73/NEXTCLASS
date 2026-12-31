"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { readGoogleAccount } from "@/lib/account";
import { currentTuitionMonth } from "@/lib/billing";
import { MenuSelect } from "@/components/ui/MenuSelect";
import { canUseGrade, useClassRoom, type DemoTab } from "@/lib/classStore";
import { detectHonorific } from "@/lib/honorific";
import { DemoHeader } from "@/components/demo/DemoHeader";
import { ClassFormModal, ClassroomBoard } from "@/components/demo/ClassroomBoard";
import { GradePanel } from "@/components/demo/GradePanel";
import { TuitionMonthSummary } from "@/components/demo/TuitionMonthSummary";
import { TuitionPanel } from "@/components/demo/TuitionPanel";
import { HelpDialog, OnboardingCoach, UpgradeCard, WelcomeModal } from "@/components/demo/WorkspaceChrome";

const CLASS_TABS: { id: DemoTab; label: string }[] = [
  { id: "classroom", label: "Danh sách lớp" },
  { id: "grade", label: "Chấm bài" },
  { id: "tuition", label: "Học phí" },
];

interface RemoteAccount {
  name?: string;
  email?: string;
  phone?: string;
  subject?: string;
  honorific?: "thay" | "co" | null;
  planTier?: "trial" | "plus" | "pro" | "plus_yearly" | "pro_yearly";
  trialEndsAt?: string | null;
  avatarUrl?: string;
}


function formatTeacherLabel(teacher: string, honorific?: "thay" | "co" | null): string {
  const normalized = teacher
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^thay(?=\s+\S)/i, "Thầy")
    .replace(/^co(?=\s+\S)/i, "Cô");

  if (!normalized) return "";

  const honorificText = honorific === "thay" ? "Thầy" : honorific === "co" ? "Cô" : "";
  if (honorificText && !/^(thầy|cô|lớp)(?=\s|$)/i.test(normalized)) {
    return `${honorificText} ${normalized}`;
  }
  return normalized;
}

export function DemoApp({ initialTab, openClass = false }: { initialTab?: DemoTab; openClass?: boolean }) {
  const searchParams = useSearchParams();
  const room = useClassRoom();
  const [tab, setTab] = useState<DemoTab>(initialTab ?? "classroom");
  const [activeClassId, setActiveClassId] = useState<string | null>(null);
  const [gradeView, setGradeView] = useState<"archive" | "grading">("archive");
  const [tuitionPeriod, setTuitionPeriod] = useState<string>(currentTuitionMonth);
  const [tuitionFilter, setTuitionFilter] = useState<"all" | "open" | "paid">("all");
  const [helpOpen, setHelpOpen] = useState(false);
  const [guideKey, setGuideKey] = useState(0);
  const [guideReplay, setGuideReplay] = useState(false);
  const [focusDate, setFocusDate] = useState("");
  const [creating, setCreating] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const didAutoOpenRef = useRef(false);

  const profile = room.state.profile;
  const teacher = profile?.teacherName || "";
  const teacherLabel = formatTeacherLabel(teacher, profile?.honorific);
  const subject = profile?.subject || "Toán";
  const selected = room.state.classes.find((item) => item.id === activeClassId) ?? null;
  const students = selected ? room.studentsFor(selected.id) : [];
  const isGradingView = tab === "grade" && gradeView === "grading" && canUseGrade(room.state.profile);
  const backLabel = isGradingView ? "Quay lại kho bài" : "Quay lại lịch tuần";

  useEffect(() => {
    if (!room.ready) return;
    let cancel = false;
    const controller = new AbortController();

    void (async () => {
      try {
        let remote: RemoteAccount | null = null;
        try {
          const response = await fetch("/api/account", { signal: controller.signal });
          if (response.ok) {
            remote = (await response.json().catch(() => null)) as RemoteAccount | null;
          }
        } catch {
          remote = null;
        }

        let google: Awaited<ReturnType<typeof readGoogleAccount>> | null = null;
        if (!remote?.name && !cancel) {
          try {
            google = await readGoogleAccount();
          } catch {
            google = null;
          }
        }

        if (cancel) return;
        const current = room.state.profile;
        const name = remote?.name || google?.name || "";
        if (name) {
          const parsedTrialEnd = remote?.trialEndsAt
            ? new Date(remote.trialEndsAt).getTime()
            : Number.NaN;
          const trialStartedAt = Number.isFinite(parsedTrialEnd)
            ? new Date(parsedTrialEnd - 30 * 24 * 60 * 60 * 1000).toISOString()
            : current?.trialStartedAt;

          const nextSubject = remote?.subject || current?.subject || "Toán";
          const nextHonorific = remote?.honorific ?? current?.honorific ?? detectHonorific(name) ?? undefined;
          const nextEmail = remote?.email || google?.email || current?.email;
          const nextPhone = remote?.phone ?? current?.phone;
          const nextPlanTier = remote?.planTier || current?.planTier;
          const nextAvatarUrl = remote?.avatarUrl || google?.avatarUrl || current?.avatarUrl;

          const same =
            current?.teacherName === name &&
            current?.email === nextEmail &&
            current?.subject === nextSubject &&
            current?.phone === nextPhone &&
            current?.planTier === nextPlanTier &&
            current?.trialStartedAt === trialStartedAt &&
            current?.avatarUrl === nextAvatarUrl &&
            current?.honorific === nextHonorific;

          if (!same) {
            room.setProfile({
              teacherName: name,
              subject: nextSubject,
              honorific: nextHonorific,
              email: nextEmail,
              phone: nextPhone,
              planTier: nextPlanTier,
              trialStartedAt,
              avatarUrl: nextAvatarUrl,
            });
          }
        }
      } finally {
        if (!cancel) setAuthChecked(true);
      }
    })();

    return () => {
      cancel = true;
      controller.abort();
    };
  }, [room.ready]);

  useEffect(() => {
    if (!openClass || !room.ready || didAutoOpenRef.current) return;
    if (activeClassId) {
      didAutoOpenRef.current = true;
      return;
    }
    const first = room.state.classes[0];
    if (first) {
      didAutoOpenRef.current = true;
      setActiveClassId(first.id);
    }
  }, [openClass, room.ready, room.state.classes, activeClassId]);

  useEffect(() => {
    if (activeClassId && !room.state.classes.some((item) => item.id === activeClassId)) {
      setActiveClassId(null);
      setFocusDate("");
      setTuitionFilter("all");
      setGradeView("archive");
    }
  }, [room.state.classes, activeClassId]);

  if (!room.ready) return <div className="min-h-screen bg-[#F1F5F9]" />;

  function handleSelectClass(nextClassId: string, dateIso?: string) {
    setFocusDate(dateIso || "");
    setActiveClassId(nextClassId);
    setTuitionFilter("all");
    setTab("classroom");
    setGradeView("archive");
  }

  function openTargetClass(nextTab: DemoTab) {
    const target = selected ?? room.state.classes[0];
    if (!target) {
      setCreating(true);
      return;
    }
    setFocusDate("");
    setActiveClassId(target.id);
    setTuitionFilter("all");
    setTab(nextTab);
    setGradeView("archive");
  }

  function handleBack() {
    if (isGradingView) {
      setGradeView("archive");
      return;
    }
    setActiveClassId(null);
    setFocusDate("");
    setTuitionFilter("all");
    setGradeView("archive");
  }

  return (
    <div className="min-h-screen bg-[#F1F5F9] bg-[radial-gradient(ellipse_85%_35%_at_50%_0%,rgba(37,99,235,0.07),transparent)] text-[#0F172A]">
      <DemoHeader
        teacher={teacher}
        subject={subject}
        honorific={profile?.honorific ?? null}
        email={profile?.email}
        avatarUrl={profile?.avatarUrl}
        onHome={() => {
          setActiveClassId(null);
          setFocusDate("");
          setTuitionFilter("all");
          setGradeView("archive");
        }}
        onHelp={() => setHelpOpen(true)}
        onProfile={room.setProfile}
      />

      {!selected ? (
        <main className="mx-auto w-full max-w-7xl space-y-5 px-4 py-5 pb-[max(4rem,env(safe-area-inset-bottom))] md:px-8 md:py-6 md:pb-16">
          <ClassroomBoard
            classes={room.state.classes}
            students={room.state.students}
            attendance={room.state.attendance}
            onSaveClass={room.saveClass}
            onDeleteClass={room.deleteClass}
            onAddStudents={room.addStudents}
            onSaveStudent={room.saveStudent}
            onDeleteStudent={room.deleteStudent}
            onStatus={room.setStatus}
            onMarkAll={(id, date, studentIds) => room.markAll(id, date, studentIds, "present")}
            onSelectClass={handleSelectClass}
          />
          {room.state.classes.length > 0 ? (
            <TuitionMonthSummary
              classes={room.state.classes}
              students={room.state.students}
              attendance={room.state.attendance}
              payments={room.state.payments}
              paymentSetup={room.state.paymentSetup}
              period={tuitionPeriod}
              onPeriodChange={setTuitionPeriod}
              onOpenClass={(classId, initialFilter, period) => {
                setFocusDate("");
                if (period) setTuitionPeriod(period);
                setTuitionFilter(initialFilter ?? "all");
                setActiveClassId(classId);
                setTab("tuition");
                setGradeView("archive");
              }}
            />
          ) : null}
        </main>
      ) : (
        <div>
          <div className="sticky top-0 z-20 border-b border-[#CBD5E1] bg-white">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-5 px-4 md:px-8">
              <div className="flex w-full min-w-0 items-center gap-2 py-2.5 md:w-auto">
                <button
                  type="button"
                  onClick={handleBack}
                  aria-label={backLabel}
                  title={backLabel}
                  className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-xl border border-[#CBD5E1] bg-white text-[#334155] transition hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#2563EB]"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div className="min-w-0 flex-1 sm:flex-none">
                  <MenuSelect
                    ariaLabel="Lớp học"
                    searchable
                    searchPlaceholder="Tìm tên lớp"
                    className="w-full sm:w-64"
                    value={selected.id}
                    onChange={(nextClassId) => {
                      if (nextClassId !== activeClassId) {
                        setFocusDate("");
                        setTuitionFilter("all");
                      }
                      setActiveClassId(nextClassId);
                      setGradeView("archive");
                    }}
                    options={room.state.classes.map((item) => ({
                      value: item.id,
                      label: item.name,
                      search: `${item.name} ${item.subject}`,
                    }))}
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
                      onClick={() => {
                        setTab(item.id);
                        if (item.id === "tuition") setTuitionFilter("all");
                        setGradeView("archive");
                      }}
                      className={`inline-flex min-h-11 flex-1 shrink-0 cursor-pointer items-center justify-center whitespace-nowrap border-b-2 px-2.5 py-3 text-sm font-semibold transition md:flex-none md:px-3.5 md:py-3.5 ${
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

          <main className="mx-auto w-full max-w-7xl px-4 py-5 pb-[max(4rem,env(safe-area-inset-bottom))] md:px-8 md:py-6 md:pb-16">
            {tab === "classroom" ? (
              <ClassroomBoard
                embedded
                focusDate={focusDate}
                classes={[selected]}
                students={room.state.students}
                attendance={room.state.attendance}
                payments={room.state.payments}
                onSaveClass={room.saveClass}
                onAddStudents={room.addStudents}
                onSaveStudent={room.saveStudent}
                onDeleteStudent={room.deleteStudent}
                onStatus={room.setStatus}
                onClearStatus={room.clearStatus}
                onClearSession={room.clearSession}
                onMarkAll={(id, date, studentIds) => room.markAll(id, date, studentIds, "present")}
              />
            ) : null}

            {tab === "grade" ? (
              canUseGrade(room.state.profile) ? (
                <GradePanel
                  classId={selected.id}
                  classLabel={selected.name}
                  subject={subject}
                  teacher={teacherLabel}
                  students={students}
                  exams={room.state.exams.filter((item) => item.classId === selected.id)}
                  attempts={room.state.attempts.filter((item) => item.classId === selected.id)}
                  viewMode={gradeView}
                  onViewModeChange={setGradeView}
                  onSaveExam={room.saveExam}
                  onDeleteExam={room.deleteExam}
                  onDeleteAttempt={room.deleteAttempt}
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
                  teacher={teacherLabel}
                  attendance={room.state.attendance}
                  students={students}
                  payments={room.state.payments}
                  paymentSetup={room.state.paymentSetup}
                  period={tuitionPeriod}
                  onPeriodChange={setTuitionPeriod}
                  initialFilter={tuitionFilter}
                  onPaymentSetup={room.setPaymentSetup}
                  onTogglePaid={(input) => room.togglePaid({ ...input, classId: selected.id })}
                  onMarkSent={(input) =>
                    room.markSent(selected.id, input.studentId, input.billingPeriod, input.sessionsCount, input.amount)
                  }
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
            setFocusDate("");
            setTuitionFilter("all");
            setActiveClassId(next.id);
            setTab("classroom");
            setGradeView("archive");
          }}
        />
      ) : null}

      {helpOpen ? (
        <HelpDialog
          onClose={() => setHelpOpen(false)}
          onRestartGuide={() => {
            setGuideReplay(true);
            setGuideKey((value) => value + 1);
          }}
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
        replay={guideReplay}
        onFinish={() => setGuideReplay(false)}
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
