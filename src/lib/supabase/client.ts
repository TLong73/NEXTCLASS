import { createBrowserClient } from "@supabase/ssr";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase/env";

export function createClient() {
  const url = supabaseUrl();
  const key = supabaseAnonKey();
  if (!url || !key) {
    throw new Error("Chưa có NEXT_PUBLIC_SUPABASE_URL hoặc khóa anon/publishable.");
  }
  return createBrowserClient(url, key);
}
