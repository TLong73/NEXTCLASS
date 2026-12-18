import Link from "next/link";

export function TrialSignupButton({
  prominent = false,
  fullWidth = false,
  label = "Dùng thử 30 ngày miễn phí trên lớp thật",
  variant = "solid",
}: {
  prominent?: boolean;
  fullWidth?: boolean;
  plan?: "classroom" | "pro";
  label?: string;
  variant?: "solid" | "outline" | "dark" | "light";
}) {
  const width = fullWidth ? "w-full" : prominent ? "w-full sm:w-auto" : "";
  const look = {
    solid: "bg-[#2563EB] text-white shadow-md shadow-blue-900/10 hover:bg-[#1D4ED8]",
    outline: "border border-[#2563EB] bg-white text-[#2563EB] hover:bg-blue-50",
    dark: "bg-slate-900 text-white hover:bg-slate-800",
    light: "border border-white/80 bg-white text-slate-900 hover:bg-slate-100",
  }[variant];

  return (
    <Link
      href="/login?mode=register"
      className={`inline-flex items-center justify-center rounded-lg px-4 font-semibold ${look} ${width} ${
        prominent || fullWidth ? "py-3 text-sm sm:py-3.5 sm:text-base" : "py-2.5 text-sm"
      }`}
    >
      {label}
    </Link>
  );
}
