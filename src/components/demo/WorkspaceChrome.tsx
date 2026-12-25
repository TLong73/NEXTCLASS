"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  FileCheck2,
  Plus,
  QrCode,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
import { SUPPORT_ZALO } from "@/lib/support";

const SUBJECTS = ["Toán", "Vật lý", "Hóa học", "Tiếng Anh", "Sinh học"];
export const ONBOARDING_KEY = "nextclass-onboarding-done-v1";

type HelpSection = {
  id: string;
  title: string;
  icon: LucideIcon;
  steps: ReactNode[];
};

const HELP_SECTIONS: HelpSection[] = [
  {
    id: "class",
    title: "Tạo lớp và thêm học sinh",
    icon: Users,
    steps: [
      <>
        Trên màn hình lịch tuần, bấm nút <strong>tạo lớp</strong> mới → đặt tên lớp, nhập đơn giá mỗi buổi và chọn các ca học.
      </>,
      <>
        Mở lớp vừa tạo → chuyển sang mục <strong>Danh sách lớp</strong>.
      </>,
      <>
        Thêm từng em hoặc <strong>dán danh sách học sinh</strong> từ Excel / tin nhắn Zalo.
      </>,
    ],
  },
  {
    id: "attendance",
    title: "Điểm danh buổi học",
    icon: ClipboardCheck,
    steps: [
      <>
        Mở lớp cần dạy → vào mục <strong>Danh sách lớp</strong>, chọn đúng ngày học.
      </>,
      <>
        Nếu buổi học đi đủ, bấm <strong>Có mặt cả lớp</strong>.
      </>,
      <>
        Đổi riêng từng em: bấm <strong>Có mặt</strong> hoặc <strong>Nghỉ</strong>. Bấm lại nút đang chọn để bỏ đánh dấu.
      </>,
    ],
  },
  {
    id: "grade",
    title: "Tạo đề, gửi link & chấm bài",
    icon: FileCheck2,
    steps: [
      <>
        Vào mục <strong>Chấm bài</strong> → bấm <strong>Tạo đề</strong>. Nhập đáp án <strong>Phần I / II / III</strong>, thêm câu <strong>Tự luận</strong> nếu có, đính kèm PDF/ảnh đề và hẹn <strong>Thời gian mở / đóng</strong>.
      </>,
      <>
        Lưu đề xong, bấm <strong>Copy link</strong> ở bảng <strong>Kho bài</strong> rồi dán vào nhóm Zalo lớp.
      </>,
      <>
        Bấm vào tên đề để xem phổ điểm, câu sai nhiều nhất và chấm tự luận
      </>,
      <>
        Chấm xong, bấm <strong>Phiếu báo điểm</strong> cạnh tên từng em → copy hoặc tải ảnh gửi phụ huynh qua Zalo.
      </>,
    ],
  },
  {
    id: "tuition",
    title: "Lập phiếu & thu học phí VietQR",
    icon: QrCode,
    steps: [
      <>
        Lần đầu vào mục <strong>Học phí</strong>, mở phần cài đặt QR để tải ảnh QR cá nhân
      </>,
      <>
        Chọn kỳ thu và chế độ thu phí của lớp. Bấm vào tên từng học sinh nếu cần chỉnh số buổi hoặc thêm miễn giảm.
      </>,
      <>
        Copy hoặc tải ảnh phiếu học phí gửi phụ huynh qua Zalo; thu xong thì đánh dấu đã thu.
      </>,
    ],
  },
];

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
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-[#0F172A]/40 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:items-center sm:pb-4">
      <form
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xl"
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
            className="mt-1 h-11 w-full rounded-lg border border-[#E2E8F0] px-3 text-base outline-none focus:border-[#2563EB] sm:text-sm"
            autoFocus
          />
        </label>
        <label className="mt-3 block text-xs font-medium text-[#475569]">
          Môn dạy chính
          <select
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
            className="mt-1 h-11 w-full cursor-pointer rounded-lg border border-[#E2E8F0] bg-white px-3 text-base outline-none focus:border-[#2563EB] sm:text-sm"
          >
            {SUBJECTS.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          className="mt-4 h-11 w-full cursor-pointer rounded-lg bg-[#2563EB] text-sm font-semibold text-white hover:bg-[#1D4ED8]"
        >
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
  replay = false,
  onFinish,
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
  replay?: boolean;
  onFinish?: () => void;
  onCreateClass: () => void;
  onSample: () => void;
  onOpenClass: () => void;
  onOpenGrade: () => void;
  onOpenTuition: () => void;
}) {
  const [dismissed, setDismissed] = useState(!replay);
  const [manualStep, setManualStep] = useState<number | null>(replay ? 0 : null);
  const [minimizedFirst, setMinimizedFirst] = useState(replay);
  const [mobileExpanded, setMobileExpanded] = useState(replay);
  const finishedRef = useRef(false);

  useEffect(() => {
    if (replay || finishedRef.current) return;
    try {
      setDismissed(localStorage.getItem(ONBOARDING_KEY) === "1");
    } catch {
      setDismissed(false);
    }
  }, [replay]);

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

  const activeStep = replay
    ? (manualStep ?? 0)
    : manualStep !== null
      ? Math.max(manualStep, autoStep)
      : autoStep;

  useEffect(() => {
    if (!replay && !dismissed && ready && activeStep >= 4) {
      finishedRef.current = true;
      try {
        localStorage.setItem(ONBOARDING_KEY, "1");
      } catch {
        // ignore storage error
      }
      setDismissed(true);
    }
  }, [activeStep, dismissed, ready, replay]);

  if (!ready || dismissed || paused || activeStep >= 4) return null;

  function finish() {
    finishedRef.current = true;
    try {
      localStorage.setItem(ONBOARDING_KEY, "1");
    } catch {
      // ignore storage error
    }
    setDismissed(true);
    onFinish?.();
  }

  const steps = [
    {
      title: classCount === 0 ? "Tạo lớp học đầu tiên" : "Tạo lớp & xếp lịch dạy",
      body: "Nhập tên lớp, đơn giá mỗi buổi và chọn ca dạy trong tuần (T2–CN) để lên lịch dạy.",
      cta: classCount === 0 ? "Tạo lớp đầu tiên" : "Tạo lớp mới",
      icon: Plus,
      run: onCreateClass,
    },
    {
      title: "Thêm danh sách học sinh",
      body: "Vào lớp vừa tạo, mở mục Danh sách lớp để thêm từng em hoặc dán nhanh từ Excel, Zalo.",
      cta: "Mở lớp thêm học sinh",
      icon: ArrowRight,
      run: onOpenClass,
    },
    {
      title: "Tạo đề & gửi link Zalo",
      body: "Tạo đề gồm Phần I–III (hoặc thêm tự luận), copy link gửi nhóm Zalo để học sinh làm bài trên điện thoại.",
      cta: "Sang mục Chấm bài",
      icon: ArrowRight,
      run: onOpenGrade,
    },
    {
      title: "Cài QR & xuất phiếu học phí",
      body: "Nhập số tài khoản ngân hàng hoặc tải ảnh QR cá nhân 1 lần để xuất ảnh phiếu báo học phí gửi phụ huynh.",
      cta: "Sang mục Học phí",
      icon: ArrowRight,
      run: onOpenTuition,
    },
  ];

  const current = steps[activeStep];
  const Icon = current.icon;
  const isCenteredFirst = activeStep === 0 && !minimizedFirst && !replay;

  const card = (
    <div className="max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-2xl border-2 border-[#2563EB] bg-white p-4 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.28)]">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] px-2.5 py-1 text-[11px] font-bold text-[#2563EB]">
          <span className="h-1.5 w-1.5 animate-ping rounded-full bg-[#06B6D4]" />
          Bước {activeStep + 1} / 4
        </span>
        <div className="flex items-center gap-1">
          {!isCenteredFirst ? (
            <button
              type="button"
              onClick={() => setMobileExpanded(false)}
              aria-label="Thu gọn hướng dẫn"
              className="inline-flex h-10 cursor-pointer items-center gap-1 rounded-lg px-2 text-xs font-semibold text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A] sm:hidden"
            >
              <ChevronDown className="h-4 w-4" />
              <span>Thu gọn</span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={finish}
            aria-label="Tắt hướng dẫn"
            className="inline-flex h-10 cursor-pointer items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
          >
            <span>Bỏ qua</span>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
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
          onClick={() => {
            setMobileExpanded(false);
            current.run();
          }}
          className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#2563EB] px-3 text-sm font-semibold text-white hover:bg-[#1D4ED8]"
        >
          <Icon className="h-4 w-4" />
          <span>{current.cta}</span>
        </button>

        {isCenteredFirst ? (
          <button
            type="button"
            onClick={() => {
              setMinimizedFirst(true);
              setMobileExpanded(false);
            }}
            className="h-10 cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC]"
          >
            Xem trang trước
          </button>
        ) : activeStep < 3 ? (
          <button
            type="button"
            onClick={() => setManualStep(activeStep + 1)}
            className="h-10 cursor-pointer rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC]"
          >
            Tiếp theo
          </button>
        ) : (
          <button
            type="button"
            onClick={finish}
            className="inline-flex h-10 cursor-pointer items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#15803D] hover:bg-[#F8FAFC]"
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
            className="min-h-10 cursor-pointer px-2 text-xs font-semibold text-[#2563EB] hover:underline"
          >
            Chưa muốn nhập danh sách ngay? Xem thử trên lớp mẫu →
          </button>
        </div>
      ) : null}
    </div>
  );

  if (isCenteredFirst) {
    return (
      <div className="fixed inset-0 z-40 flex items-end justify-center bg-[#0F172A]/35 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-[1px] sm:items-center sm:pb-4">
        {card}
      </div>
    );
  }

  return (
    <div className="fixed right-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-3 z-30 flex justify-end sm:right-4 sm:bottom-4 sm:left-auto sm:w-[min(92vw,24rem)]">
      {!mobileExpanded ? (
        <div className="flex w-full items-center gap-2 rounded-2xl border-2 border-[#2563EB] bg-white px-3 py-1.5 shadow-[0_12px_32px_-8px_rgba(15,23,42,0.28)] sm:hidden">
          <button
            type="button"
            onClick={() => setMobileExpanded(true)}
            className="flex min-h-10 min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
          >
            <span className="shrink-0 rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-bold text-[#2563EB] tabular-nums">
              {activeStep + 1}/4
            </span>
            <span className="min-w-0 flex-1 truncate text-xs font-bold text-[#0F172A]">{current.title}</span>
            <ChevronUp className="h-4 w-4 shrink-0 text-[#2563EB]" />
          </button>
          <button
            type="button"
            onClick={finish}
            aria-label="Tắt hướng dẫn"
            className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-xl text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      <div className={mobileExpanded ? "w-full max-w-sm" : "hidden sm:block sm:w-full"}>{card}</div>
    </div>
  );
}

export function HelpDialog({
  onClose,
  onRestartGuide,
}: {
  onClose: () => void;
  onRestartGuide?: () => void;
}) {
  const [openId, setOpenId] = useState<string>("class");
  const backdropDownRef = useRef(false);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      onMouseDown={(event) => {
        backdropDownRef.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (backdropDownRef.current && event.target === event.currentTarget) {
          onClose();
        }
        backdropDownRef.current = false;
      }}
      className="fixed inset-0 z-40 flex items-end justify-center bg-[#0F172A]/40 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:items-center sm:pb-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Hướng dẫn sử dụng"
        className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-xl"
      >
        {/* Tiêu đề cố định */}
        <div className="flex shrink-0 items-start justify-between gap-2 border-b border-[#E2E8F0] px-5 pt-5 pb-3.5">
          <div>
            <p className="font-heading text-lg font-extrabold text-[#0F172A]">Hướng dẫn sử dụng</p>
          </div>
          <button
            type="button"
            aria-label="Đóng"
            onClick={onClose}
            className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-lg text-[#64748B] transition hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Nội dung cuộn */}
        <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-5 py-4">
          {HELP_SECTIONS.map((section, index) => {
            const Icon = section.icon;
            const isOpen = openId === section.id;
            const panelId = `help-panel-${section.id}`;

            return (
              <div
                key={section.id}
                className={`overflow-hidden rounded-xl border transition ${
                  isOpen ? "border-[#BFDBFE] bg-[#F8FAFF]" : "border-[#E2E8F0] bg-white"
                }`}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpenId(isOpen ? "" : section.id)}
                  className="flex w-full cursor-pointer items-center gap-3 px-3.5 py-3 text-left transition hover:bg-[#F8FAFC]"
                >
                  <span
                    className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${
                      isOpen ? "bg-[#2563EB] text-white" : "bg-[#EFF6FF] text-[#2563EB]"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[#0F172A]">
                      {index + 1}. {section.title}
                    </p>
                  </div>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[#64748B] transition-transform ${isOpen ? "rotate-180 text-[#2563EB]" : ""}`}
                  />
                </button>

                {isOpen ? (
                  <div id={panelId} className="border-t border-[#DBEAFE] bg-white px-4 py-3.5">
                    <ol className="space-y-2.5 text-sm leading-6 text-[#334155]">
                      {section.steps.map((step, stepIndex) => (
                        <li key={stepIndex} className="flex items-start gap-2.5">
                          <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#EFF6FF] text-[11px] font-bold text-[#2563EB] tabular-nums">
                            {stepIndex + 1}
                          </span>
                          <span className="min-w-0 flex-1">{step}</span>
                        </li>
                      ))}
                    </ol>
                    <p className="mt-3 rounded-lg bg-[#F8FAFC] px-3 py-2 text-xs leading-5 text-[#475569]">
                    </p>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        {/* Chân hộp cố định */}
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-[#E2E8F0] bg-white px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="h-10 flex-1 cursor-pointer rounded-lg bg-[#2563EB] px-4 text-sm font-semibold text-white hover:bg-[#1D4ED8]"
          >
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
              className="h-10 cursor-pointer rounded-lg border border-[#E2E8F0] px-3 text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC]"
            >
              Xem chỉ dẫn trên màn hình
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
      <p className="font-heading text-lg font-bold text-[#0F172A]">Phần chấm bài nằm trong gói Pro</p>
      <p className="mt-2 text-sm leading-6 text-[#475569]">
        Nâng cấp gói <strong>NextClass Pro</strong> (5.500.000đ/năm đầu, không giới hạn số lớp và học sinh) để mở toàn
        bộ phân hệ chấm bài bên cạnh lịch dạy, điểm danh và phiếu học phí VietQR của gói Plus:
      </p>
      <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-sm leading-6 text-[#334155]">
        <li>Tạo phiếu đáp án 3 phần chuẩn GDPT 2026 và gửi link nextclass.vn/thi/... qua Zalo cho học sinh làm trên điện thoại.</li>
        <li>Chấm điểm ngay khi nộp bài (tính sẵn phần Đúng/Sai lũy tiến), thống kê phổ điểm, điểm trung bình và thứ hạng lớp.</li>
        <li>Xuất và copy ảnh Phiếu báo kết quả kèm nhận xét giáo viên để gửi phụ huynh qua Zalo.</li>
      </ul>
      <p className="mt-2.5 text-xs text-[#64748B]">
        Gia hạn từ năm thứ 2: 2.200.000đ/năm. Giữ nguyên toàn bộ dữ liệu lớp học đã nhập.
      </p>
      <a
        href={SUPPORT_ZALO}
        target="_blank"
        rel="noreferrer"
        className="mt-4 inline-flex h-11 items-center rounded-lg bg-[#2563EB] px-4 text-sm font-semibold text-white hover:bg-[#1D4ED8]"
      >
        Nhận tư vấn &amp; nâng cấp
      </a>
    </div>
  );
}

export function GuideCard({ title, body, onDismiss }: { title: string; body: string; onDismiss: () => void }) {
  return (
    <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-4">
      <p className="font-semibold text-[#1E3A8A]">{title}</p>
      <p className="mt-1 text-sm text-[#1E3A8A]">{body}</p>
      <button
        type="button"
        onClick={onDismiss}
        className="mt-3 h-10 cursor-pointer rounded-lg bg-white px-3.5 text-sm font-semibold text-[#1E3A8A] ring-1 ring-[#BFDBFE]"
      >
        Đã hiểu
      </button>
    </div>
  );
}
