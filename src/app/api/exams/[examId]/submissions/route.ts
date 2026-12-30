import { NextResponse } from "next/server";
import { UUID_RE } from "@/lib/exam-public";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function readAnswers(raw: unknown) {
  const value = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const part3 = Array.isArray(value.part3)
    ? value.part3.map((item) => {
        if (typeof item === "string") return item;
        if (typeof item === "number" && Number.isFinite(item)) return String(item);
        return "";
      })
    : [];
  const essayAnswers =
    value.essayAnswers && typeof value.essayAnswers === "object"
      ? (value.essayAnswers as Record<string, unknown>)
      : undefined;

  return {
    part1: Array.isArray(value.part1) ? value.part1 : [],
    part2: Array.isArray(value.part2) ? value.part2 : [],
    part3,
    ...(essayAnswers ? { essayAnswers } : {}),
  };
}

export async function GET(_request: Request, { params }: { params: Promise<{ examId: string }> }) {
  const { examId } = await params;
  if (!UUID_RE.test(examId)) return json({ error: "not_found" }, 404);

  try {
    const supabase = await createClient();
    const { data: auth } = await supabase.auth.getUser();
    const user = auth.user;
    if (!user) return json({ error: "unauthorized" }, 401);

    const exam = await supabase
      .from("exams")
      .select("id, class_id, owner_id")
      .eq("id", examId)
      .eq("owner_id", user.id)
      .limit(1);
    const row = exam.data?.[0];
    if (exam.error) {
      console.error("[GET submissions] exam.error:", exam.error);
      return json({ error: "unavailable" }, 500);
    }
    if (!row) return json({ error: "not_found" }, 404);

    const [subs, students] = await Promise.all([
      supabase
        .from("exam_submissions")
        .select(
          "id, student_id, answers, teacher_comment, submitted_at, status, part1_score, part2_score, part3_score, essay_score, total_score, question_grades",
        )
        .eq("exam_id", examId)
        .order("submitted_at", { ascending: true }),
      supabase.from("students").select("id, name").eq("class_id", row.class_id).eq("owner_id", user.id),
    ]);
    if (subs.error || students.error) {
      console.error("[GET submissions] query error:", {
        subsError: subs.error,
        studentsError: students.error,
      });
      return json({ error: "unavailable" }, 500);
    }

    const names = new Map((students.data ?? []).map((student) => [student.id as string, String(student.name ?? "")]));
    const submissions = (subs.data ?? []).map((item) => ({
      id: String(item.id),
      studentId: String(item.student_id),
      studentName: names.get(String(item.student_id)) ?? "",
      submittedAt: item.submitted_at ? String(item.submitted_at) : "",
      answers: readAnswers(item.answers),
      comment: typeof item.teacher_comment === "string" ? item.teacher_comment : "",
      status: typeof item.status === "string" ? item.status : "submitted",
      part1Score: Number(item.part1_score) || 0,
      part2Score: Number(item.part2_score) || 0,
      part3Score: Number(item.part3_score) || 0,
      essayScore:
        item.essay_score === null || item.essay_score === undefined ? null : Number(item.essay_score),
      totalScore: Number(item.total_score) || 0,
      questionGrades: Array.isArray(item.question_grades) ? item.question_grades : [],
    }));

    return json({ submissions });
  } catch (error) {
    console.error("[GET submissions] unexpected error:", error);
    return json({ error: "unavailable" }, 500);
  }
}
