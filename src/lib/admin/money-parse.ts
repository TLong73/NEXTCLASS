export function parseMoneyInput(raw: string): { ok: true; digits: string } | { ok: false } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, digits: "" };
  if (/[a-zA-ZÀ-ỹ]/.test(trimmed)) return { ok: false };
  if (/,/.test(trimmed) && !/^\d{1,3}(,\d{3})+$/.test(trimmed.replace(/\s/g, "").replace(/đ/gi, ""))) {
    return { ok: false };
  }
  const digits = trimmed.replace(/[^\d]/g, "");
  if (!digits && /\d/.test(trimmed) === false && trimmed.replace(/[.\sđĐ]/g, "") !== "") {
    return { ok: false };
  }
  return { ok: true, digits };
}
