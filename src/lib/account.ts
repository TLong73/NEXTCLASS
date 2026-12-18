import { getSupabase } from "@/lib/supabaseClient";

export type GoogleAccount = {
  name: string;
  email: string;
  avatarUrl: string;
};

export async function readGoogleAccount(): Promise<GoogleAccount | null> {
  const supabase = getSupabase();
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return null;
  const meta = (user.user_metadata ?? {}) as Record<string, string | undefined>;
  const name = (meta.full_name || meta.name || "").trim();
  if (!name) return null;
  return {
    name,
    email: user.email || "",
    avatarUrl: meta.avatar_url || meta.picture || "",
  };
}

export async function signInWithGoogle() {
  const supabase = getSupabase();
  if (!supabase) {
    window.location.assign("/login");
    return;
  }
  const { data } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${window.location.origin}/auth/callback` },
  });
  if (data?.url) window.location.assign(data.url);
}

export async function signOutAccount() {
  const supabase = getSupabase();
  await supabase?.auth.signOut();
  window.localStorage.removeItem("nextclass-session");
}
