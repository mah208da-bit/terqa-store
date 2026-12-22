import { createClient } from "@supabase/supabase-js";
import { dictionary, type Locale } from "@/lib/dictionary";

export type CategoryCard = { slug: string; name: string; count: string };

/**
 * Reads categories from Supabase. If the database cannot be reached
 * (missing env vars, network error), falls back to the built-in list
 * so the homepage never breaks.
 */
export async function getCategories(lang: Locale): Promise<CategoryCard[]> {
  const fallback = dictionary[lang].categories.map((c) => ({ ...c }));
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return [];

  try {
    const supabase = createClient(url, key, {
      global: {
        fetch: (input, init) =>
          fetch(input, { ...init, signal: AbortSignal.timeout(5000) }),
      },
    });
    const [{ data: categoryRows, error: categoryError }, { data: productRows, error: productError }] =
      await Promise.all([
        supabase
          .from("categories")
          .select("id, slug, name_ar, name_en, sort_order")
          .order("sort_order"),
        supabase.from("products").select("category_id").eq("is_active", true),
      ]);

    if (categoryError || productError || !categoryRows || !productRows) return [];

    const activeCategoryIds = new Set(
      productRows.map((product) => product.category_id).filter((id): id is string => Boolean(id)),
    );
    const descriptions = new Map(fallback.map((c) => [c.slug, c.count]));

    return categoryRows
      .filter((row) => activeCategoryIds.has(row.id))
      .map((row) => ({
        slug: row.slug,
        name: lang === "ar" ? row.name_ar : row.name_en,
        count: descriptions.get(row.slug) ?? "",
      }));
  } catch {
    return [];
  }
}
