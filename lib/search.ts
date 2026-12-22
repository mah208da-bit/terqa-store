import { createClient } from "@supabase/supabase-js";
import type { Product } from "@/lib/products";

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

type Row = Product & { categories: { name_ar: string; name_en: string } | null };

export async function searchProducts(q: string): Promise<Product[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const tokens = normalize(q).split(" ").filter(Boolean).map(stem);
  if (!url || !key || tokens.length === 0) return [];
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
        "id, slug, name_ar, name_en, description_ar, description_en, price, currency, stock, image_url, is_active, category_id, free_shipping, discount_type, discount_value, discount_starts_on, discount_ends_on, min_stock, categories(name_ar, name_en)",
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
      if (all) {
        const { categories: _c, ...p } = r;
        void _c;
        scored.push({ p: { ...p, price: Number(p.price) }, score });
      }
    }
    return scored.sort((a, b) => b.score - a.score).slice(0, 48).map((s) => s.p);
  } catch {
    return [];
  }
}
