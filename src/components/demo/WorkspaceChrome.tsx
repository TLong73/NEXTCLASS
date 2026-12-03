"use client";

import { useState } from "react";

const SUBJECTS = ["Toán", "Vật lý", "Hóa học", "Tiếng Anh", "Sinh học"];

export function WelcomeModal({
  initialName,
  initialSubject,
  onStart,
  onSample,
}: {
  initialName: string;
  initialSubject: string;
  onStart: (profile: { teacherName: string; subject: string }) => void;
  onSample: () => void;
}) {
  const [teacherName, setTeacherName] = useState(initialName);
  const [subject, setSubject] = useState(initialSubject || "Toán");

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
        <p className="mt-1 text-sm text-[#64748B]">Nhập tên lớp để bắt đầu. Dữ liệu lưu trên máy này.</p>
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
        <button type="button" onClick={onSample} className="mt-2 w-full py-2 text-xs font-semibold text-[#64748B]">
          Hoặc nạp nhanh lớp mẫu
        </button>
      </form>
    </div>
  );
}

export function HelpDialog({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-[#0F172A]/40 p-4 sm:items-center">
      <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-5">
        <p className="font-heading text-lg font-extrabold">Hướng dẫn sử dụng</p>
        <ol className="mt-3 space-y-2 text-sm text-[#334155]">
          <li>1. Thêm lớp và ca học ở mục Lớp học & Điểm danh.</li>
          <li>2. Thêm học sinh, rồi điểm danh từng buổi.</li>
          <li>3. Chấm bài ở mục Chấm bài & Phiếu điểm, copy phiếu gửi Zalo.</li>
          <li>4. Lập phiếu chi phí và mã VietQR ở mục Học phí & VietQR.</li>
        </ol>
        <button type="button" onClick={onClose} className="mt-4 h-10 w-full rounded-lg bg-[#2563EB] text-sm font-semibold text-white">
          Đã hiểu
        </button>
      </div>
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
