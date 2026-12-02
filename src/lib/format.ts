export const ACCENT_PRESETS = [
  { id: "navy", label: "Navy", value: "#0F172A" },
  { id: "blue", label: "Xanh điện", value: "#2563EB" },
  { id: "cyan", label: "Xanh ngọc", value: "#06B6D4" },
  { id: "wine", label: "Đỏ đô", value: "#9F1239" },
] as const;

export const DEFAULT_TEACHER = "Thầy Minh Quân";
export const DEFAULT_SUBJECT = "Toán";
export const DEFAULT_ACCENT = "#2563EB";

export function accentInk(accent: string): string {
  const hex = accent.replace("#", "");
  const red = Number.parseInt(hex.slice(0, 2), 16);
  const green = Number.parseInt(hex.slice(2, 4), 16);
  const blue = Number.parseInt(hex.slice(4, 6), 16);
  const luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
  return luminance > 0.62 ? "#0F172A" : "#FFFFFF";
}

export function parseAccent(raw: string | null): string {
  if (!raw) return DEFAULT_ACCENT;
  const withHash = raw.startsWith("#") ? raw : `#${raw}`;
  return /^#[0-9A-Fa-f]{6}$/.test(withHash) ? withHash.toUpperCase() : DEFAULT_ACCENT;
}

export function classTitle(subject: string, teacher: string): string {
  return `Lớp ${subject} ${teacher}`;
}

export function brandFooter(subject: string, teacher: string): string {
  return `Hệ thống quản lý lớp học của ${classTitle(subject, teacher)} • Vận hành bởi NextClass`;
}

export function formatVnd(amount: number): string {
  return `${new Intl.NumberFormat("vi-VN").format(amount)}đ`;
}

export function formatScore(score: number): string {
  return score.toLocaleString("vi-VN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function stripVietnamese(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^a-zA-Z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function vietQrUrl(amount: number, transferNote: string): string {
  const addInfo = stripVietnamese(transferNote).slice(0, 25);
  const params = new URLSearchParams({
    bankId: "MB",
    accountNo: "0987654321",
    amount: String(Math.max(0, Math.round(amount))),
    addInfo,
  });
  return `/api/vietqr?${params.toString()}`;
}

export function fileSlug(value: string): string {
  return stripVietnamese(value).replace(/\s+/g, "-").slice(0, 40) || "hoc-sinh";
}
