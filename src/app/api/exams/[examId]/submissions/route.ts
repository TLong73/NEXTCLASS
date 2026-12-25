import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function readAnswers(raw: unknown) {
  const value = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    part1: Array.isArray(value.part1) ? value.part1 : [],
    part2: Array.isArray(value.part2) ? value.part2 : [],
    part3: Array.isArray(value.part3) ? value.part3 : [],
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
    if (exam.error) return json({ error: "unavailable" }, 500);
    if (!row) return json({ error: "not_found" }, 404);

    const [subs, students] = await Promise.all([
      supabase
        .from("exam_submissions")
        .select("id, student_id, answers, teacher_comment, submitted_at, status")
        .eq("exam_id", examId),
      supabase.from("students").select("id, name").eq("class_id", row.class_id).eq("owner_id", user.id),
    ]);
    if (subs.error || students.error) return json({ error: "unavailable" }, 500);

    const names = new Map((students.data ?? []).map((student) => [student.id as string, String(student.name ?? "")]));
    const submissions = (subs.data ?? []).map((item) => ({
      id: String(item.id),
      studentId: String(item.student_id),
      studentName: names.get(String(item.student_id)) ?? "",
      submittedAt: item.submitted_at ? String(item.submitted_at) : "",
      answers: readAnswers(item.answers),
      comment: typeof item.teacher_comment === "string" ? item.teacher_comment : "",
      status: typeof item.status === "string" ? item.status : "submitted",
    }));

    return json({ submissions });
  } catch {
    return json({ error: "unavailable" }, 500);
  }
}
