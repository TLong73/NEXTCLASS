"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const SUBJECTS = ["Toán", "Vật lý", "Hóa học", "Tiếng Anh", "Sinh học"] as const;

function demoPath(teacher: string, subject: string) {
  const gv = teacher.trim() || "Thầy Hùng";
  const encode = (value: string) => encodeURIComponent(value).replace(/%20/g, "+");
  return `/demo?gv=${encode(gv)}&mon=${encode(subject)}`;
}

export function DemoLinkBox() {
  const router = useRouter();
  const [teacher, setTeacher] = useState("Thầy Hùng");
  const [subject, setSubject] = useState<(typeof SUBJECTS)[number]>("Toán");

  return (
    <form
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-lg shadow-slate-200/60"
      onSubmit={(event) => {
        event.preventDefault();
        router.push(demoPath(teacher, subject));
      }}
    >
      <p className="font-heading text-sm font-bold">Tạo lớp học mẫu </p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <label className="block text-xs font-medium text-slate-700">
          Tên thầy/cô hoặc cơ sở
          <input
            value={teacher}
            onChange={(event) => setTeacher(event.target.value)}
            placeholder="Thầy Hùng"
            maxLength={60}
            className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#2563EB]"
          />
        </label>
        <label className="block text-xs font-medium text-slate-700">
          Môn học
          <select
            value={subject}
            onChange={(event) => setSubject(event.target.value as (typeof SUBJECTS)[number])}
            className="mt-1.5 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#2563EB]"
          >
            {SUBJECTS.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          className="col-span-2 h-11 rounded-lg bg-[#2563EB] px-4 text-sm font-semibold text-white hover:bg-[#1D4ED8]"
        >
          Tạo lớp học mẫu ngay →
        </button>
      </div>
    </form>
  );
}
