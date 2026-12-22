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
  if (!url || !key) return fallback;

  try {
    const supabase = createClient(url, key, {
      global: {
        fetch: (input, init) =>
          fetch(input, { ...init, signal: AbortSignal.timeout(5000) }),
      },
    });
    const { data, error } = await supabase
      .from("categories")
      .select("slug, name_ar, name_en, sort_order")
      .order("sort_order");
    if (error || !data || data.length === 0) return fallback;

    const descriptions = new Map(fallback.map((c) => [c.slug, c.count]));
    const curatedNames: Record<string, { ar: string; en: string }> = {
      fashion: { ar: "الأزياء والحقائب", en: "Fashion & bags" },
      electronics: { ar: "التقنية والإلكترونيات", en: "Technology & electronics" },
      "home-kitchen": { ar: "المنزل والتفاصيل", en: "Home & living" },
      beauty: { ar: "الجمال والعناية", en: "Beauty & care" },
      kids: { ar: "اختيارات الأطفال", en: "Kids edit" },
      "gifts-food": { ar: "الهدايا والضيافة", en: "Gifts & hosting" },
    };
    return data.map((row) => ({
      slug: row.slug,
      name: curatedNames[row.slug]?.[lang] ?? (lang === "ar" ? row.name_ar : row.name_en),
      count: descriptions.get(row.slug) ?? "",
    }));
  } catch {
    return fallback;
  }
}
