"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

function demoPath(teacher: string, subject: string) {
  const gv = teacher.trim() || "Thầy Hùng";
  const mon = subject.trim() || "Toán";
  const encode = (value: string) => encodeURIComponent(value).replace(/%20/g, "+");
  return `/demo?gv=${encode(gv)}&mon=${encode(mon)}`;
}

export function DemoLinkBox() {
  const router = useRouter();
  const [teacher, setTeacher] = useState("Thầy Hùng");
  const [subject, setSubject] = useState("Toán");
  const [copied, setCopied] = useState(false);
  const path = useMemo(() => demoPath(teacher, subject), [teacher, subject]);

  async function copyLink() {
    const absolute = `${window.location.origin}${path}`;
    try {
      await navigator.clipboard.writeText(absolute);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="mt-8 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:p-5">
      <p className="font-heading text-sm font-bold text-[#2563EB]">Tạo link demo tức thì</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-medium">
          Tên thầy/cô
          <input
            value={teacher}
            onChange={(event) => setTeacher(event.target.value)}
            placeholder="Thầy Hùng"
            maxLength={60}
            className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-3 text-base outline-none focus:border-[#2563EB]"
          />
        </label>
        <label className="block text-sm font-medium">
          Môn dạy
          <input
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
            placeholder="Toán"
            maxLength={40}
            className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-3 text-base outline-none focus:border-[#2563EB]"
          />
        </label>
      </div>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={() => router.push(path)}
          className="rounded-lg bg-[#2563EB] px-4 py-3 text-sm font-semibold text-white hover:bg-[#1D4ED8]"
        >
          Tạo bản Demo của riêng tôi
        </button>
        <button
          type="button"
          onClick={() => void copyLink()}
          className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-3 text-sm font-semibold"
        >
          {copied ? "Đã copy link" : "Copy link gửi Zalo"}
        </button>
      </div>
      <p className="mt-3 break-all text-xs text-[#64748B]">{path}</p>
    </div>
  );
}
