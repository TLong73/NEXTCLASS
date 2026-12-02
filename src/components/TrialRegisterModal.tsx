"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { X, CheckCircle2, ArrowRight, ShieldCheck } from "lucide-react";
import { NextClassLogo } from "./NextClassLogo";

interface TrialRegisterModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultPlan?: "classroom" | "pro";
}

function slugifySubdomain(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 20);
}

export function TrialRegisterModal({
  isOpen,
  onClose,
  defaultPlan = "pro",
}: TrialRegisterModalProps) {
  const router = useRouter();
  const [teacherName, setTeacherName] = useState("");
  const [subject, setSubject] = useState("Toán");
  const [zaloPhone, setZaloPhone] = useState("");
  const [selectedPlan, setSelectedPlan] = useState<"classroom" | "pro">(defaultPlan);
  const [submitted, setSubmitted] = useState(false);

  if (!isOpen) return null;

  const subdomain = slugifySubdomain(teacherName) || "thayhung";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!teacherName.trim() || !zaloPhone.trim()) return;
    setSubmitted(true);
  };

  const handleOpenDemo = () => {
    const params = new URLSearchParams({
      gv: teacherName.trim(),
      mon: subject,
      trial: "7",
    });
    onClose();
    router.push(`/demo?${params.toString()}`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-md rounded-2xl bg-white border border-[#E2E8F0] p-6 shadow-xl">
        <div className="flex items-center justify-between pb-4 border-b border-[#E2E8F0]">
          <NextClassLogo variant="brand" size="sm" />
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!submitted ? (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <h3 className="text-lg font-bold text-[#0F172A]">
                Dùng thử miễn phí 7 ngày trên lớp thật
              </h3>
              <p className="text-sm text-[#64748B] mt-1">
                Không cần thanh toán trước. Hết 7 ngày thấy hiệu quả mới ký hợp đồng năm học.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                Tên giáo viên / Tên lớp *
              </label>
              <input
                type="text"
                required
                placeholder="VD: Thầy Hùng"
                value={teacherName}
                onChange={(e) => setTeacherName(e.target.value)}
                className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 text-sm focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                  Môn giảng dạy
                </label>
                <select
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2.5 text-sm bg-white focus:border-[#2563EB] focus:outline-none"
                >
                  <option value="Toán">Toán</option>
                  <option value="Vật lý">Vật lý</option>
                  <option value="Hóa học">Hóa học</option>
                  <option value="Sinh học">Sinh học</option>
                  <option value="Tiếng Anh">Tiếng Anh</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                  Số điện thoại Zalo *
                </label>
                <input
                  type="tel"
                  required
                  placeholder="0912 345 678"
                  value={zaloPhone}
                  onChange={(e) => setZaloPhone(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 text-sm focus:border-[#2563EB] focus:outline-none"
                />
              </div>
            </div>

            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
              <div className="text-xs text-[#64748B]">Địa chỉ web dùng thử 7 ngày của bạn:</div>
              <div className="text-sm font-bold text-[#2563EB] mt-0.5">
                https://{subdomain}.nextclass.vn
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setSelectedPlan("classroom")}
                className={`p-3 rounded-xl border text-left transition ${
                  selectedPlan === "classroom"
                    ? "border-[#2563EB] bg-[#2563EB]/5"
                    : "border-[#E2E8F0]"
                }`}
              >
                <div className="text-xs font-bold text-[#0F172A]">Classroom</div>
                <div className="text-xs text-[#64748B] mt-0.5">3,5tr / năm đầu</div>
              </button>

              <button
                type="button"
                onClick={() => setSelectedPlan("pro")}
                className={`p-3 rounded-xl border text-left transition ${
                  selectedPlan === "pro"
                    ? "border-[#2563EB] bg-[#2563EB]/5"
                    : "border-[#E2E8F0]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#0F172A]">Pro</span>
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#06B6D4]/15 text-[#0F172A]">
                    Tặng .vn
                  </span>
                </div>
                <div className="text-xs text-[#64748B] mt-0.5">5,5tr / năm đầu</div>
              </button>
            </div>

            <button
              type="submit"
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-sm py-3 transition"
            >
              Kích hoạt dùng thử 7 ngày
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="flex items-center justify-center gap-1.5 text-xs text-[#64748B]">
              <ShieldCheck className="w-4 h-4 text-[#06B6D4]" />
              <span>Hỗ trợ nhập sẵn danh sách học sinh trong 15 phút</span>
            </div>
          </form>
        ) : (
          <div className="mt-5 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-[#06B6D4]/15 text-[#06B6D4] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#0F172A]">
                Đã ghi nhận yêu cầu của {teacherName}!
              </h3>
              <p className="text-sm text-[#64748B] mt-1.5 leading-relaxed">
                Đội ngũ NextClass sẽ liên hệ Zalo <strong className="text-[#0F172A]">{zaloPhone}</strong> trong 15 phút để bàn giao tài khoản{" "}
                <strong className="text-[#2563EB]">{subdomain}.nextclass.vn</strong>.
              </p>
            </div>
            <button
              onClick={handleOpenDemo}
              className="w-full rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white font-semibold text-sm py-3 transition"
            >
              Trải nghiệm ngay bản Demo của {teacherName}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
