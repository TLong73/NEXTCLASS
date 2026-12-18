"use client";

import { getSupabase } from "@/lib/supabaseClient";

const MAX_BYTES = 10 * 1024 * 1024;

export type ExamFileType = "pdf" | "image";

export function examFileKind(file: File): ExamFileType | null {
  const name = file.name.toLowerCase();
  if (file.type === "application/pdf" || name.endsWith(".pdf")) return "pdf";
  if (file.type === "image/jpeg" || name.endsWith(".jpg") || name.endsWith(".jpeg")) return "image";
  if (file.type === "image/png" || name.endsWith(".png")) return "image";
  if (file.type === "image/webp" || name.endsWith(".webp")) return "image";
  return null;
}

function extension(file: File, kind: ExamFileType) {
  const name = file.name.toLowerCase();
  if (kind === "pdf") return "pdf";
  if (name.endsWith(".png")) return "png";
  if (name.endsWith(".webp")) return "webp";
  return "jpg";
}

export async function uploadExamFile(file: File, slug: string) {
  const kind = examFileKind(file);
  if (!kind) return { error: "Chỉ nhận PDF hoặc ảnh JPG, PNG, WEBP." as const };
  if (file.size > MAX_BYTES) return { error: "File đề tối đa 10MB." as const };

  const supabase = getSupabase();
  if (!supabase) return { error: "Đăng nhập lại rồi đính kèm file đề." as const };
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return { error: "Đăng nhập lại rồi đính kèm file đề." as const };

  const { data: tenants, error } = await supabase.from("tenants").select("id").eq("owner_id", userData.user.id).limit(1);
  const tenantId = (tenants?.[0] as { id?: string } | undefined)?.id;
  if (error || !tenantId) return { error: "Chưa thấy hồ sơ lớp để lưu file đề." as const };

  await fetch("/api/exams/bucket", { method: "POST" }).catch(() => undefined);

  const path = `${tenantId}/${slug}-${Date.now()}.${extension(file, kind)}`;
  const uploaded = await supabase.storage.from("exam-files").upload(path, file, {
    contentType: file.type || (kind === "pdf" ? "application/pdf" : "image/jpeg"),
    upsert: false,
  });
  if (uploaded.error) return { error: "Chưa tải được file đề. Kiểm tra kho exam-files trên Supabase." as const };

  const { data } = supabase.storage.from("exam-files").getPublicUrl(path);
  return { url: data.publicUrl, name: file.name, type: kind };
}
