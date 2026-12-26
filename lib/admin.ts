import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** Owner-only gate for managing the team and global administration. */
export async function requireAdmin(lang: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/${lang}/login`);

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_admin")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.is_admin) return { supabase, user };
  const { data: canManageOrders } = await supabase.rpc("can_manage_orders");
  if (canManageOrders) redirect(`/${lang}/admin/orders`);
  redirect(`/${lang}/account`);
}

/** Server-side permission gate for an individual admin module. */
export async function requirePermission(lang: string, permission: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/${lang}/login`);

  const { data: allowed, error } = await supabase.rpc("has_admin_permission", {
    p_permission: permission,
  });
  if (error || !allowed) redirect(`/${lang}/account`);
  return { supabase, user };
}

/** Backwards-compatible order workspace gate. */
export async function requireOrderManager(lang: string) {
  return requirePermission(lang, "orders");
}
