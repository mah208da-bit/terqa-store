import type { SupabaseClient } from "@supabase/supabase-js";

export async function getSettings(supabase: SupabaseClient): Promise<Record<string, string>> {
  const { data } = await supabase.from("store_settings").select("key, value");
  const out: Record<string, string> = {};
  for (const r of data ?? []) out[r.key as string] = (r.value as string) ?? "";
  return out;
}
