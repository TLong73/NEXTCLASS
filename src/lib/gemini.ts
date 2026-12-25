type GeminiText = { text: string };
type GeminiImage = { inlineData: { mimeType: string; data: string } };

export type GeminiPart = GeminiText | GeminiImage;
export type GeminiSchema = Record<string, unknown>;
export type GeminiTask = "grade" | "comment";

export type GenerateOptions = {
  /** grade: chấm bài (nên dùng mô hình mạnh hơn). comment: viết nhận xét. */
  task?: GeminiTask;
  temperature?: number;
  /** Schema JSON (kiểu OpenAPI của Gemini). Nếu Gemini từ chối sẽ tự thử lại bản nhẹ hơn. */
  schema?: GeminiSchema;
  timeoutMs?: number;
};

export type GeminiErrorCode =
  | "config"
  | "quota"
  | "auth"
  | "timeout"
  | "upstream"
  | "empty"
  | "parse"
  | "bad_request"
  | "model_not_found"
  | "blocked";

export class GeminiError extends Error {
  readonly code: GeminiErrorCode;
  constructor(code: GeminiErrorCode, message: string) {
    super(message);
    this.name = "GeminiError";
    this.code = code;
  }
}

/** Câu báo lỗi an toàn để trả về trình duyệt. Chi tiết thật chỉ ghi log phía server. */
export function publicMessage(error: unknown, fallback = "Chưa xử lý được, thầy cô thử lại sau ít phút."): string {
  if (error instanceof GeminiError) {
    if (error.code === "quota") return "Lượt dùng AI đang quá tải, thầy cô thử lại sau ít phút.";
    if (error.code === "timeout") return "AI phản hồi quá lâu, thầy cô thử lại.";
  }
  return fallback;
}

/* ---------------- Cấu hình ---------------- */

const DEFAULT_MODEL = "gemini-3.5-flash-lite";

function apiKeys() {
  return (process.env.GEMINI_API_KEY ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

// Có thể đặt GEMINI_MODEL_GRADE riêng (mô hình mạnh hơn cho chữ viết tay)
// và GEMINI_MODEL_COMMENT (mô hình nhẹ). Không đặt thì dùng GEMINI_MODEL hoặc mặc định.
function modelFor(task: GeminiTask) {
  const specific = task === "grade" ? process.env.GEMINI_MODEL_GRADE : process.env.GEMINI_MODEL_COMMENT;
  return (specific || process.env.GEMINI_MODEL || DEFAULT_MODEL).trim();
}

function endpoint(model: string) {
  return `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
}

function wirePart(part: GeminiPart) {
  if ("text" in part) return { text: part.text };
  return { inline_data: { mime_type: part.inlineData.mimeType, data: part.inlineData.data } };
}

/* ---------------- Tải tệp an toàn ---------------- */

const IMAGE_MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"]);
const IMAGE_LIMIT = 8 * 1024 * 1024;
const FILE_LIMIT = 10 * 1024 * 1024;
const DATA_URL_MAX_LEN = Math.ceil((IMAGE_LIMIT * 4) / 3) + 128;
const FETCH_TIMEOUT_MS = 10_000;

// Chỉ tải từ máy chủ lưu trữ của mình: tên miền Supabase trong NEXT_PUBLIC_SUPABASE_URL,
// cộng thêm các tên miền khai báo trong AI_FILE_HOSTS (cách nhau bằng dấu phẩy).
function allowedHosts(): Set<string> {
  const hosts = new Set<string>();
  const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (supabase) {
    try {
      hosts.add(new URL(supabase).host.toLowerCase());
    } catch {
      // bỏ qua nếu biến môi trường sai định dạng
    }
  }
  for (const item of (process.env.AI_FILE_HOSTS ?? "").split(",")) {
    const host = item.trim().toLowerCase();
    if (host) hosts.add(host);
  }
  return hosts;
}

function parseAllowedUrl(source: string): URL | null {
  let url: URL;
  try {
    url = new URL(source);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  if (url.username || url.password) return null;
  if (!allowedHosts().has(url.host.toLowerCase())) return null;
  return url;
}

function isAllowedStoragePath(pathname: string): boolean {
  let decoded = pathname;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return false;
  }
  if (decoded.includes("..") || /%2e%2e/i.test(pathname)) return false;
  return /^\/storage\/v1\/object\/(public|sign)\/exam-files\//.test(pathname);
}

function mimeFromName(source: string, headerType: string) {
  if (headerType.startsWith("text/") || headerType === "application/json") return "";
  if (IMAGE_MIME.has(headerType) || headerType === "application/pdf") return headerType;
  const path = source.split("?")[0].toLowerCase();
  if (path.endsWith(".pdf")) return "application/pdf";
  if (path.endsWith(".png")) return "image/png";
  if (path.endsWith(".webp")) return "image/webp";
  if (path.endsWith(".heic")) return "image/heic";
  if (path.endsWith(".heif")) return "image/heif";
  if (path.endsWith(".jpg") || path.endsWith(".jpeg")) return "image/jpeg";
  return "";
}

// Đọc thân phản hồi nhưng dừng ngay khi vượt giới hạn, không nạp cả tệp lớn vào bộ nhớ.
async function readCapped(response: Response, limit: number): Promise<Buffer | null> {
  const declared = Number(response.headers.get("content-length") ?? 0);
  if (declared > limit) return null;
  if (!response.body) return null;
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

async function download(url: URL, limit: number): Promise<{ buffer: Buffer; contentType: string } | null> {
  try {
    const response = await fetch(url, {
      redirect: "error", // không đi theo chuyển hướng sang địa chỉ khác
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      cache: "no-store",
    });
    if (!response.ok) return null;
    const buffer = await readCapped(response, limit);
    if (!buffer || buffer.length === 0) return null;
    const contentType = (response.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    return { buffer, contentType };
  } catch {
    return null;
  }
}

export async function imagePart(source: string): Promise<GeminiImage | null> {
  if (source.startsWith("data:")) {
    if (source.length > DATA_URL_MAX_LEN) return null;
    const dataUrl = source.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/);
    if (!dataUrl) return null;
    const mimeType = dataUrl[1].toLowerCase();
    if (!IMAGE_MIME.has(mimeType)) return null;
    if (Math.floor((dataUrl[2].length * 3) / 4) > IMAGE_LIMIT) return null;
    return { inlineData: { mimeType, data: dataUrl[2] } };
  }

  const url = parseAllowedUrl(source);
  if (!url) return null;
  const file = await download(url, IMAGE_LIMIT);
  if (!file) return null;
  const mimeType = mimeFromName(source, file.contentType);
  if (!IMAGE_MIME.has(mimeType)) return null;
  return { inlineData: { mimeType, data: file.buffer.toString("base64") } };
}

export async function remoteFilePart(source: string): Promise<GeminiImage | null> {
  const url = parseAllowedUrl(source);
  if (!url || !isAllowedStoragePath(url.pathname)) return null;
  const file = await download(url, FILE_LIMIT);
  if (!file) return null;
  const mimeType = mimeFromName(source, file.contentType);
  if (!mimeType) return null;
  return { inlineData: { mimeType, data: file.buffer.toString("base64") } };
}

/* ---------------- Gọi Gemini ---------------- */

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Thứ tự thử: có schema → chỉ ép JSON → không ép gì. Chỉ chuyển bước khi Gemini trả 400 do schema/config.
function buildConfigs(temperature: number, schema?: GeminiSchema) {
  const configs: Array<Record<string, unknown>> = [];
  if (schema) configs.push({ temperature, responseMimeType: "application/json", responseSchema: schema });
  configs.push({ temperature, responseMimeType: "application/json" });
  configs.push({ temperature });
  return configs;
}

type CallResult = { ok: true; text: string } | { ok: false; error: GeminiError };

async function callWithKey(
  url: string,
  apiKey: string,
  contents: unknown,
  configs: Array<Record<string, unknown>>,
  deadline: number,
): Promise<CallResult> {
  const headers = { "Content-Type": "application/json", "x-goog-api-key": apiKey };

  for (const generationConfig of configs) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const remaining = deadline - Date.now();
      if (remaining <= 0) {
        return { ok: false, error: new GeminiError("timeout", "Gemini phản hồi quá lâu.") };
      }

      let response: Response;
      try {
        response = await fetch(url, {
          method: "POST",
          headers,
          body: JSON.stringify({ contents, generationConfig }),
          signal: AbortSignal.timeout(Math.max(1000, remaining)),
        });
      } catch (error) {
        const name = (error as { name?: string } | null)?.name;
        const timedOut = name === "TimeoutError" || name === "AbortError";
        return {
          ok: false,
          error: new GeminiError(
            timedOut ? "timeout" : "upstream",
            timedOut ? "Gemini phản hồi quá lâu." : "Không kết nối được Gemini.",
          ),
        };
      }

      if (response.status === 404) {
        const body = await response.text().catch(() => "");
        console.error("[gemini] 404 model_not_found:", body.slice(0, 500));
        return { ok: false, error: new GeminiError("model_not_found", "Model Gemini không tồn tại.") };
      }
      if (response.status === 400) {
        const body = await response.text().catch(() => "");
        console.error("[gemini] 400 bad_request:", body.slice(0, 500));
        const isSchemaError = /response_?schema|response_?mime|json/i.test(body);
        if (isSchemaError) break; // thử cấu hình nhẹ hơn
        return { ok: false, error: new GeminiError("bad_request", "Gemini từ chối yêu cầu (400).") };
      }
      if (response.status === 429) return { ok: false, error: new GeminiError("quota", "Hết hạn mức Gemini.") };
      if (response.status === 401 || response.status === 403) {
        return { ok: false, error: new GeminiError("auth", "Key Gemini không dùng được.") };
      }
      if (response.status >= 500) {
        if (attempt === 0 && deadline - Date.now() > 1500) {
          await sleep(700);
          continue;
        }
        return { ok: false, error: new GeminiError("upstream", `Gemini lỗi ${response.status}.`) };
      }
      if (!response.ok) {
        const body = await response.text().catch(() => "");
        console.error(`[gemini] HTTP ${response.status}:`, body.slice(0, 500));
        return { ok: false, error: new GeminiError("upstream", `Gemini lỗi ${response.status}.`) };
      }

      let data: {
        promptFeedback?: { blockReason?: string };
        candidates?: Array<{
          finishReason?: string;
          content?: { parts?: Array<{ text?: string; thought?: boolean }> };
        }>;
      };
      try {
        data = await response.json();
      } catch {
        return { ok: false, error: new GeminiError("upstream", "Phản hồi Gemini không phải JSON hợp lệ.") };
      }

      if (data.promptFeedback?.blockReason) {
        return { ok: false, error: new GeminiError("blocked", `Nội dung bị chặn (${data.promptFeedback.blockReason}).`) };
      }

      const candidate = data.candidates?.[0];
      if (candidate?.finishReason === "MAX_TOKENS") {
        return { ok: false, error: new GeminiError("parse", "Phản hồi bị cắt do vượt giới hạn token.") };
      }

      const text = (candidate?.content?.parts ?? [])
        .filter((part) => !part.thought)
        .map((part) => part.text ?? "")
        .join("");

      if (text.trim()) return { ok: true, text };
      return { ok: false, error: new GeminiError("empty", "Gemini trả về rỗng.") };
    }
  }
  return { ok: false, error: new GeminiError("bad_request", "Gemini từ chối yêu cầu (400).") };
}

export async function generateGemini(parts: GeminiPart[], options: GenerateOptions = {}): Promise<string> {
  const keys = apiKeys();
  if (keys.length === 0) throw new GeminiError("config", "Chưa có GEMINI_API_KEY.");

  const { task = "grade", temperature = 0.3, schema, timeoutMs = 45_000 } = options;
  const deadline = Date.now() + timeoutMs;
  const url = endpoint(modelFor(task));
  const contents = [{ role: "user", parts: parts.map((part) => wirePart(part)) }];
  const configs = buildConfigs(temperature, schema);

  let lastError = new GeminiError("upstream", "Gemini chưa trả lời.");
  for (const apiKey of keys) {
    const result = await callWithKey(url, apiKey, contents, configs, deadline);
    if (result.ok) return result.text;
    lastError = result.error;
    console.error(`[gemini] ${task} thất bại: ${result.error.code} - ${result.error.message}`);
    if (
      result.error.code === "timeout" ||
      result.error.code === "model_not_found" ||
      result.error.code === "bad_request" ||
      result.error.code === "blocked" ||
      result.error.code === "empty"
    ) {
      break; // đổi key cũng không xử lý được
    }
  }
  throw lastError;
}

/* ---------------- Đọc kết quả ---------------- */

export function readJson<T>(raw: string): T {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const cleaned = (fenced ? fenced[1] : raw).trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const objStart = cleaned.indexOf("{");
    const objEnd = cleaned.lastIndexOf("}");
    if (objStart >= 0 && objEnd > objStart) {
      try {
        return JSON.parse(cleaned.slice(objStart, objEnd + 1)) as T;
      } catch {
        // thử mảng bên dưới
      }
    }
    const arrStart = cleaned.indexOf("[");
    const arrEnd = cleaned.lastIndexOf("]");
    if (arrStart >= 0 && arrEnd > arrStart) {
      try {
        return JSON.parse(cleaned.slice(arrStart, arrEnd + 1)) as T;
      } catch {
        // rơi xuống lỗi bên dưới
      }
    }
    throw new GeminiError("parse", "AI trả về sai định dạng.");
  }
}

export function roundQuarter(score: number, maxScore: number) {
  const max = Number.isFinite(maxScore) ? maxScore : 0;
  const bounded = Math.max(0, Math.min(max, Number.isFinite(score) ? score : 0));
  return Math.round(bounded * 4) / 4;
}
