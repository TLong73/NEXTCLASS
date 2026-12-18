import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminConsole } from "@/components/admin/AdminConsole";
import { isAdminEmail } from "@/lib/auth/admin";
import { listTeachers, type TeacherRow } from "@/lib/auth/tenant-rows";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Quản trị",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user || !isAdminEmail(data.user.email)) notFound();
  let teachers: TeacherRow[] = [];
  try {
    teachers = await listTeachers(createAdminClient());
  } catch {
    teachers = [];
  }
  return <AdminConsole initial={teachers} />;
}
