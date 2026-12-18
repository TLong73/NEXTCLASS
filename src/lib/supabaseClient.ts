import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase/env";

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  if (client) return client;
  if (typeof window === "undefined") return null;
  if (!supabaseUrl() || !supabaseAnonKey()) return null;
  client = createClient();
  return client;
}
