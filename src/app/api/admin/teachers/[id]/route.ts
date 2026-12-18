import { NextResponse } from "next/server";
import { applyPlanAction, listTeachers, mapTeacher } from "@/lib/auth/tenant-rows";
import { requireAdmin } from "@/lib/auth/require-admin";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.response;
  const { id } = await context.params;
  let action = "";
  try {
    const body = (await request.json()) as { action?: string };
    action = body.action ?? "";
  } catch {
    return NextResponse.json({ error: "Thiếu thao tác." }, { status: 400 });
  }

  try {
    const admin = createAdminClient();
    const result = await applyPlanAction(admin, id, action);
    if ("error" in result && result.error) return NextResponse.json({ error: result.error }, { status: 400 });
    if (!result.row) return NextResponse.json({ error: "Chưa cập nhật được gói." }, { status: 500 });
    const teachers = await listTeachers(admin);
    const teacher = teachers.find((item) => item.id === id) ?? mapTeacher(result.row, "", 0, 0);
    return NextResponse.json({ teacher });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const constraint = /check|plan_tier/i.test(message);
    return NextResponse.json(
      {
        error: constraint
          ? "Bảng tenants chưa nhận gói plus_yearly. Chạy phần cuối supabase/schema.sql trên Supabase rồi thử lại."
          : "Chưa cập nhật được gói.",
      },
      { status: 500 },
    );
  }
}
