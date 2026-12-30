export const AMOUNT_VND_MAX = 10_000_000_000;
export const NOTE_MAX = 500;
export const TRANSFER_REF_MAX = 80;

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value: string | null | undefined): boolean {
  return Boolean(value && UUID_RE.test(value.trim()));
}

export function parseAmountVnd(
  value: unknown,
  opts: { required: boolean },
): { ok: true; amount: number | undefined } | { ok: false; error: string } {
  if (value === undefined) {
    if (opts.required) return { ok: false, error: "Nhập số tiền hợp lệ." };
    return { ok: true, amount: undefined };
  }
  if (typeof value !== "number" || !Number.isFinite(value) || !Number.isInteger(value)) {
    return { ok: false, error: "Số tiền phải là số nguyên, không âm." };
  }
  if (value < 0 || value > AMOUNT_VND_MAX) {
    return { ok: false, error: "Số tiền phải từ 0 đến 10.000.000.000 đồng." };
  }
  return { ok: true, amount: value };
}

export function parseDaysValue(
  value: unknown,
  fallback: number,
): { ok: true; days: number } | { ok: false; error: string } {
  if (value === undefined || value === null || value === "") {
    return { ok: true, days: fallback };
  }
  const days = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(days) || !Number.isInteger(days)) {
    return { ok: false, error: "Số ngày phải là số nguyên." };
  }
  if (days === 0) {
    return { ok: false, error: "Số ngày phải khác 0." };
  }
  if (days < -365 || days > 730) {
    return { ok: false, error: "Số ngày nằm ngoài khoảng cho phép." };
  }
  return { ok: true, days };
}

export function clipText(
  value: unknown,
  max: number,
  label: string,
): { ok: true; text: string } | { ok: false; error: string } {
  if (value === undefined || value === null) return { ok: true, text: "" };
  if (typeof value !== "string") return { ok: false, error: `${label} không hợp lệ.` };
  const text = value.trim();
  if (text.length > max) return { ok: false, error: `${label} dài quá ${max} ký tự.` };
  return { ok: true, text };
}
