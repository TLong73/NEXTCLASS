import { NextResponse } from "next/server";
import {
  THI_BODY_LIMIT,
  answersMatchExam,
  findSubmission,
  gradeSubmission,
  insertSubmission,
  loadClassStudents,
  loadExamBySlug,
  parseSubmitBody,
  publicGrade,
  validateEssayImages,
} from "@/lib/exam-api";
import { examStatus } from "@/lib/exam-public";

export const dynamic = "force-dynamic";

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const declared = Number(request.headers.get("content-length") || "0");
  if (Number.isFinite(declared) && declared > THI_BODY_LIMIT) {
    return json({ error: "too_large" }, 413);
  }

  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > THI_BODY_LIMIT) {
    return json({ error: "too_large" }, 413);
  }

  const { slug } = await params;
  let decoded = slug;
  try {
    decoded = decodeURIComponent(slug);
  } catch {
    decoded = slug;
  }

  try {
    const exam = await loadExamBySlug(decoded);
    if (!exam) return json({ error: "not_found" }, 404);
    if (examStatus(exam) !== "open") return json({ error: "not_open" }, 403);

    const parsed = parseSubmitBody(raw);
    if (!parsed.ok) return json({ error: "invalid_body" }, 400);
    if (!answersMatchExam(exam, parsed.body)) return json({ error: "invalid_body" }, 400);

    const students = await loadClassStudents(exam.class_id);
    const student = students.find((item) => item.id === parsed.body.studentId);
    if (!student || student.class_id !== exam.class_id) {
      return json({ error: "wrong_student" }, 400);
    }

    const existing = await findSubmission(exam.id, student.id);
    if (existing.error) return json({ error: "save_failed" }, 500);
    if (existing.row) {
      return json(
        { error: "already_submitted", submittedAt: existing.row.submitted_at ?? null },
        409,
      );
    }

    const checkedImages = await validateEssayImages(exam, student.id, parsed.body.essayImages);
    if (!checkedImages.ok) {
      if (checkedImages.error === "unavailable") return json({ error: "save_failed" }, 500);
      return json({ error: checkedImages.error }, 400);
    }

    const grade = gradeSubmission(exam, parsed.body);
    const saved = await insertSubmission({
      examId: exam.id,
      studentId: student.id,
      answers: parsed.body.answers,
      essayImages: checkedImages.essayImages,
      grade,
    });

    if (saved.error) {
      const code = (saved.error as { code?: string }).code;
      if (code === "23505") {
        const again = await findSubmission(exam.id, student.id);
        return json(
          { error: "already_submitted", submittedAt: again.row?.submitted_at ?? null },
          409,
        );
      }
      return json({ error: "save_failed" }, 500);
    }

    return json({
      ok: true,
      submittedAt: saved.data?.submitted_at ?? new Date().toISOString(),
      result: publicGrade(grade, exam.reveal_answers === true),
    });
  } catch {
    return json({ error: "save_failed" }, 500);
  }
}
