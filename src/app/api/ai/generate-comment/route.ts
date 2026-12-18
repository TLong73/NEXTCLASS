import { NextResponse } from "next/server";
import { assertCanUseAi } from "@/lib/auth/ai-access";
import { cleanText, formatNum, isOkComment, limitList, limitText } from "@/lib/ai-text";
import {
  generateGemini,
  publicMessage,
  readJson,
  remoteFilePart,
  type GeminiPart,
  type GeminiSchema,
} from "@/lib/gemini";

export const maxDuration = 60;

type PartScore = {
  title?: string;
  score?: number;
  maxScore?: number;
  note?: string;
};

type Body = {
  // studentName và className vẫn được nhận để không làm hỏng giao diện cũ, nhưng KHÔNG gửi sang AI.
  studentName?: string;
  className?: string;
  examTitle?: string;
  totalScore?: number;
  maxScore?: number;
  rank?: number | null;
  totalRanked?: number;
  parts?: PartScore[];
  essayComment?: string;
  rewrite?: boolean;
  /** Cách cũ: gửi file đề cho AI đọc. Tốn kém nếu gọi cho từng học sinh. */
  examFileUrl?: string;
  /** Cách mới: chủ đề các câu mất điểm do giáo viên xác nhận (ưu tiên hơn file đề). */
  missedTopics?: string[];
  missed?: string[];
  /** "Thầy" hoặc "Cô". Không rõ thì AI không dùng đại từ xưng hô. */
  teacherTitle?: string;
};

const COMMENT_SCHEMA: GeminiSchema = {
  type: "OBJECT",
  properties: { comment: { type: "STRING" } },
  required: ["comment"],
};

function finiteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export async function POST(request: Request) {
  const gate = await assertCanUseAi();
  if (!gate.ok) return NextResponse.json({ error: gate.error }, { status: gate.status });

  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ error: "Thiếu điểm để viết nhận xét." }, { status: 400 });
  }

  const teacherTitle = body.teacherTitle === "Cô" ? "Cô" : body.teacherTitle === "Thầy" ? "Thầy" : "";
  const examTitle = limitText(body.examTitle, 120);
  const essayComment = limitText(body.essayComment, 800);
  const topics = limitList(body.missedTopics, 12, 80);
  const missedList = limitList(body.missed, 200, 40);

  // Chỉ tải file đề khi chưa có chủ đề do giáo viên xác nhận.
  let attachedFile: GeminiPart | null = null;
  const examFileUrl = limitText(body.examFileUrl, 2000);
  if (topics.length === 0 && examFileUrl) {
    try {
      attachedFile = (await remoteFilePart(examFileUrl)) ?? null;
    } catch {
      attachedFile = null;
    }
  }

  const validParts = (Array.isArray(body.parts) ? body.parts : []).slice(0, 8);
  const partsMaxSum = validParts.reduce((sum, part) => {
    const m = finiteNumber(part?.maxScore);
    return sum + (m !== null && m > 0 ? m : 0);
  }, 0);

  const bodyMax = finiteNumber(body.maxScore);
  const maxTotal = bodyMax !== null && bodyMax > 0 ? bodyMax : partsMaxSum > 0 ? partsMaxSum : 10;
  const rawTotal = finiteNumber(body.totalScore);

  const partLines = validParts
    .map((part) => {
      const title = limitText(part?.title, 60) || "Phần";
      const score = finiteNumber(part?.score);
      const max = finiteNumber(part?.maxScore);
      const note = limitText(part?.note, 120);
      return `- ${title}: ${score !== null ? formatNum(score) : "0"}/${max !== null ? formatNum(max) : "0"}${note ? ` (${note})` : ""}`;
    })
    .join("\n");

  const rank = finiteNumber(body.rank);
  const totalRanked = finiteNumber(body.totalRanked);
  const rankLine =
    rank !== null && rank > 0
      ? totalRanked !== null && totalRanked > 0
        ? `Xếp hạng: ${rank}/${totalRanked} học sinh`
        : `Xếp hạng: ${rank}`
      : "Chưa xếp hạng";

  const missedLine = missedList.length
    ? `Câu/ý mất điểm (${missedList.length}): ${missedList.slice(0, 16).join(", ")}${
        missedList.length > 16 ? ` và ${missedList.length - 16} câu khác` : ""
      }`
    : "";

  const addressRule = teacherTitle
    ? `- Giáo viên xưng là "${teacherTitle}". Khi cần xưng hô, dùng "${teacherTitle}", ví dụ: "${teacherTitle} đề nghị em ôn lại...". Gọi học sinh là "em".`
    : '- Không dùng đại từ xưng hô ngôi thứ nhất (không viết "thầy", "cô", "tôi"). Gọi học sinh là "em" hoặc dùng câu không chủ ngữ.';

  const contentRule =
    topics.length > 0
      ? "- Phần cần ôn: chỉ dùng đúng các chủ đề giáo viên đã xác nhận bên dưới, không thêm chủ đề khác."
      : attachedFile
        ? "- Có đính kèm file đề: đọc nội dung đề rồi đối chiếu câu mất điểm để chỉ đúng phần kiến thức cần ôn. Không giải đề, không chép đề vào nhận xét."
        : '- Không có thông tin về nội dung từng câu: chỉ nói chung là ôn lại các câu đã sai dựa trên số câu mất điểm. Tuyệt đối không đoán tên bài học hay nội dung kiến thức.';

  function buildPrompt(retryNote: string): string {
    return [
      "Bạn là giáo viên dạy thêm tại Việt Nam, viết phần nhận xét ngắn trên Phiếu báo kết quả gửi phụ huynh qua Zalo.",
      "Quy tắc bắt buộc:",
      "- Viết 2-3 câu tiếng Việt, tổng cộng tối đa 280 ký tự. Lịch sự, rõ ràng, dễ hiểu với phụ huynh. Câu đầu nói phần làm tốt, các câu sau nói phần cần ôn và một việc cụ thể nên làm.",
      "- Không viết lời chào hay lời kết (không dùng 'Kính gửi', 'Chào phụ huynh', 'Trân trọng').",
      "- Không dùng markdown, không dùng emoji, không khen sáo rỗng.",
      "- Không nhắc lại số điểm hay thứ hạng vì phiếu đã hiển thị. Không so sánh với học sinh khác.",
      "- Không nhận xét về thái độ, sự chăm chỉ, năng lực hay tính cách của học sinh, vì bạn chỉ có điểm số.",
      "- Đánh giá sát tỷ lệ điểm trên tổng điểm thực tế của bài, không tự mặc định thang 10.",
      addressRule,
      contentRule,
      '- Tuyệt đối không dùng các từ: "thông minh", "tối ưu", "tối ưu hóa", "tự động", "tự động hóa", "1 chạm", "xuất sắc vượt trội", "tiềm năng".',
      essayComment
        ? "- Tích hợp ý cụ thể từ nhận xét đang có của giáo viên một cách tự nhiên, không chép nguyên văn."
        : "",
      body.rewrite ? "- Viết lại bằng cách diễn đạt khác, vẫn giữ nguyên số liệu đúng." : "",
      retryNote,
      'Chỉ trả về JSON hợp lệ: {"comment":""}',
      "",
      `Bài kiểm tra: ${examTitle || "(không rõ)"}`,
      rawTotal !== null
        ? `Tổng điểm (để bạn hiểu mức độ, không nhắc lại): ${formatNum(rawTotal)}/${formatNum(maxTotal)}`
        : `Thang điểm đề: ${formatNum(maxTotal)}`,
      `${rankLine} (chỉ để bạn hiểu mức độ, không nhắc lại)`,
      partLines ? `Chi tiết từng phần:\n${partLines}` : "Chưa có điểm từng phần.",
      missedLine,
      topics.length > 0 ? `Chủ đề các câu mất điểm (giáo viên xác nhận): ${topics.join("; ")}` : "",
      essayComment ? `Nhận xét đang có: ${essayComment}` : "",
    ]
      .filter(Boolean)
      .join("\n");
  }

  let lastError: unknown = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const retryNote =
      attempt === 0
        ? ""
        : "Bản trước vi phạm quy tắc (quá dài, quá ngắn hoặc có từ bị cấm). Hãy viết lại ngắn gọn, đúng quy tắc.";
    const parts: GeminiPart[] = [{ text: buildPrompt(retryNote) }];
    if (attachedFile) parts.push(attachedFile);

    try {
      const raw = await generateGemini(parts, {
        task: "comment",
        temperature: body.rewrite ? 0.7 : 0.5,
        schema: COMMENT_SCHEMA,
        timeoutMs: 30_000,
      });
      const comment = cleanText(readJson<{ comment?: string }>(raw).comment);
      if (isOkComment(comment)) {
        return NextResponse.json({ comment, usedExamFile: Boolean(attachedFile) });
      }
    } catch (error) {
      lastError = error;
      console.error("[exam-comment] thất bại:", error);
      break; // lỗi kết nối hoặc hạn mức: thử lại ngay cũng không khác
    }
  }

  return NextResponse.json(
    { error: publicMessage(lastError, "Chưa viết được nhận xét, thầy cô thử lại hoặc tự nhập.") },
    { status: 502 },
  );
}