import { NextResponse } from "next/server";
import {
  ESSAY_UPLOAD_BODY_LIMIT,
  createEssayUploadUrls,
  findSubmission,
  listStudentEssayFiles,
  loadClassStudents,
  loadExamBySlug,
  parseUploadUrlBody,
} from "@/lib/exam-api";
import {
  ESSAY_MAX_UPLOAD_FILES_PER_EXAM,
  ESSAY_MAX_UPLOAD_FILES_PER_QUESTION,
  ESSAY_UPLOAD_MAX_BYTES,
  examStatus,
  isValidEssayFileName,
  readPublicEssay,
} from "@/lib/exam-public";

export const dynamic = "force-dynamic";

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const declared = Number(request.headers.get("content-length") || "0");
  if (Number.isFinite(declared) && declared > ESSAY_UPLOAD_BODY_LIMIT) {
    return json({ error: "too_large" }, 413);
  }

  let raw = "";
  try {
    raw = await request.text();
  } catch {
    return json({ error: "invalid_body" }, 400);
  }
  if (Buffer.byteLength(raw, "utf8") > ESSAY_UPLOAD_BODY_LIMIT) {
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

    const parsed = parseUploadUrlBody(raw);
    if (!parsed.ok) return json({ error: "invalid_body" }, 400);

    const { studentId, questionId, count, contentType } = parsed.body;
    const essayItems = readPublicEssay(exam.essay);
    if (!essayItems.some((item) => item.id === questionId)) {
      return json({ error: "invalid_question" }, 400);
    }

    const students = await loadClassStudents(exam.class_id);
    const student = students.find((item) => item.id === studentId);
    if (!student || student.class_id !== exam.class_id) {
      return json({ error: "wrong_student" }, 400);
    }

    const existing = await findSubmission(exam.id, student.id);
    if (existing.error) return json({ error: "unavailable" }, 500);
    if (existing.row) {
      return json(
        { error: "already_submitted", submittedAt: existing.row.submitted_at ?? null },
        409,
      );
    }

    const listed = await listStudentEssayFiles(exam.id, student.id);
    if (!listed.ok) return json({ error: "unavailable" }, 500);

    const existingForExam = listed.names.filter((name) => !name.startsWith(".")).length;
    const existingForQuestion = listed.names.filter((name) =>
      isValidEssayFileName(name, questionId),
    ).length;

    if (
      existingForQuestion + count > ESSAY_MAX_UPLOAD_FILES_PER_QUESTION ||
      existingForExam + count > ESSAY_MAX_UPLOAD_FILES_PER_EXAM
    ) {
      return json({ error: "too_many_images" }, 400);
    }

    const created = await createEssayUploadUrls({
      examId: exam.id,
      studentId: student.id,
      questionId,
      count,
      contentType,
      existingNames: listed.names,
    });
    if (!created.ok) return json({ error: "unavailable" }, 500);

    return json({
      files: created.files,
      contentType,
      maxBytes: ESSAY_UPLOAD_MAX_BYTES,
    });
  } catch {
    return json({ error: "unavailable" }, 500);
  }
}
