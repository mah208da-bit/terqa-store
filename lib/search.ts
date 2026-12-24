import { createClient } from "@supabase/supabase-js";
import { getEffectivePrice, type Product } from "@/lib/products";

/** Lower-cases and removes Arabic marks/variants so "أحذية" matches "احذيه". */
export function normalize(input: string): string {
  return input
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/\s+/g, " ")
    .trim();
}

/** Strips the Arabic definite article so "الحذاء" also finds "حذاء". */
function stem(token: string): string {
  return token.length > 3 && token.startsWith("ال") ? token.slice(2) : token;
}

type Row = Product & { categories: { slug: string; name_ar: string; name_en: string } | null };

export type SearchFilters = {
  category?: string; min?: number; max?: number; currency?: string;
  inStock?: boolean; sale?: boolean; freeShip?: boolean; sort?: string;
};

/** An empty query lists every active product, so the filters also work for browsing. */
export async function searchProducts(q: string, f: SearchFilters = {}): Promise<Product[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const tokens = normalize(q).split(" ").filter(Boolean).map(stem);
  if (!url || !key) return [];
  try {
    const supabase = createClient(url, key, {
      global: {
        fetch: (input, init) =>
          fetch(input, { ...init, signal: AbortSignal.timeout(5000) }),
      },
    });
    const { data, error } = await supabase
      .from("products")
      .select(
        "id, slug, name_ar, name_en, description_ar, description_en, price, currency, stock, image_url, is_active, category_id, free_shipping, discount_type, discount_value, discount_starts_on, discount_ends_on, min_stock, categories(slug, name_ar, name_en)",
      )
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(1000);
    if (error || !data) return [];

    const scored: { p: Product; score: number }[] = [];
    for (const r of data as unknown as Row[]) {
      const names = normalize(`${r.name_ar} ${r.name_en}`);
      const rest = normalize(
        `${r.description_ar ?? ""} ${r.description_en ?? ""} ${r.categories?.name_ar ?? ""} ${r.categories?.name_en ?? ""}`,
      );
      let score = 0;
      let all = true;
      for (const t of tokens) {
        if (names.includes(t)) score += 3;
        else if (rest.includes(t)) score += 1;
        else all = false;
      }
      const price = getEffectivePrice({ ...r, price: Number(r.price) });
      const priced = f.min !== undefined || f.max !== undefined || f.sort === "cheap" || f.sort === "expensive";
      if (
        (f.category && r.categories?.slug !== f.category) ||
        (priced && r.currency !== (f.currency ?? "USD")) ||
        (f.min !== undefined && price < f.min) ||
        (f.max !== undefined && price > f.max) ||
        (f.inStock && r.stock <= 0) ||
        (f.sale && price >= Number(r.price)) ||
        (f.freeShip && !r.free_shipping)
      )
        continue;
      if (all) {
        const { categories: _c, ...p } = r;
        void _c;
        scored.push({ p: { ...p, price: Number(p.price) }, score });
      }
    }
    const ratings = new Map<string, number>();
    if (f.sort === "rating") {
      const { data: rows } = await supabase.rpc("review_summaries");
      for (const row of (rows ?? []) as { product_id: string; average: number }[]) ratings.set(row.product_id, Number(row.average));
    }
    // Ties keep the newest-first order from the database.
    const compare: Record<string, (a: Product, b: Product) => number> = {
      cheap: (a, b) => getEffectivePrice(a) - getEffectivePrice(b),
      expensive: (a, b) => getEffectivePrice(b) - getEffectivePrice(a),
      rating: (a, b) => (ratings.get(b.id) ?? 0) - (ratings.get(a.id) ?? 0),
      new: () => 0,
    };
    const by = f.sort ? compare[f.sort] : undefined;
    return scored
      .sort((a, b) => (by ? by(a.p, b.p) : b.score - a.score))
      .slice(0, 48)
      .map((s) => s.p);
  } catch {
    return [];
  }
}
