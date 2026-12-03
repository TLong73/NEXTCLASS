"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { TrialRegisterModal } from "@/components/TrialRegisterModal";
import { DEFAULT_ACCENT, parseAccent } from "@/lib/format";
import { useClassRoom } from "@/lib/classStore";
import { DemoHeader } from "@/components/demo/DemoHeader";
import { TabNav, type DemoTab } from "@/components/demo/TabNav";
import { ClassroomBoard } from "@/components/demo/ClassroomBoard";
import { GradePanel } from "@/components/demo/GradePanel";
import { TuitionPanel } from "@/components/demo/TuitionPanel";
import { GuideCard, HelpDialog, WelcomeModal } from "@/components/demo/WorkspaceChrome";

export function DemoApp() {
  const searchParams = useSearchParams();
  const accent = parseAccent(searchParams.get("color") ?? DEFAULT_ACCENT);
  const room = useClassRoom();
  const [tab, setTab] = useState<DemoTab>("classroom");
  const [classId, setClassId] = useState("");
  const [helpOpen, setHelpOpen] = useState(false);
  const [offerOpen, setOfferOpen] = useState(false);
  const profile = room.state.profile;
  const teacher = profile?.teacherName || "";
  const subject = profile?.subject || "Toán";
  const selected = room.state.classes.find((item) => item.id === classId) ?? room.state.classes[0];
  const students = selected ? room.studentsFor(selected.id) : [];

  useEffect(() => {
    if (!room.state.classes.some((item) => item.id === classId)) {
      setClassId(room.state.classes[0]?.id ?? "");
    }
  }, [room.state.classes, classId]);

  if (!room.ready) return <div className="min-h-screen bg-[#F8FAFC]" />;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <div className="md:grid md:grid-cols-[240px_minmax(0,1fr)]">
        <TabNav tab={tab} accent={accent} onChange={setTab} placement="side" onHelp={() => setHelpOpen(true)} onSample={() => room.loadSample()} />
        <div className="min-w-0">
          <OfferMarquee open={offerOpen} onOpen={() => setOfferOpen(true)} onClose={() => setOfferOpen(false)} />
          <DemoHeader teacher={teacher} subject={subject} accent={accent} onProfile={(next) => room.setProfile({ teacherName: next.teacher, subject: next.subject })} />
          <div className="flex gap-2 px-4 pt-3 md:hidden">
            <button type="button" onClick={() => setHelpOpen(true)} className="h-9 rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-semibold">
              ? Hướng dẫn sử dụng
            </button>
            <button type="button" onClick={() => room.loadSample()} className="h-9 rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#475569]">
              Nạp nhanh lớp mẫu
            </button>
          </div>
          <main className="mx-auto w-full max-w-5xl px-4 py-4 pb-28 md:px-8 md:pb-10">
            {tab === "classroom" ? (
              <ClassroomBoard
                classes={room.state.classes}
                students={room.state.students}
                attendance={room.state.attendance}
                showGuide={room.state.classes.length === 0 && !room.state.dismissedGuides.includes("classroom")}
                showStudentGuide={!room.state.dismissedGuides.includes("students")}
                onDismissGuide={() => room.dismissGuide("classroom")}
                onDismissStudentGuide={() => room.dismissGuide("students")}
                onSaveClass={room.saveClass}
                onDeleteClass={room.deleteClass}
                onAddStudents={room.addStudents}
                onSaveStudent={room.saveStudent}
                onDeleteStudent={room.deleteStudent}
                onStatus={room.setStatus}
                onMarkAll={(id, date, studentIds) => room.markAll(id, date, studentIds, "present")}
              />
            ) : null}
            {tab === "grade" ? (
              selected ? (
                <GradePanel
                  classId={selected.id}
                  onClassId={setClassId}
                  classOptions={room.state.classes}
                  classLabel={selected.name}
                  subject={subject}
                  teacher={teacher}
                  students={students}
                  exams={room.state.exams.filter((item) => item.classId === selected.id)}
                  attempts={room.state.attempts.filter((item) => item.classId === selected.id)}
                  showGuide={!room.state.dismissedGuides.includes("grade")}
                  onDismissGuide={() => room.dismissGuide("grade")}
                  onSaveExam={room.saveExam}
                  onAttempt={room.addAttempt}
                />
              ) : (
                <div className="space-y-3">
                  <GuideCard
                    title="Chưa có lớp để chấm"
                    body="Sang Lớp học & Điểm danh, bấm + Thêm lớp & Ca học trước. Có lớp rồi hãy tạo bài kiểm tra."
                    onDismiss={() => room.dismissGuide("grade")}
                  />
                  <button type="button" onClick={() => setTab("classroom")} className="h-10 rounded-lg bg-[#2563EB] px-3 text-sm font-semibold text-white">
                    Sang Lớp học & Điểm danh
                  </button>
                </div>
              )
            ) : null}
            {tab === "tuition" ? (
              <div className="space-y-3">
                {!selected || students.length === 0 ? (
                  <>
                    {!room.state.dismissedGuides.includes("tuition") ? (
                      <GuideCard
                        title="Phiếu chi phí cần có lớp và học sinh"
                        body="Thêm lớp, thêm học sinh và điểm danh trước. Sau đó quay lại đây để lập phiếu và mã VietQR."
                        onDismiss={() => room.dismissGuide("tuition")}
                      />
                    ) : null}
                    <button type="button" onClick={() => setTab("classroom")} className="h-10 rounded-lg bg-[#2563EB] px-3 text-sm font-semibold text-white">
                      Về Lớp học & Điểm danh
                    </button>
                  </>
                ) : (
                  <TuitionPanel
                    classId={selected.id}
                    classes={room.state.classes}
                    onClassId={setClassId}
                    onSaveClass={room.saveClass}
                    teacher={teacher}
                    attendance={room.state.attendance}
                    students={students}
                    payments={room.state.payments}
                    paymentSetup={room.state.paymentSetup}
                    onPaymentSetup={room.setPaymentSetup}
                    onTogglePaid={(input) => room.togglePaid({ ...input, classId: selected.id })}
                  />
                )}
              </div>
            ) : null}
          </main>
        </div>
      </div>
      <TabNav tab={tab} accent={accent} onChange={setTab} placement="bottom" />
      {helpOpen ? <HelpDialog onClose={() => setHelpOpen(false)} /> : null}
      {!profile ? (
        <WelcomeModal
          initialName={searchParams.get("gv")?.trim() || ""}
          initialSubject={searchParams.get("mon")?.trim() || "Toán"}
          onStart={room.setProfile}
          onSample={() => room.loadSample()}
        />
      ) : null}
    </div>
  );
}

function OfferMarquee({ open, onOpen, onClose }: { open: boolean; onOpen: () => void; onClose: () => void }) {
  const text = "Ưu đãi năm học mới: Tặng miễn phí tên miền riêng .vn trị giá 450.000đ khi đăng ký gói NextClass Pro";
  return (
    <>
      <div className="flex items-center border-b border-[#A5F3FC] bg-[#ECFEFF]">
        <div className="min-w-0 flex-1 overflow-hidden py-2">
          <div className="nc-marquee flex w-max">
            <p className="px-8 text-sm text-[#0F172A]">{text}</p>
            <p className="px-8 text-sm text-[#0F172A]" aria-hidden="true">
              {text}
            </p>
          </div>
        </div>
        <button type="button" onClick={onOpen} className="mr-3 shrink-0 rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8]">
          Nhận ưu đãi
        </button>
      </div>
      <TrialRegisterModal key={open ? "open" : "closed"} isOpen={open} onClose={onClose} defaultPlan="pro" />
    </>
  );
}
