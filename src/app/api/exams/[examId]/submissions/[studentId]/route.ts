import { NextResponse } from "next/server";
import { deleteStudentEssayFiles } from "@/lib/exam-api";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_BODY_CHARS = 50_000;
const MAX_SCORE = 1_000;
const MAX_COMMENT_LENGTH = 2_000;
const MAX_QUESTION_GRADES = 50;

type QuestionGradePatch = {
  questionId: string;
  score: number;
  maxScore?: number;
  stepFeedback?: string;
};

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function round2(value: number) {
  return Math.round(value * 100) / 100;
}

function toNum(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function parseScore(raw: unknown): number | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  if (raw < 0 || raw > MAX_SCORE) return null;
  return round2(raw);
}

function parseQuestionGrades(raw: unknown): QuestionGradePatch[] | null {
  if (!Array.isArray(raw) || raw.length > MAX_QUESTION_GRADES) return null;
  const result: QuestionGradePatch[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    const rec = item as Record<string, unknown>;
    const questionId = typeof rec.questionId === "string" ? rec.questionId.trim() : "";
    const score = parseScore(rec.score);
    if (!questionId || questionId.length > 100 || score === null) return null;
    const entry: QuestionGradePatch = { questionId, score };
    if (rec.maxScore !== undefined) {
      const maxScore = parseScore(rec.maxScore);
      if (maxScore === null) return null;
      entry.maxScore = maxScore;
    }
    const rawFeedback = rec.stepFeedback ?? rec.feedback;
    if (rawFeedback !== undefined) {
      if (typeof rawFeedback !== "string" || rawFeedback.length > MAX_COMMENT_LENGTH) return null;
      entry.stepFeedback = rawFeedback;
    }
    result.push(entry);
  }
  return result;
}

function hasOwn(obj: Record<string, unknown>, key: string) {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

type Params = { params: Promise<{ examId: string; studentId: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const { examId, studentId } = await params;
  if (!UUID_RE.test(examId) || !UUID_RE.test(studentId)) {
    return json({ error: "not_found" }, 404);
  }

  let rawText = "";
  try {
    rawText = await request.text();
  } catch {
    return json({ error: "invalid_body" }, 400);
  }
  if (rawText.length > MAX_BODY_CHARS) {
    return json({ error: "payload_too_large" }, 413);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return json({ error: "invalid_json" }, 400);
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return json({ error: "invalid_body" }, 400);
  }

  const body = parsed as Record<string, unknown>;
  const patch: Record<string, unknown> = {};
  let touchedPartScore = false;
  let essayProvided = false;

  if (hasOwn(body, "part1Score")) {
    const score = parseScore(body.part1Score);
    if (score === null) return json({ error: "invalid_part1_score" }, 400);
    patch.part1_score = score;
    touchedPartScore = true;
  }
  if (hasOwn(body, "part2Score")) {
    const score = parseScore(body.part2Score);
    if (score === null) return json({ error: "invalid_part2_score" }, 400);
    patch.part2_score = score;
    touchedPartScore = true;
  }
  if (hasOwn(body, "part3Score")) {
    const score = parseScore(body.part3Score);
    if (score === null) return json({ error: "invalid_part3_score" }, 400);
    patch.part3_score = score;
    touchedPartScore = true;
  }
  if (hasOwn(body, "essayScore")) {
    if (body.essayScore === null) {
      patch.essay_score = null;
    } else {
      const score = parseScore(body.essayScore);
      if (score === null) return json({ error: "invalid_essay_score" }, 400);
      patch.essay_score = score;
    }
    essayProvided = true;
    touchedPartScore = true;
  }
  if (hasOwn(body, "totalScore")) {
    const score = parseScore(body.totalScore);
    if (score === null) return json({ error: "invalid_total_score" }, 400);
    patch.total_score = score;
  }
  if (hasOwn(body, "comment")) {
    if (typeof body.comment !== "string" || body.comment.length > MAX_COMMENT_LENGTH) {
      return json({ error: "invalid_comment" }, 400);
    }
    patch.teacher_comment = body.comment.trim();
  }
  if (hasOwn(body, "questionGrades")) {
    const grades = parseQuestionGrades(body.questionGrades);
    if (grades === null) return json({ error: "invalid_question_grades" }, 400);
    patch.question_grades = grades;
  }
  if (essayProvided || hasOwn(body, "questionGrades")) {
    patch.status = "reviewed";
  }

  if (Object.keys(patch).length === 0) {
    return json({ error: "empty_patch" }, 400);
  }

  try {
    const supabase = await createClient();
    const { data: auth } = await supabase.auth.getUser();
    const user = auth.user;
    if (!user) return json({ error: "unauthorized" }, 401);

    const exam = await supabase
      .from("exams")
      .select("id, owner_id")
      .eq("id", examId)
      .eq("owner_id", user.id)
      .limit(1);
    if (exam.error) return json({ error: "unavailable" }, 500);
    if (!exam.data?.[0]) return json({ error: "not_found" }, 404);

    const existingRes = await supabase
      .from("exam_submissions")
      .select("id, part1_score, part2_score, part3_score, essay_score, total_score")
      .eq("exam_id", examId)
      .eq("student_id", studentId)
      .limit(1);
    if (existingRes.error) return json({ error: "unavailable" }, 500);
    const existing = existingRes.data?.[0];
    if (!existing) return json({ error: "not_found" }, 404);

    if (touchedPartScore && !hasOwn(patch, "total_score")) {
      const p1 = hasOwn(patch, "part1_score") ? toNum(patch.part1_score) : toNum(existing.part1_score);
      const p2 = hasOwn(patch, "part2_score") ? toNum(patch.part2_score) : toNum(existing.part2_score);
      const p3 = hasOwn(patch, "part3_score") ? toNum(patch.part3_score) : toNum(existing.part3_score);
      const ess = essayProvided
        ? patch.essay_score === null
          ? 0
          : toNum(patch.essay_score)
        : existing.essay_score === null || existing.essay_score === undefined
          ? 0
          : toNum(existing.essay_score);
      patch.total_score = round2(p1 + p2 + p3 + ess);
    }

    const updated = await supabase
      .from("exam_submissions")
      .update(patch)
      .eq("exam_id", examId)
      .eq("student_id", studentId)
      .select("id, student_id, part1_score, part2_score, part3_score, essay_score, total_score, teacher_comment, status, submitted_at")
      .limit(1);
    if (updated.error) return json({ error: "unavailable" }, 500);
    const row = updated.data?.[0];
    if (!row) return json({ error: "not_found" }, 404);

    return json({
      ok: true,
      submission: {
        id: String(row.id),
        studentId: String(row.student_id),
        part1Score: toNum(row.part1_score),
        part2Score: toNum(row.part2_score),
        part3Score: toNum(row.part3_score),
        essayScore:
          row.essay_score === null || row.essay_score === undefined ? null : toNum(row.essay_score),
        totalScore: toNum(row.total_score),
        comment: typeof row.teacher_comment === "string" ? row.teacher_comment : "",
        status: typeof row.status === "string" ? row.status : "submitted",
        submittedAt: row.submitted_at ? String(row.submitted_at) : "",
      },
    });
  } catch {
    return json({ error: "unavailable" }, 500);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const { examId, studentId } = await params;
  if (!UUID_RE.test(examId) || !UUID_RE.test(studentId)) {
    return json({ error: "not_found" }, 404);
  }

  try {
    const supabase = await createClient();
    const { data: auth } = await supabase.auth.getUser();
    const user = auth.user;
    if (!user) return json({ error: "unauthorized" }, 401);

    const exam = await supabase
      .from("exams")
      .select("id, owner_id")
      .eq("id", examId)
      .eq("owner_id", user.id)
      .limit(1);
    if (exam.error) return json({ error: "unavailable" }, 500);
    if (!exam.data?.[0]) return json({ error: "not_found" }, 404);

    const cleaned = await deleteStudentEssayFiles(examId, studentId);
    if (!cleaned.ok) return json({ error: "unavailable" }, 500);

    const deleted = await supabase
      .from("exam_submissions")
      .delete()
      .eq("exam_id", examId)
      .eq("student_id", studentId)
      .select("id");
    if (deleted.error) return json({ error: "unavailable" }, 500);
    if (!deleted.data || deleted.data.length === 0) {
      return json({ error: "not_found" }, 404);
    }

    return json({ ok: true });
  } catch {
    return json({ error: "unavailable" }, 500);
  }
}
