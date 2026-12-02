"use client";

import { useState } from "react";
import { TrialRegisterModal } from "@/components/TrialRegisterModal";

export function TrialSignupButton({
  prominent = false,
  fullWidth = false,
  plan = "pro",
  label = "Dùng thử 7 ngày miễn phí trên lớp thật",
}: {
  prominent?: boolean;
  fullWidth?: boolean;
  plan?: "classroom" | "pro";
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const width = fullWidth ? "w-full" : prominent ? "w-full sm:w-auto" : "";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex items-center justify-center rounded-lg bg-[#2563EB] px-4 font-semibold text-white hover:bg-[#1D4ED8] ${width} ${
          prominent || fullWidth ? "py-3.5 text-sm sm:text-base" : "py-3 text-sm"
        }`}
      >
        {label}
      </button>
      <TrialRegisterModal
        key={open ? "open" : "closed"}
        isOpen={open}
        onClose={() => setOpen(false)}
        defaultPlan={plan}
      />
    </>
  );
}
