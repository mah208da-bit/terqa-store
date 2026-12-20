import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** Sends non-admins away. Returns a server client for admin pages. */
export async function requireAdmin(lang: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/${lang}/login`);

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_admin")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile?.is_admin) redirect(`/${lang}/account`);

  return { supabase, user };
}
