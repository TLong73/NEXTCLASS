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

export async function PATCH(request: Request, { params }: { params: Promise<{ examId: string }> }) {
  const { examId } = await params;
  if (!UUID_RE.test(examId)) return json({ error: "not_found" }, 404);

  let parsed: unknown;
  try {
    parsed = await request.json();
  } catch {
    return json({ error: "invalid_json" }, 400);
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return json({ error: "invalid_body" }, 400);
  }
  const body = parsed as Record<string, unknown>;
  if (typeof body.isOpen !== "boolean") {
    return json({ error: "invalid_is_open" }, 400);
  }

  try {
    const supabase = await createClient();
    const { data: auth } = await supabase.auth.getUser();
    const user = auth.user;
    if (!user) return json({ error: "unauthorized" }, 401);

    const updated = await supabase
      .from("exams")
      .update({ is_open: body.isOpen })
      .eq("id", examId)
      .eq("owner_id", user.id)
      .select("id, is_open")
      .limit(1);
    if (updated.error) return json({ error: "unavailable" }, 500);
    const row = updated.data?.[0];
    if (!row) return json({ error: "not_found" }, 404);

    return json({ ok: true, isOpen: row.is_open === true });
  } catch {
    return json({ error: "unavailable" }, 500);
  }
}
