"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Check, Plus, X } from "lucide-react";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
import { SUPPORT_ZALO } from "@/lib/support";

const SUBJECTS = ["Toán", "Vật lý", "Hóa học", "Tiếng Anh", "Sinh học"];
export const ONBOARDING_KEY = "nextclass-onboarding-done-v1";

export function WelcomeModal({
  initialName,
  initialSubject,
  onStart,
}: {
  initialName: string;
  initialSubject: string;
  onStart: (profile: { teacherName: string; subject: string }) => void;
}) {
  const [teacherName, setTeacherName] = useState(initialName);
  const [subject, setSubject] = useState(initialSubject || "Toán");
  const [googleError, setGoogleError] = useState("");

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-[#0F172A]/40 p-4 sm:items-center">
      <form
        className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xl"
        onSubmit={(event) => {
          event.preventDefault();
          const name = teacherName.trim();
          if (!name) return;
          onStart({ teacherName: name, subject });
        }}
      >
        <p className="font-heading text-xl font-extrabold tracking-tight">Chào thầy cô</p>
        <p className="mt-1 text-xs text-[#64748B]">Nhập tên hiển thị để bắt đầu thiết lập lớp học.</p>
        <label className="mt-4 block text-xs font-medium text-[#475569]">
          Tên thầy/cô hoặc tên cơ sở
          <input
            value={teacherName}
            onChange={(event) => setTeacherName(event.target.value)}
            placeholder="Lớp Toán Thầy Hùng"
            className="mt-1 h-11 w-full rounded-lg border border-[#E2E8F0] px-3 text-sm"
            autoFocus
          />
        </label>
        <label className="mt-3 block text-xs font-medium text-[#475569]">
          Môn dạy chính
          <select value={subject} onChange={(event) => setSubject(event.target.value)} className="mt-1 h-11 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm">
            {SUBJECTS.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        <button type="submit" className="mt-4 h-11 w-full rounded-lg bg-[#2563EB] text-sm font-semibold text-white hover:bg-[#1D4ED8]">
          Bắt đầu thiết lập
        </button>
        <div className="mt-3 space-y-2 border-t border-[#E2E8F0] pt-3">
          <p className="text-center text-xs font-medium text-[#64748B]">Đã có tài khoản? Đăng nhập Google</p>
          <GoogleSignInButton mode="login" redirectTo="/dashboard" onError={setGoogleError} />
          {googleError ? (
            <p className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-center text-xs font-medium text-red-700">
              {googleError}
            </p>
          ) : null}
        </div>
      </form>
    </div>
  );
}

export function OnboardingCoach({
  ready,
  classCount,
  studentCount,
  examCount,
  hasBank,
  paused,
  onCreateClass,
  onSample,
  onOpenClass,
  onOpenGrade,
  onOpenTuition,
}: {
  ready: boolean;
  classCount: number;
  studentCount: number;
  examCount: number;
  hasBank: boolean;
  paused: boolean;
  onCreateClass: () => void;
  onSample: () => void;
  onOpenClass: () => void;
  onOpenGrade: () => void;
  onOpenTuition: () => void;
}) {
  const [dismissed, setDismissed] = useState(true);
  const [manualStep, setManualStep] = useState<number | null>(null);
  const [minimizedFirst, setMinimizedFirst] = useState(false);

  useEffect(() => {
    try {
      setDismissed(localStorage.getItem(ONBOARDING_KEY) === "1");
    } catch {
      setDismissed(false);
    }
  }, []);

  const autoStep =
    classCount === 0
      ? 0
      : studentCount === 0
        ? 1
        : examCount === 0
          ? 2
          : !hasBank
            ? 3
            : 4;

  const activeStep = manualStep !== null ? Math.max(manualStep, autoStep) : autoStep;

  useEffect(() => {
    if (!dismissed && ready && activeStep >= 4) {
      try {
        localStorage.setItem(ONBOARDING_KEY, "1");
      } catch {
        // ignore storage error
      }
      setDismissed(true);
    }
  }, [activeStep, dismissed, ready]);

  if (!ready || dismissed || paused || activeStep >= 4) return null;

  function finish() {
    try {
      localStorage.setItem(ONBOARDING_KEY, "1");
    } catch {
      // ignore storage error
    }
    setDismissed(true);
  }

  const steps = [
    {
      title: "Tạo lớp học đầu tiên",
      body: "Nhập tên lớp, đơn giá mỗi buổi và chọn ca dạy trong tuần (T2–CN) để lên lịch dạy.",
      cta: "Tạo lớp đầu tiên",
      icon: Plus,
      run: onCreateClass,
    },
    {
      title: "Thêm danh sách học sinh",
      body: "Vào lớp vừa tạo, mở mục Danh sách học sinh để thêm từng em hoặc dán nhanh từ Excel, Zalo.",
      cta: "Mở lớp thêm học sinh",
      icon: ArrowRight,
      run: onOpenClass,
    },
    {
      title: "Tạo đề & gửi link Zalo",
      body: "Nhập đáp án 3 phần, copy link gửi vào nhóm Zalo để học sinh tự tô bài trên điện thoại.",
      cta: "Sang mục Chấm bài",
      icon: ArrowRight,
      run: onOpenGrade,
    },
    {
      title: "Cài tài khoản & xuất phiếu VietQR",
      body: "Nhập số tài khoản ngân hàng 1 lần để xuất ảnh phiếu báo học phí kèm mã QR gửi phụ huynh.",
      cta: "Sang mục Học phí & QR",
      icon: ArrowRight,
      run: onOpenTuition,
    },
  ];

  const current = steps[activeStep];
  const Icon = current.icon;
  const isCenteredFirst = activeStep === 0 && !minimizedFirst;

  const card = (
    <div className="w-full max-w-sm rounded-2xl border-2 border-[#2563EB] bg-white p-4 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.28)]">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-bold text-[#2563EB]">
          <span className="h-1.5 w-1.5 animate-ping rounded-full bg-[#06B6D4]" />
          Bước {activeStep + 1} / 4
        </span>
        <button
          type="button"
          onClick={finish}
          aria-label="Tắt hướng dẫn"
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
        >
          <span>Bỏ qua</span>
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="mt-2.5 grid grid-cols-4 gap-1.5" aria-hidden="true">
        {[0, 1, 2, 3].map((idx) => (
          <div key={idx} className={`h-1.5 rounded-full ${idx <= activeStep ? "bg-[#2563EB]" : "bg-[#E2E8F0]"}`} />
        ))}
      </div>

      <p className="mt-3 font-heading text-base font-extrabold text-[#0F172A]">{current.title}</p>
      <p className="mt-1 text-sm leading-5 text-[#475569]">{current.body}</p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={current.run}
          className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#2563EB] px-3 text-sm font-semibold text-white hover:bg-[#1D4ED8]"
        >
          <Icon className="h-4 w-4" />
          <span>{current.cta}</span>
        </button>

        {isCenteredFirst ? (
          <button
            type="button"
            onClick={() => setMinimizedFirst(true)}
            className="h-10 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC]"
          >
            Xem trang trước
          </button>
        ) : activeStep < 3 ? (
          <button
            type="button"
            onClick={() => setManualStep(activeStep + 1)}
            className="h-10 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC]"
          >
            Tiếp theo
          </button>
        ) : (
          <button
            type="button"
            onClick={finish}
            className="inline-flex h-10 items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#15803D] hover:bg-[#F8FAFC]"
          >
            <Check className="h-3.5 w-3.5" />
            <span>Hoàn tất</span>
          </button>
        )}
      </div>

      {classCount === 0 ? (
        <div className="mt-3 border-t border-[#F1F5F9] pt-2.5 text-center">
          <button
            type="button"
            onClick={onSample}
            className="text-xs font-semibold text-[#2563EB] hover:underline"
          >
            Chưa muốn nhập danh sách ngay? Xem thử trên lớp mẫu →
          </button>
        </div>
      ) : null}
    </div>
  );

  if (isCenteredFirst) {
    return (
      <div className="fixed inset-0 z-40 flex items-end justify-center bg-[#0F172A]/35 p-4 backdrop-blur-[1px] sm:items-center">
        {card}
      </div>
    );
  }

  return <div className="fixed right-4 bottom-4 z-30 w-[min(92vw,24rem)]">{card}</div>;
}

export function HelpDialog({
  onClose,
  onRestartGuide,
}: {
  onClose: () => void;
  onRestartGuide?: () => void;
}) {
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-[#0F172A]/40 p-4 sm:items-center">
      <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-5">
        <p className="font-heading text-lg font-extrabold">Hướng dẫn sử dụng</p>
        <ol className="mt-3 space-y-2 text-sm text-[#334155]">
          <li>1. Tạo lớp và ca học. Dán danh sách học sinh từ Excel hoặc Zalo.</li>
          <li>2. Điểm danh ở mục Điểm danh &amp; Học sinh. Bấm Có mặt cả lớp nếu buổi đủ.</li>
          <li>3. Nhập đáp án 3 phần, copy link gửi nhóm Zalo để học sinh tô bài trên điện thoại.</li>
          <li>4. Lập phiếu học phí ở mục Học phí &amp; VietQR, copy ảnh gửi phụ huynh.</li>
        </ol>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={onClose} className="h-10 flex-1 rounded-lg bg-[#2563EB] text-sm font-semibold text-white hover:bg-[#1D4ED8]">
            Đã hiểu
          </button>
          {onRestartGuide ? (
            <button
              type="button"
              onClick={() => {
                try {
                  localStorage.removeItem(ONBOARDING_KEY);
                } catch {
                  // ignore storage error
                }
                onClose();
                onRestartGuide();
              }}
              className="h-10 rounded-lg border border-[#E2E8F0] px-3 text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC]"
            >
              Hiện lại hướng dẫn từng bước
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function UpgradeCard() {
  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
      <p className="font-heading text-lg font-bold">Phần chấm bài nằm trong gói Pro</p>
      <p className="mt-2 text-sm leading-6 text-[#475569]">
        
      </p>
      <a
        href={SUPPORT_ZALO}
        target="_blank"
        rel="noreferrer"
        className="mt-4 inline-flex h-10 items-center rounded-lg bg-[#2563EB] px-3 text-sm font-semibold text-white hover:bg-[#1D4ED8]"
      >
        Nhận tư vấn
      </a>
    </div>
  );
}

export function GuideCard({ title, body, onDismiss }: { title: string; body: string; onDismiss: () => void }) {
  return (
    <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-4">
      <p className="font-semibold text-[#1E3A8A]">{title}</p>
      <p className="mt-1 text-sm text-[#1E3A8A]">{body}</p>
      <button type="button" onClick={onDismiss} className="mt-3 h-9 rounded-lg bg-white px-3 text-sm font-semibold text-[#1E3A8A] ring-1 ring-[#BFDBFE]">
        Đã hiểu
      </button>
    </div>
  );
}