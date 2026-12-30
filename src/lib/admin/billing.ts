export const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export type NormalizedPlan = "trial" | "plus_yearly" | "pro_yearly";
export type BillingCycle = "first_year" | "renewal" | "upgrade" | "custom" | "free";
export type PaymentMethod = "bank_transfer" | "cash" | "other";
export type PaymentStatus = "confirmed" | "voided";

export type TeacherHealthStatus =
  | "trial"
  | "trial_expiring"
  | "active"
  | "expiring_soon"
  | "expired"
  | "suspended";

export const EXPIRING_SOON_DAYS = 14;
export const TRIAL_EXPIRING_DAYS = 5;

export const PLAN_PRICING = {
  plus_yearly: {
    label: "NextClass Plus",
    first_year: 3_500_000,
    renewal: 1_500_000,
    features: [
      "Không giới hạn số lớp học và học sinh",
      "Quản lý lớp học đơn giản",
      "Tạo phiếu học phí kèm mã QR",
      "Quản lý học phí và lịch sử thu phí",
      "Hỗ trợ kỹ thuật 24/7",
    ],
  },
  pro_yearly: {
    label: "NextClass Pro",
    first_year: 5_500_000,
    renewal: 2_200_000,
    features: [
      "Tất cả tính năng của gói Plus",
      "Tích hợp chấm trắc nghiệm, AI chấm bài theo lời giải mẫu, ghi lỗi sai và viết nhận xét",
      "Thống kê phổ điểm và xếp hạng từng bài kiểm tra",
      "Tạo phiếu báo điểm cá nhân",
    ],
  },
} as const;

export interface AdminTeacherRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  planTier: string;
  trialEndsAt: string | null;
  subscriptionEndsAt: string | null;
  expired: boolean;
  classCount: number;
  studentCount: number;
  isSuspended?: boolean;
  suspendedReason?: string | null;
  adminNote?: string | null;
  totalPaidVnd?: number;
  paymentCount?: number;
  lastPaidAt?: string | null;
  createdAt?: string | null;
  plusUpgradeKeepVnd?: number | null;
  plusUpgradeNewYearVnd?: number | null;
}

export interface IssuerInfo {

  ownerName: string;
  roleTitle: string;
  phone: string;
  email: string;
  address: string;
  bankText: string;
  disclaimer: string;
}

export interface CustomerSnapshot {
  name: string;
  email: string;
  phone: string;
  subject: string;
}

export interface PaymentRecord {
  id: string;
  receiptCode: string;
  tenantId: string;
  teacherName?: string;
  teacherPhone?: string;
  action: string;
  planTier: NormalizedPlan;
  billingCycle: BillingCycle;
  amountVnd: number;
  paymentMethod: PaymentMethod;
  transferRef: string | null;
  status: PaymentStatus;
  voidReason: string | null;
  paidAt: string;
  periodStart: string | null;
  periodEnd: string | null;
  months: number | null;
  note: string | null;
  customerSnapshot: CustomerSnapshot;
  issuerSnapshot: Partial<IssuerInfo>;
  createdByEmail: string | null;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  tenantId: string;
  actorEmail: string | null;
  action: string;
  summary: string;
  beforeState: Record<string, unknown>;
  afterState: Record<string, unknown>;
  note: string | null;
  createdAt: string;
}

export const DEFAULT_ISSUER: IssuerInfo = {
  ownerName: "Nguyễn Thành Long",
  roleTitle: "Quản lý vận hành",
  phone: "",
  email: "",
  address: "Hà Nội, Việt Nam",
  bankText: "",
  disclaimer:
    "Đây là phiếu xác nhận đăng ký sử dụng dịch vụ và ghi nhận thanh toán giữa hai bên; không phải hóa đơn giá trị gia tăng.",
};

export function normalizePlanTier(tier: string | null | undefined): NormalizedPlan {
  const value = (tier ?? "").toLowerCase();
  if (value === "pro" || value === "pro_yearly") return "pro_yearly";
  if (value === "plus" || value === "plus_yearly" || value === "classroom_yearly") {
    return "plus_yearly";
  }
  return "trial";
}

export function planDisplayName(tier: string | null | undefined): string {
  const normalized = normalizePlanTier(tier);
  if (normalized === "pro_yearly") return "NextClass Pro";
  if (normalized === "plus_yearly") return "NextClass Plus";
  return "Dùng thử";
}

export function planShortBadge(tier: string | null | undefined): string {
  const normalized = normalizePlanTier(tier);
  if (normalized === "pro_yearly") return "Pro";
  if (normalized === "plus_yearly") return "Plus";
  return "Dùng thử";
}

export function defaultAmountForPlan(
  plan: "plus_yearly" | "pro_yearly",
  cycle: BillingCycle,
  months = 12,
): number {
  if (cycle === "free") return 0;
  if (cycle === "renewal") {
    return Math.round((PLAN_PRICING[plan].renewal * months) / 12);
  }
  return Math.round((PLAN_PRICING[plan].first_year * months) / 12);
}

export function formatVnd(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${new Intl.NumberFormat("vi-VN").format(safe)}đ`;
}

export function formatVndPlain(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return new Intl.NumberFormat("vi-VN").format(safe);
}

export function getEffectiveEndIso(teacher: {
  planTier: string;
  trialEndsAt: string | null;
  subscriptionEndsAt: string | null;
}): string | null {
  const plan = normalizePlanTier(teacher.planTier);
  if (plan === "trial") return teacher.trialEndsAt;
  return teacher.subscriptionEndsAt || teacher.trialEndsAt;
}

function toVnParts(date: Date) {
  const vn = new Date(date.getTime() + VN_OFFSET_MS);
  return {
    year: vn.getUTCFullYear(),
    month: vn.getUTCMonth() + 1,
    day: vn.getUTCDate(),
    hour: vn.getUTCHours(),
    minute: vn.getUTCMinutes(),
  };
}

export function toVnDateKey(input: string | Date | null | undefined): string {
  if (!input) return "";
  const d = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return "";
  const { year, month, day } = toVnParts(d);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function formatVnDay(input: string | Date | null | undefined): string {
  if (!input) return "—";
  const d = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return "—";
  const { year, month, day } = toVnParts(d);
  return `${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/${year}`;
}

export function formatVnDateTime(input: string | Date | null | undefined): string {
  if (!input) return "—";
  const d = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return "—";
  const { year, month, day, hour, minute } = toVnParts(d);
  const dayText = `${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/${year}`;
  if (hour === 0 && minute === 0) return dayText;
  return `${dayText} ${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function vnYearMonth(now: Date = new Date()): { year: string; month: string; yearMonth: string } {
  const key = toVnDateKey(now);
  return { year: key.slice(0, 4), month: key.slice(5, 7), yearMonth: key.slice(0, 7) };
}

function vnDayIndex(d: Date): number {
  const { year, month, day } = toVnParts(d);
  return Math.floor(Date.UTC(year, month - 1, day) / DAY_MS);
}

/**
 * Số ngày còn lại tính theo lịch Việt Nam (UTC+7).
 * > 0: còn X ngày | 0: hết hạn trong hôm nay | < 0: đã quá hạn |X| ngày
 */
export function getDaysRemaining(
  endIso: string | null | undefined,
  now: Date = new Date(),
): number | null {
  if (!endIso) return null;
  const end = new Date(endIso);
  if (Number.isNaN(end.getTime())) return null;
  return vnDayIndex(end) - vnDayIndex(now);
}

export function isTimestampExpired(
  endIso: string | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!endIso) return true;
  const end = new Date(endIso);
  if (Number.isNaN(end.getTime())) return true;
  return end.getTime() <= now.getTime();
}

export function getTeacherStatus(
  teacher: {
    planTier: string;
    trialEndsAt: string | null;
    subscriptionEndsAt: string | null;
    expired?: boolean;
    isSuspended?: boolean;
  },
  now: Date = new Date(),
): {
  status: TeacherHealthStatus;
  label: string;
  daysLeft: number | null;
  daysText: string;
  endIso: string | null;
  badgeClass: string;
} {
  const endIso = getEffectiveEndIso(teacher);
  const daysLeft = getDaysRemaining(endIso, now);
  const plan = normalizePlanTier(teacher.planTier);
  const expiredNow = Boolean(teacher.expired) || isTimestampExpired(endIso, now);

  if (teacher.isSuspended) {
    return {
      status: "suspended",
      label: "Tạm khóa",
      daysLeft,
      daysText:
        daysLeft === null
          ? "Chưa có hạn"
          : daysLeft < 0
            ? `Quá hạn ${Math.abs(daysLeft)} ngày`
            : `Đóng băng (còn ${daysLeft} ngày)`,
      endIso,
      badgeClass: "bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]",
    };
  }

  if (expiredNow) {
    return {
      status: "expired",
      label: "Hết hạn",
      daysLeft,
      daysText:
        daysLeft === null
          ? "Chưa có hạn"
          : daysLeft < 0
            ? `Quá hạn ${Math.abs(daysLeft)} ngày`
            : "Hết hạn hôm nay",
      endIso,
      badgeClass: "bg-red-50 text-[#B91C1C] border-red-200",
    };
  }

  const daysText =
    daysLeft === null
      ? "Chưa rõ hạn"
      : daysLeft === 0
        ? "Hết hạn hôm nay"
        : `Còn ${daysLeft} ngày`;

  if (plan === "trial") {
    if (daysLeft !== null && daysLeft <= TRIAL_EXPIRING_DAYS) {
      return {
        status: "trial_expiring",
        label: "Dùng thử sắp hết",
        daysLeft,
        daysText,
        endIso,
        badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
      };
    }
    return {
      status: "trial",
      label: "Đang dùng thử",
      daysLeft,
      daysText,
      endIso,
      badgeClass: "bg-[#EFF6FF] text-[#1D4ED8] border-blue-200",
    };
  }

  if (daysLeft !== null && daysLeft <= EXPIRING_SOON_DAYS) {
    return {
      status: "expiring_soon",
      label: "Sắp hết hạn",
      daysLeft,
      daysText,
      endIso,
      badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    };
  }

  return {
    status: "active",
    label: "Đang dùng",
    daysLeft,
    daysText,
    endIso,
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  };
}

export function addDaysVn(base: Date, days: number): Date {
  const { year, month, day } = toVnParts(base);
  return new Date(Date.UTC(year, month - 1, day + days, 23, 59, 59, 999) - VN_OFFSET_MS);
}

export function addMonthsVn(base: Date, months: number): Date {
  const { year, month, day } = toVnParts(base);
  const totalMonths = month - 1 + months;
  const targetYear = year + Math.floor(totalMonths / 12);
  const targetMonth = ((totalMonths % 12) + 12) % 12;
  const maxDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, maxDay);
  return new Date(Date.UTC(targetYear, targetMonth, clampedDay, 23, 59, 59, 999) - VN_OFFSET_MS);
}

export function parseVnYmd(dateKey: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export function parseVnDateStartIso(dateKey: string): string | null {
  const ymd = parseVnYmd(dateKey);
  if (!ymd) return null;
  return new Date(Date.UTC(ymd.year, ymd.month - 1, ymd.day, 0, 0, 0, 0) - VN_OFFSET_MS).toISOString();
}

export function parseVnDateEndIso(dateKey: string): string | null {
  const ymd = parseVnYmd(dateKey);
  if (!ymd) return null;
  return new Date(Date.UTC(ymd.year, ymd.month - 1, ymd.day, 23, 59, 59, 999) - VN_OFFSET_MS).toISOString();
}

export function parsePaidAtIso(raw: string | undefined, fallback: Date): string | null {
  if (!raw || !raw.trim()) return fallback.toISOString();
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    if (!parseVnYmd(trimmed)) return null;
    if (trimmed === toVnDateKey(fallback)) return fallback.toISOString();
    return parseVnDateStartIso(trimmed);
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function ymdKey(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function addCalendarDaysYmd(
  year: number,
  month: number,
  day: number,
  days: number,
): { year: number; month: number; day: number } {
  const utc = new Date(Date.UTC(year, month - 1, day + days));
  return { year: utc.getUTCFullYear(), month: utc.getUTCMonth() + 1, day: utc.getUTCDate() };
}

function addCalendarMonthsYmd(
  year: number,
  month: number,
  day: number,
  months: number,
): { year: number; month: number; day: number } {
  const totalMonths = month - 1 + months;
  const targetYear = year + Math.floor(totalMonths / 12);
  const targetMonthIndex = ((totalMonths % 12) + 12) % 12;
  const maxDay = new Date(Date.UTC(targetYear, targetMonthIndex + 1, 0)).getUTCDate();
  return { year: targetYear, month: targetMonthIndex + 1, day: Math.min(day, maxDay) };
}

export function computeNextPeriod(opts: {
  currentEndIso: string | null;
  currentPlan: string;
  months: number;
  stackFromCurrent: boolean;
  now?: Date;
}): { periodStartIso: string; periodEndIso: string } {
  const now = opts.now ?? new Date();
  const plan = normalizePlanTier(opts.currentPlan);
  const currentEnd = opts.currentEndIso ? new Date(opts.currentEndIso) : null;
  const canStack =
    opts.stackFromCurrent &&
    plan !== "trial" &&
    currentEnd !== null &&
    !Number.isNaN(currentEnd.getTime()) &&
    currentEnd.getTime() > now.getTime();

  const months = Math.max(1, Math.round(opts.months));
  let startYmd = parseVnYmd(toVnDateKey(now));
  if (canStack && currentEnd) {
    const endYmd = parseVnYmd(toVnDateKey(currentEnd));
    if (endYmd) startYmd = addCalendarDaysYmd(endYmd.year, endYmd.month, endYmd.day, 1);
  }
  if (!startYmd) {
    const parts = toVnParts(now);
    startYmd = { year: parts.year, month: parts.month, day: parts.day };
  }

  const anniversary = addCalendarMonthsYmd(startYmd.year, startYmd.month, startYmd.day, months);
  const endYmd = addCalendarDaysYmd(anniversary.year, anniversary.month, anniversary.day, -1);
  const periodStartIso = parseVnDateStartIso(ymdKey(startYmd.year, startYmd.month, startYmd.day));
  const periodEndIso = parseVnDateEndIso(ymdKey(endYmd.year, endYmd.month, endYmd.day));
  return {
    periodStartIso: periodStartIso ?? now.toISOString(),
    periodEndIso: periodEndIso ?? now.toISOString(),
  };
}

export function suggestPlusToProAmount(opts: {
  keepExpiry: boolean;
  latestPlusCycle: string | null | undefined;
}): number {
  if (!opts.keepExpiry) return PLAN_PRICING.pro_yearly.first_year;
  if (opts.latestPlusCycle === "renewal") return 700_000;
  return 2_000_000;
}

// ---------- Đọc số tiền thành chữ tiếng Việt ----------
const DIGITS = ["không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín"];
const UNITS = ["", "nghìn", "triệu", "tỷ", "nghìn tỷ", "triệu tỷ"];

function readThreeDigits(value: number, showZeroHundred: boolean): string {
  const hundred = Math.floor(value / 100);
  const ten = Math.floor((value % 100) / 10);
  const one = value % 10;
  const parts: string[] = [];

  if (hundred > 0 || showZeroHundred) {
    parts.push(DIGITS[hundred], "trăm");
  }

  if (ten > 1) {
    parts.push(DIGITS[ten], "mươi");
    if (one === 1) parts.push("mốt");
    else if (one === 5) parts.push("lăm");
    else if (one > 0) parts.push(DIGITS[one]);
  } else if (ten === 1) {
    parts.push("mười");
    if (one === 5) parts.push("lăm");
    else if (one > 0) parts.push(DIGITS[one]);
  } else if (one > 0) {
    if (hundred > 0 || showZeroHundred) {
      parts.push("lẻ");
    }
    parts.push(DIGITS[one]);
  }

  return parts.join(" ");
}

export function readVietnameseMoney(amount: number): string {
  if (!Number.isFinite(amount)) return "Không đồng";
  const rounded = Math.round(amount);
  if (rounded === 0) return "Không đồng";

  const isNegative = rounded < 0;
  let remaining = Math.abs(rounded);
  const groups: number[] = [];

  while (remaining > 0) {
    groups.push(remaining % 1000);
    remaining = Math.floor(remaining / 1000);
  }

  const parts: string[] = [];
  for (let i = groups.length - 1; i >= 0; i -= 1) {
    const group = groups[i];
    if (group === 0) continue;
    const isHighest = i === groups.length - 1;
    const text = readThreeDigits(group, !isHighest);
    const unit = UNITS[i] ?? "";
    parts.push(unit ? `${text} ${unit}` : text);
  }

  const sentence = `${isNegative ? "âm " : ""}${parts.join(" ")} đồng`;
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
}

export function makeReceiptCode(date: Date = new Date()): string {
  const { year, month, day } = toVnParts(date);
  const ymd = `${year}${String(month).padStart(2, "0")}${String(day).padStart(2, "0")}`;
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 4; i += 1) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `NC-${ymd}-${suffix}`;
}

export function paymentMethodLabel(method: PaymentMethod | string): string {
  if (method === "cash") return "Tiền mặt";
  if (method === "other") return "Khác";
  return "Chuyển khoản ngân hàng";
}

export function billingCycleLabel(cycle: BillingCycle | string): string {
  if (cycle === "renewal") return "Gia hạn năm tiếp theo";
  if (cycle === "upgrade") return "Nâng cấp Plus lên Pro";
  if (cycle === "custom") return "Điều chỉnh tùy chỉnh";
  if (cycle === "free") return "Miễn phí / Hỗ trợ";
  return "Đăng ký năm đầu";
}

function escapeCsvCell(value: string | number | null | undefined): string {
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  let text = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function buildPaymentsCsv(records: PaymentRecord[]): string {
  const header = [
    "Mã phiếu",
    "Ngày thu",
    "Trạng thái",
    "Khách hàng",
    "SĐT Zalo",
    "Email",
    "Gói",
    "Chu kỳ",
    "Số tháng",
    "Từ ngày",
    "Đến ngày",
    "Số tiền (VNĐ)",
    "Thực thu (VNĐ)",
    "Hình thức",
    "Mã tham chiếu CK",
    "Ghi chú",
  ];
  const rows = records.map((rec) => [
    rec.receiptCode,
    formatVnDateTime(rec.paidAt),
    rec.status === "voided" ? "Đã hủy" : "Đã thu",
    rec.customerSnapshot?.name || "",
    rec.customerSnapshot?.phone || "",
    rec.customerSnapshot?.email || "",
    planDisplayName(rec.planTier),
    billingCycleLabel(rec.billingCycle),
    rec.months ?? "",
    formatVnDay(rec.periodStart),
    formatVnDay(rec.periodEnd),
    rec.amountVnd,
    rec.status === "voided" ? 0 : rec.amountVnd,
    paymentMethodLabel(rec.paymentMethod),
    rec.transferRef ?? "",
    rec.note ?? "",
  ]);
  // Thêm BOM UTF-8 để Excel đọc đúng dấu tiếng Việt
  return "\uFEFF" + [header, ...rows].map((row) => row.map(escapeCsvCell).join(",")).join("\r\n");
}
