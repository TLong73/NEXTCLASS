import { redirect } from "next/navigation";

export default async function SubmitPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  redirect(`/thi/${slug}`);
}
