import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function POST() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });

  try {
    const admin = createAdminClient();
    const listed = await admin.storage.listBuckets();
    const exists = listed.data?.some((bucket) => bucket.name === "exam-files");
    if (!exists) {
      const created = await admin.storage.createBucket("exam-files", {
        public: true,
        fileSizeLimit: 10 * 1024 * 1024,
        allowedMimeTypes: ["application/pdf", "image/jpeg", "image/png", "image/webp"],
      });
      if (created.error) {
        console.error("exam bucket create", created.error.message);
        return NextResponse.json({ error: "Chưa tạo được kho file đề." }, { status: 500 });
      }
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Chưa tạo được kho file đề." }, { status: 500 });
  }
}
