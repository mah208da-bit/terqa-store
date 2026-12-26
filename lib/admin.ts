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
  const { data: staff } = await supabase
    .from("staff_members")
    .select("full_access, permissions")
    .eq("user_id", user.id)
    .eq("is_active", true)
    .maybeSingle();
  if (staff?.full_access) redirect(`/${lang}/admin/orders`);
  const permissions = (staff?.permissions ?? {}) as Record<string, boolean>;
  const routes: Record<string, string> = {
    orders: "orders",
    order_archive: "orders/archive",
    order_trash: "orders/trash",
    products: "products/new",
    customers: "customers",
    inventory: "inventory",
    coupons: "coupons",
    offers: "offers",
    shipping: "shipping",
    stats: "stats",
    carts: "carts",
    subscribers: "subscribers",
    settings: "settings",
  };
  const firstAllowed = Object.keys(routes).find((key) => permissions[key] === true);
  if (firstAllowed) redirect(`/${lang}/admin/${routes[firstAllowed]}`);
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
