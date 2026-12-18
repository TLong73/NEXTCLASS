// Tiện ích xử lý câu chữ do AI viết, dùng chung cho các route AI.

// Từ bị cấm theo quy chuẩn văn phong của NextClass (cộng thêm emoji).
// Dùng RegExp(...) thay vì literal để không vướng target ES của tsconfig.
const BANNED = new RegExp(
    [
      "thông minh",
      "tối ưu",
      "tự động",
      "1 chạm",
      "xuất sắc vượt trội",
      "tiềm năng",
      "tập trung cho bài giảng",
      "\\p{Extended_Pictographic}",
    ].join("|"),
    "iu",
  );
  
  const EMOJI = new RegExp("\\p{Extended_Pictographic}|\\uFE0F|\\u200D", "gu");
  
  export function hasBannedWords(text: string): boolean {
    return BANNED.test(text);
  }
  
  export function stripEmoji(text: string): string {
    return text.replace(EMOJI, "");
  }
  
  // Làm sạch một đoạn văn: bỏ emoji, markdown, gạch đầu dòng, xuống dòng thừa.
  export function cleanText(raw: unknown): string {
    if (typeof raw !== "string") return "";
    return stripEmoji(raw)
      .replace(/^["'“”]+|["'“”]+$/g, "")
      .replace(/\*\*|__/g, "")
      .replace(/^[-•*]\s+/gm, "")
      .replace(/\s*\n+\s*/g, " ")
      .replace(/[ \t]{2,}/g, " ")
      .trim();
  }
  
  // Nhận xét hợp lệ: đủ dài, không quá dài, không có từ cấm.
  export function isOkComment(text: string, min = 40, max = 320): boolean {
    return text.length >= min && text.length <= max && !hasBannedWords(text);
  }
  
  // Số kiểu Việt Nam: 9,75 (dấu phẩy), làm tròn 2 chữ số.
  export function formatNum(value: number): string {
    const rounded = Math.round(value * 100) / 100;
    if (!Number.isFinite(rounded) || Object.is(rounded, -0)) return "0";
    return Number.isInteger(rounded) ? String(rounded) : String(rounded).replace(".", ",");
  }
  
  // Cắt chuỗi do client gửi lên, tránh prompt phình to.
  export function limitText(value: unknown, max: number): string {
    return typeof value === "string" ? value.trim().slice(0, max) : "";
  }
  
  export function limitList(value: unknown, maxItems: number, maxLen: number): string[] {
    if (!Array.isArray(value)) return [];
    return value
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim().slice(0, maxLen))
      .filter(Boolean)
      .slice(0, maxItems);
  }