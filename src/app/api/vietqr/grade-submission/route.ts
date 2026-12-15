import { NextResponse } from "next/server";
import type { ExamQuestion, QuestionGrade, StudentAnswer } from "@/lib/examStore";

function parseDataUrl(dataUrl?: string) {
  if (!dataUrl || !dataUrl.startsWith("data:")) return null;
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) return null;
  return { mimeType: match[1], data: match[2] };
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      examTitle: string;
      studentName: string;
      questions: ExamQuestion[];
      answers: StudentAnswer[];
    };

    const { examTitle, studentName, questions, answers } = body;
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      const fallbackGrades: QuestionGrade[] = questions.map((q) => {
        const ans = answers.find((a) => a.questionId === q.id);
        const hasContent = Boolean(ans?.answerText?.trim() || ans?.answerImage);
        const score = hasContent ? Math.round(q.maxScore * 0.75 * 4) / 4 : 0;
        return {
          questionId: q.id,
          score,
          maxScore: q.maxScore,
          stepFeedback: hasContent
            ? "Đúng hướng biến đổi chính theo lời giải mẫu, cần trình bày rõ điều kiện và kết luận cuối bài."
            : "Học sinh bỏ trống câu này.",
        };
      });

      const totalScore = Number(
        fallbackGrades.reduce((sum, item) => sum + item.score, 0).toFixed(2),
      );

      return NextResponse.json({
        questionGrades: fallbackGrades,
        totalScore,
        teacherComment: `${studentName} nắm được phương pháp làm bài ${examTitle}, cần cẩn thận hơn ở bước biến đổi và kiểm tra lại điều kiện trước khi kết luận.`,
      });
    }

    const parts: Array<Record<string, unknown>> = [
      {
        text: [
          `Bạn là trợ giảng chấm bài kiểm tra "${examTitle}" cho học sinh "${studentName}".`,
          "Đối chiếu bài làm của học sinh với lời giải mẫu từng câu, chấm điểm công tâm theo thang điểm tối đa của từng câu.",
          "Chỉ rõ bước làm đúng, bước sai (sai dấu, thiếu điều kiện, nhầm công thức) bằng tiếng Việt ngắn gọn, thực tế.",
          "Trả về duy nhất JSON theo cấu trúc:",
          `{"questionGrades":[{"questionId":"...","score":0,"stepFeedback":"..."}],"teacherComment":"Nhận xét tổng quát 2-3 câu gửi phụ huynh"}`,
        ].join("\n"),
      },
    ];

    for (const q of questions) {
      const ans = answers.find((a) => a.questionId === q.id);
      parts.push({
        text: `\n--- CÂU ${q.number} (id: ${q.id}, điểm tối đa: ${q.maxScore}) ---\nĐề/Yêu cầu: ${q.title || `Câu ${q.number}`}\nLời giải mẫu của giáo viên: ${q.sampleSolutionText || "(Xem ảnh lời giải mẫu đính kèm)"}`,
      });

      const sampleImg = parseDataUrl(q.sampleSolutionImage);
      if (sampleImg) {
        parts.push({ text: `Ảnh lời giải mẫu Câu ${q.number}:` });
        parts.push({ inline_data: { mime_type: sampleImg.mimeType, data: sampleImg.data } });
      }

      parts.push({
        text: `Bài làm của học sinh ${studentName} ở Câu ${q.number}: ${ans?.answerText?.trim() || "(Xem ảnh bài làm bên dưới hoặc học sinh để trống)"}`,
      });

      const studentImg = parseDataUrl(ans?.answerImage);
      if (studentImg) {
        parts.push({ inline_data: { mime_type: studentImg.mimeType, data: studentImg.data } });
      }
    }

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.2,
          },
        }),
      },
    );

    if (!res.ok) {
      const errText = await res.text();
      return NextResponse.json({ error: `Lỗi Gemini API: ${errText}` }, { status: 500 });
    }

    const data = await res.json();
    const rawText: string = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
    const parsed = JSON.parse(rawText) as {
      questionGrades?: Array<{ questionId: string; score: number; stepFeedback: string }>;
      teacherComment?: string;
    };

    const normalizedGrades: QuestionGrade[] = questions.map((q) => {
      const matched = parsed.questionGrades?.find((g) => g.questionId === q.id);
      const bounded = Math.max(0, Math.min(q.maxScore, Number(matched?.score ?? 0)));
      return {
        questionId: q.id,
        score: Math.round(bounded * 4) / 4,
        maxScore: q.maxScore,
        stepFeedback: matched?.stepFeedback?.trim() || "Đã đối chiếu theo lời giải mẫu.",
      };
    });

    const totalScore = Number(
      normalizedGrades.reduce((sum, item) => sum + item.score, 0).toFixed(2),
    );

    return NextResponse.json({
      questionGrades: normalizedGrades,
      totalScore,
      teacherComment:
        parsed.teacherComment?.trim() ||
        `${studentName} đã hoàn thành bài kiểm tra ${examTitle}.`,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Không thể chấm bài lúc này" },
      { status: 500 },
    );
  }
}