import { redirect } from "next/navigation";

export default async function LegacyLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string | string[] }>;
}) {
  const params = await searchParams;
  const mode = params.mode === "register" ? "?mode=register" : "";
  redirect(`/login${mode}`);
}
