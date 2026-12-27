import { createClient } from "@supabase/supabase-js";
import type { Locale } from "@/lib/dictionary";

export type Product = {
  id: string;
  slug: string;
  name_ar: string;
  name_en: string;
  description_ar: string | null;
  description_en: string | null;
  price: number;
  currency: string;
  stock: number;
  image_url: string | null;
  extra_images?: string[] | null;
  video_url?: string | null;
  is_active: boolean;
  category_id: string | null;
  free_shipping: boolean;
  created_at?: string;
  discount_type: "percentage" | "fixed" | null;
  discount_value: number | null;
  discount_starts_on: string | null;
  discount_ends_on: string | null;
  min_stock: number;
};

const COLUMNS =
  "id, created_at, slug, name_ar, name_en, description_ar, description_en, price, currency, stock, image_url, is_active, category_id, free_shipping, discount_type, discount_value, discount_starts_on, discount_ends_on, min_stock";

function publicClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    global: {
      fetch: (input, init) =>
        fetch(input, { ...init, signal: AbortSignal.timeout(5000) }),
    },
  });
}

export async function getLatestProducts(limit = 8): Promise<Product[]> {
  try {
    const supabase = publicClient();
    if (!supabase) return [];
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { data, error } = await supabase
      .from("products")
      .select(COLUMNS)
      .eq("is_active", true)
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error || !data) return [];
    return data.map((p) => ({ ...p, price: Number(p.price) })) as Product[];
  } catch {
    return [];
  }
}

// كل المنتجات المعروضة، للصفحة الرئيسية
export async function getActiveProducts(limit = 200): Promise<Product[]> {
  try {
    const supabase = publicClient();
    if (!supabase) return [];
    const { data, error } = await supabase
      .from("products")
      .select(COLUMNS)
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error || !data) return [];
    return data.map((p) => ({ ...p, price: Number(p.price) })) as Product[];
  } catch {
    return [];
  }
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  try {
    const supabase = publicClient();
    if (!supabase) return null;
    const { data, error } = await supabase
      .from("products")
      .select(`${COLUMNS}, extra_images, video_url`)
      .eq("slug", slug)
      .eq("is_active", true)
      .maybeSingle();
    if (error || !data) return null;
    return { ...data, price: Number(data.price) } as Product;
  } catch {
    return null;
  }
}

export function productName(p: Product, lang: Locale) {
  return lang === "ar" ? p.name_ar : p.name_en;
}

export function productDescription(p: Product, lang: Locale) {
  return (lang === "ar" ? p.description_ar : p.description_en) ?? "";
}

export { formatPrice } from "@/lib/format";

export async function getCategoryWithProducts(
  slug: string,
): Promise<{ name_ar: string; name_en: string; products: Product[] } | null> {
  try {
    const supabase = publicClient();
    if (!supabase) return null;
    const { data: cat } = await supabase
      .from("categories")
      .select("id, name_ar, name_en")
      .eq("slug", slug)
      .maybeSingle();
    if (!cat) return null;
    const { data } = await supabase
      .from("products")
      .select(COLUMNS)
      .eq("category_id", cat.id)
      .eq("is_active", true)
      .order("created_at", { ascending: false });
    return {
      name_ar: cat.name_ar,
      name_en: cat.name_en,
      products: (data ?? []).map((p) => ({ ...p, price: Number(p.price) })) as Product[],
    };
  } catch {
    return null;
  }
}

export function getEffectivePrice(p: Product, date = new Date()): number {
  if (!p.discount_type || !p.discount_value) return p.price;
  const today = date.toISOString().slice(0, 10);
  if (p.discount_starts_on && today < p.discount_starts_on) return p.price;
  if (p.discount_ends_on && today > p.discount_ends_on) return p.price;
  if (p.discount_type === "percentage") {
    return Math.round(p.price * (1 - Math.min(p.discount_value, 100) / 100) * 100) / 100;
  }
  return Math.max(0, Math.round((p.price - p.discount_value) * 100) / 100);
}

export function hasActiveDiscount(p: Product, date = new Date()): boolean {
  return getEffectivePrice(p, date) < p.price;
}
