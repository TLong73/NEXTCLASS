"use client";

import { useState, type ReactNode } from "react";
import { NextClassLogo } from "@/components/NextClassLogo";
import {
  DEFAULT_ASSIGNMENT,
  readImageFile,
  saveHybrid,
  loadHybrid,
  type EssayQuestion,
  type HybridAssignment,
} from "@/lib/hybrid";

export function CreateAssignmentModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [draft, setDraft] = useState<HybridAssignment>(DEFAULT_ASSIGNMENT);
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  if (!isOpen) return null;

  function patch(partial: Partial<HybridAssignment>) {
    setDraft((current) => ({ ...current, ...partial }));
  }

  function patchEssay(questions: EssayQuestion[]) {
    setDraft((current) => ({ ...current, essay: { ...current.essay, questions } }));
  }

  async function onRubric(file: File | undefined) {
    if (!file) return;
    setError("");
    try {
      const rubricImage = await readImageFile(file);
      setDraft((current) => ({ ...current, rubricImage }));
    } catch {
      setError("Không đọc được ảnh lời giải mẫu.");
    }
  }

  function save() {
    const title = draft.title.trim();
    if (!title) {
      setError("Nhập tên bài kiểm tra.");
      return;
    }
    if (draft.essay.enabled && draft.essay.questions.length === 0) {
      setError("Thêm ít nhất một câu tự luận.");
      return;
    }
    const current = loadHybrid();
    saveHybrid({
      ...current,
      assignment: {
        ...draft,
        title,
        published: true,
        essay: {
          ...draft.essay,
          questions: draft.essay.questions.map((question, index) => ({
            ...question,
            id: index + 1,
            label: question.label.trim() || `Câu ${index + 1}`,
            max: Number.isFinite(question.max) ? question.max : 0,
          })),
        },
      },
    });
    setLink(`${window.location.origin}/nop-bai/demo`);
    setError("");
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0F172A]/40 p-0 sm:items-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="assignment-title"
        className="max-h-[100dvh] w-full overflow-y-auto rounded-t-2xl border border-[#E2E8F0] bg-white sm:max-w-lg sm:rounded-2xl"
      >
        <div className="sticky top-0 flex items-center justify-between border-b border-[#E2E8F0] bg-white px-4 py-3">
          <div className="flex items-center gap-2">
            <NextClassLogo size="sm" />
          </div>
          <button type="button" onClick={onClose} className="rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-sm font-semibold">
            Đóng
          </button>
        </div>
        <div className="space-y-4 px-4 py-4">
          {link ? (
            <div className="space-y-3">
              <h2 id="assignment-title" className="font-heading text-lg font-extrabold">
                Link nộp bài cho học sinh
              </h2>
              <p className="text-sm leading-6 text-[#475569]">
                Gửi link này vào nhóm Zalo. Học sinh chọn tên và nộp trên một màn hình, không cần đăng nhập.
              </p>
              <p className="break-all rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-3 text-sm font-medium">{link}</p>
              <button
                type="button"
                onClick={copyLink}
                className="w-full rounded-lg bg-[#2563EB] px-4 py-3 text-sm font-semibold text-white hover:bg-[#1D4ED8]"
              >
                {copied ? "Đã copy link" : "Copy link nộp bài"}
              </button>
            </div>
          ) : (
            <>
              <div>
                <h2 id="assignment-title" className="font-heading text-lg font-extrabold">
                  Tạo bài kiểm tra
                </h2>
                <p className="mt-1 text-sm leading-6 text-[#475569]">
                  Đề PDF vẫn gửi trên Zalo. Ở đây chỉ bật các phần có trong đề và khóa khung chấm bằng ảnh lời giải mẫu.
                </p>
              </div>
              <label className="block text-sm font-medium">
                Tên bài kiểm tra
                <input
                  value={draft.title}
                  onChange={(event) => patch({ title: event.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-3"
                />
              </label>
              <Section
                title="Phần I — Trắc nghiệm 4 lựa chọn"
                on={draft.part1.enabled}
                onToggle={() => patch({ part1: { ...draft.part1, enabled: !draft.part1.enabled } })}
              >
                <div className="grid grid-cols-2 gap-2">
                  <Field label="Số câu" value={String(draft.part1.count)} onChange={(value) => patch({ part1: { ...draft.part1, count: Number(value) || 0 } })} />
                  <Field label="Tổng điểm" value={String(draft.part1.points)} onChange={(value) => patch({ part1: { ...draft.part1, points: Number(value) || 0 } })} />
                </div>
                <Field label="Chuỗi đáp án đúng" value={draft.part1.answers} onChange={(value) => patch({ part1: { ...draft.part1, answers: value.toUpperCase() } })} />
              </Section>
              <Section
                title="Phần II — Đúng/Sai 4 ý"
                on={draft.part2.enabled}
                onToggle={() => patch({ part2: { ...draft.part2, enabled: !draft.part2.enabled } })}
              >
                <p className="text-xs leading-5 text-[#64748B]">Mỗi câu tối đa 1,0đ: đúng 1 ý 0,1 · 2 ý 0,25 · 3 ý 0,5 · 4 ý 1,0.</p>
                <Field label="Số câu" value={String(draft.part2.count)} onChange={(value) => patch({ part2: { ...draft.part2, count: Number(value) || 0 } })} />
                <Field label="Đáp án từng câu (Đ/S)" value={draft.part2.key} onChange={(value) => patch({ part2: { ...draft.part2, key: value } })} />
              </Section>
              <Section
                title="Phần III — Trả lời ngắn"
                on={draft.part3.enabled}
                onToggle={() => patch({ part3: { ...draft.part3, enabled: !draft.part3.enabled } })}
              >
                <p className="text-xs leading-5 text-[#64748B]">Mỗi câu 0,50đ. Đáp án cách nhau bởi dấu |. Dấu phẩy và dấu chấm đều được nhận.</p>
                <Field label="Đáp án số" value={draft.part3.answers} onChange={(value) => patch({ part3: { ...draft.part3, answers: value } })} />
              </Section>
              <Section
                title="Phần IV — Tự luận chụp ảnh"
                on={draft.essay.enabled}
                onToggle={() => patch({ essay: { ...draft.essay, enabled: !draft.essay.enabled } })}
              >
                <p className="text-xs leading-5 text-[#64748B]">
                  AI chỉ đối chiếu ảnh bài làm với ảnh lời giải mẫu này, không tự giải đề.
                </p>
                <ul className="space-y-2">
                  {draft.essay.questions.map((question, index) => (
                    <li key={question.id} className="grid grid-cols-[1fr_5.5rem_auto] gap-2">
                      <input
                        value={question.label}
                        aria-label={`Tên câu ${index + 1}`}
                        onChange={(event) =>
                          patchEssay(draft.essay.questions.map((item) => (item.id === question.id ? { ...item, label: event.target.value } : item)))
                        }
                        className="rounded-lg border border-[#E2E8F0] px-3 py-2"
                      />
                      <input
                        inputMode="decimal"
                        aria-label={`Điểm ${question.label}`}
                        value={String(question.max)}
                        onChange={(event) =>
                          patchEssay(
                            draft.essay.questions.map((item) =>
                              item.id === question.id ? { ...item, max: Number(event.target.value.replace(",", ".")) || 0 } : item,
                            ),
                          )
                        }
                        className="rounded-lg border border-[#E2E8F0] px-3 py-2"
                      />
                      <button
                        type="button"
                        onClick={() => patchEssay(draft.essay.questions.filter((item) => item.id !== question.id))}
                        className="rounded-lg border border-[#E2E8F0] px-3 text-sm font-semibold"
                      >
                        Xóa
                      </button>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() =>
                    patchEssay([...draft.essay.questions, { id: Date.now(), label: `Câu ${draft.essay.questions.length + 1}`, max: 1 }])
                  }
                  className="rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm font-semibold"
                >
                  Thêm câu
                </button>
                <label className="block rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] px-3 py-4 text-sm font-semibold">
                  {draft.rubricImage ? "Đã có ảnh lời giải mẫu — bấm để đổi" : "Upload hoặc chụp 1 ảnh lời giải mẫu"}
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="sr-only"
                    onChange={(event) => onRubric(event.target.files?.[0])}
                  />
                </label>
                {draft.rubricImage ? (
                  <img src={draft.rubricImage} alt="Lời giải mẫu của giáo viên" className="max-h-40 rounded-lg border border-[#E2E8F0] object-contain" />
                ) : null}
              </Section>
              {error ? <p className="text-sm font-medium text-[#B91C1C]">{error}</p> : null}
              <button type="button" onClick={save} className="w-full rounded-lg bg-[#2563EB] px-4 py-3 text-sm font-semibold text-white hover:bg-[#1D4ED8]">
                Lưu và lấy link nộp bài
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Section({
  title,
  on,
  onToggle,
  children,
}: {
  title: string;
  on: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-[#E2E8F0] p-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold">{title}</h3>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          onClick={onToggle}
          className="relative h-7 w-12 shrink-0 rounded-full"
          style={{ backgroundColor: on ? "#2563EB" : "#E2E8F0" }}
        >
          <span className="absolute top-0.5 h-6 w-6 rounded-full bg-white" style={{ left: on ? "1.35rem" : "0.125rem" }} />
          <span className="sr-only">{on ? "Đang bật" : "Đang tắt"}</span>
        </button>
      </div>
      {on ? <div className="mt-3 space-y-2">{children}</div> : null}
    </section>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <input value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2.5" />
    </label>
  );
}
