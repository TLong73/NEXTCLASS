import { getSupabase } from "@/lib/supabaseClient";

const SESSION_KEY = "nextclass-session";
const ROOM_KEY = "nextclass-workspace-v2";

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

/** Fallback OAuth (ưu tiên dùng GoogleSignInButton với signInWithIdToken để ẩn domain .supabase.co). */
export async function signInWithGoogle() {
  const supabase = getSupabase();
  if (!supabase) {
    window.location.assign("/login");
    return;
  }
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${window.location.origin}/auth/callback`,
      queryParams: {
        prompt: "select_account",
      },
      skipBrowserRedirect: true,
    },
  });
  if (error) {
    console.error("Google sign-in error:", error.message);
    return;
  }
  if (data?.url) window.location.assign(data.url);
}

export async function signOutAccount() {
  try {
    (
      window as Window & {
        google?: { accounts?: { id?: { disableAutoSelect?: () => void } } };
      }
    ).google?.accounts?.id?.disableAutoSelect?.();
  } catch {
    // ignore GIS cleanup error
  }

  const supabase = getSupabase();
  if (supabase) {
    const { error } = await supabase.auth.signOut();
    if (error) {
      await supabase.auth.signOut({ scope: "local" });
    }
  }

  window.localStorage.removeItem(SESSION_KEY);
  try {
    const raw = window.localStorage.getItem(ROOM_KEY);
    if (raw) {
      const room = JSON.parse(raw) as Record<string, unknown>;
      if (room && typeof room === "object" && "profile" in room) {
        delete room.profile;
        window.localStorage.setItem(ROOM_KEY, JSON.stringify(room));
      }
    }
  } catch {
    // ignore corrupt localStorage JSON
  }
  document.cookie = "nc_signup=; Path=/; Max-Age=0; SameSite=Lax";
}