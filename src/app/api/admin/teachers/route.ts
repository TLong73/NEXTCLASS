import { NextResponse } from "next/server";
import { listTeachers } from "@/lib/auth/tenant-rows";
import { requireAdmin } from "@/lib/auth/require-admin";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.response;
  try {
    const teachers = await listTeachers(createAdminClient());
    return NextResponse.json({ teachers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const denied = /permission denied/i.test(message);
    return NextResponse.json(
      {
        error: denied
          ? "Chưa đọc được danh sách. Cấp quyền GRANT cho bảng tenants, classes và students trong Supabase."
          : "Chưa đọc được danh sách giáo viên.",
      },
      { status: 500 },
    );
  }
}
