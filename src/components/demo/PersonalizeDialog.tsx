"use client";

import { useState } from "react";
import { ACCENT_PRESETS, accentInk } from "@/lib/format";

export function PersonalizeDialog({
  teacher,
  subject,
  accent,
  onClose,
  onApply,
}: {
  teacher: string;
  subject: string;
  accent: string;
  onClose: () => void;
  onApply: (next: { teacher: string; subject: string; accent: string }, close: boolean) => void;
}) {
  const [name, setName] = useState(teacher);
  const [mon, setMon] = useState(subject);
  const [color, setColor] = useState(accent);

  function apply(nextColor = color, close = true) {
    onApply(
      {
        teacher: name.trim() || teacher,
        subject: mon.trim() || subject,
        accent: nextColor,
      },
      close,
    );
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-[#0F172A]/40 p-3 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="personalize-title"
        className="w-full max-w-md rounded-xl border border-[#E2E8F0] bg-white p-4"
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          if (event.key === "Escape") onClose();
        }}
      >
        <h2 id="personalize-title" className="font-heading text-lg font-bold">
          Đổi tên GV Demo
        </h2>
        <p className="mt-1 text-sm text-[#64748B]">Tên, môn và màu đổi ngay trên link để gửi phụ huynh xem thử.</p>
        <form
          className="mt-4 space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            apply();
          }}
        >
          <label className="block text-sm font-medium">
            Tên giáo viên
            <input
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-3 text-base outline-none"
            />
          </label>
          <label className="block text-sm font-medium">
            Môn dạy
            <input
              value={mon}
              onChange={(event) => setMon(event.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-3 text-base outline-none"
            />
          </label>
          <fieldset>
            <legend className="text-sm font-medium">Màu chủ đạo</legend>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {ACCENT_PRESETS.map((preset) => {
                const selected = color.toUpperCase() === preset.value.toUpperCase();
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setColor(preset.value);
                      apply(preset.value, false);
                    }}
                    className="flex items-center gap-2 rounded-lg border bg-white px-3 py-2.5 text-left text-sm"
                    style={{ borderColor: selected ? preset.value : "#E2E8F0" }}
                  >
                    <span className="h-4 w-4 rounded-full" style={{ backgroundColor: preset.value }} />
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <div className="flex gap-2 pt-1">
            <button type="button" onClick={onClose} className="flex-1 rounded-lg border border-[#E2E8F0] px-3 py-3 text-sm font-semibold">
              Đóng
            </button>
            <button type="submit" className="flex-1 rounded-lg px-3 py-3 text-sm font-semibold" style={{ backgroundColor: color, color: accentInk(color) }}>
              Cập nhật
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
