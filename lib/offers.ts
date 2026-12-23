import { createClient } from "@supabase/supabase-js";
import { hasActiveDiscount, type Product } from "@/lib/products";

/** Discount dates are compared as UTC days (see checkout), so an offer ends at the next UTC midnight. */
export const offerEndsAt = (endsOn: string) => Date.parse(`${endsOn}T00:00:00Z`) + 86400000;

export async function getActiveOffers(): Promise<Product[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return [];
  try {
    const supabase = createClient(url, key, {
      global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store", signal: AbortSignal.timeout(5000) }) },
    });
    const { data } = await supabase
      .from("products")
      .select("id, slug, name_ar, name_en, price, currency, stock, image_url, is_active, free_shipping, discount_type, discount_value, discount_starts_on, discount_ends_on")
      .eq("is_active", true)
      .gt("stock", 0)
      .not("discount_type", "is", null);
    return ((data ?? []) as unknown as Product[])
      .map((p) => ({ ...p, price: Number(p.price), discount_value: p.discount_value == null ? null : Number(p.discount_value) }))
      .filter((p) => hasActiveDiscount(p))
      .sort((a, b) => (a.discount_ends_on ?? "9999").localeCompare(b.discount_ends_on ?? "9999"));
  } catch {
    return [];
  }
}
