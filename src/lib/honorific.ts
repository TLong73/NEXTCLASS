import { stripVietnamese } from "@/lib/format";

export type Honorific = "thay" | "co";

const FEMALE = new Set([
  "lan", "huong", "linh", "trang", "mai", "ngoc", "thao", "vy", "my", "chi", "ngan", "yen", "oanh",
  "hoa", "hue", "lien", "phuong", "quynh", "tram", "uyen", "diem", "hien", "hanh", "hong", "kieu",
  "ly", "nhi", "nhung", "quyen", "thuy", "trinh", "tuyet",   "hang", "bich", "dieu", "nhu", "nguyet",
  "dao", "gam", "ha", "le", "mo", "na", "suong", "thu", "van",
]);

const MALE = new Set([
  "hung", "tuan", "duc", "nam", "quan", "phong", "khoa", "long", "dat", "khoi", "phuc", "bao",
  "kiet", "cuong", "son", "tai", "thinh", "trung", "viet", "vu", "hieu", "hoang", "khang", "lam",
  "loc", "manh", "nhat", "phat", "sang", "thang", "tri", "trong", "tung", "binh", "hai",
  "huy", "kien", "phu", "quang", "thien", "toan", "vinh",
]);

function token(value: string) {
  return stripVietnamese(value).toLowerCase();
}

/** Nhận Thầy/Cô từ cách xưng trong tên, hoặc từ tên đệm cuối nếu tên đó thường gặp. Tên trung tính thì bỏ qua. */
export function detectHonorific(name: string): Honorific | null {
  const raw = name.trim();
  if (!raw) return null;
  if (/(^|\s)cô(\s|$)/i.test(raw)) return "co";
  if (/(^|\s)thầy(\s|$)/i.test(raw)) return "thay";
  const last = token(raw.split(/\s+/).pop() || "");
  const female = FEMALE.has(last);
  const male = MALE.has(last);
  if (female && !male) return "co";
  if (male && !female) return "thay";
  return null;
}

export function greetingName(name: string, honorific: Honorific | null) {
  const parts = name.trim().split(/\s+/).filter((part) => !/^(thầy|cô)$/i.test(part));
  const given = parts[parts.length - 1] || "";
  if (!given) return "";
  if (honorific === "thay") return `Thầy ${given}`;
  if (honorific === "co") return `Cô ${given}`;
  return given;
}

export function greetingForHour(hour: number) {
  if (hour < 12) return "Xin chào buổi sáng";
  if (hour < 18) return "Xin chào buổi chiều";
  return "Xin chào buổi tối";
}
export function honorificLabel(honorific: Honorific | null | undefined): string {
  if (honorific === "thay") return "Thầy";
  if (honorific === "co") return "Cô";
  return "";
}
