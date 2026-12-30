export const RECEIPT_SHEET_WIDTH = 760;

export function receiptPreviewScale(availableWidth: number, sheetWidth = RECEIPT_SHEET_WIDTH): number {
  if (!Number.isFinite(availableWidth) || availableWidth <= 0) return 1;
  if (availableWidth >= 800) return 1;
  return Math.min(1, availableWidth / sheetWidth);
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
