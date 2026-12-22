import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** Admin-only gate. Order staff are sent directly to their restricted workspace. */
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
  if (profile?.is_admin) return { supabase, user };

  const { data: canManageOrders } = await supabase.rpc("can_manage_orders");
  if (canManageOrders) redirect(`/${lang}/admin/orders`);
  redirect(`/${lang}/account`);
}

/** Allows the owner/admin and explicitly activated order-management staff. */
export async function requireOrderManager(lang: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/${lang}/login`);

  const { data: allowed, error } = await supabase.rpc("can_manage_orders");
  if (error || !allowed) redirect(`/${lang}/account`);

  return { supabase, user };
}
