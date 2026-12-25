import { NextResponse } from "next/server";
import { createSignedEssayViewUrls } from "@/lib/exam-api";
import { UUID_RE } from "@/lib/exam-public";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const VIEW_URL_TTL_SECONDS = 600;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

type Params = { params: Promise<{ examId: string; studentId: string }> };

export async function GET(_request: Request, { params }: Params) {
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

    const sub = await supabase
      .from("exam_submissions")
      .select("id, essay_images")
      .eq("exam_id", examId)
      .eq("student_id", studentId)
      .limit(1);
    if (sub.error) return json({ error: "unavailable" }, 500);
    const row = sub.data?.[0];
    if (!row) return json({ error: "not_found" }, 404);

    const signed = await createSignedEssayViewUrls(
      examId,
      studentId,
      row.essay_images,
      VIEW_URL_TTL_SECONDS,
    );
    return json(signed);
  } catch {
    return json({ error: "unavailable" }, 500);
  }
}
