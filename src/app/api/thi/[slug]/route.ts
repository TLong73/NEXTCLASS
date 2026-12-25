import { NextResponse } from "next/server";
import { loadExamBySlug, publicExamPayload } from "@/lib/exam-api";

export const dynamic = "force-dynamic";

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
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
    const payload = await publicExamPayload(exam);
    return json(payload);
  } catch {
    return json({ error: "unavailable" }, 500);
  }
}
