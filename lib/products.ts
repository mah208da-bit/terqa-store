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
  is_active: boolean;
  category_id: string | null;
};

const COLUMNS =
  "id, slug, name_ar, name_en, description_ar, description_en, price, currency, stock, image_url, is_active, category_id";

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
      .select(COLUMNS)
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

export function formatPrice(price: number, currency: string, lang: Locale) {
  try {
    return new Intl.NumberFormat(lang === "ar" ? "ar-SY-u-nu-latn" : "en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(price);
  } catch {
    return `${price} ${currency}`;
  }
}
