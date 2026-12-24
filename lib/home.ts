import { createClient } from "@supabase/supabase-js";

export type HomeCategory = { slug: string; name_ar: string; name_en: string };

export async function getHomeData() {
  const empty = { categories: [] as HomeCategory[], bestIds: [] as string[], soldAny: false };
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return empty;
  try {
    const supabase = createClient(url, key, {
      global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store", signal: AbortSignal.timeout(5000) }) },
    });
    const [{ data: categories }, { data: best }] = await Promise.all([
      supabase.from("categories").select("slug, name_ar, name_en").order("sort_order"),
      supabase.rpc("best_sellers", { p_limit: 10 }),
    ]);
    const rows = (best ?? []) as { product_id: string; sold: number }[];
    return {
      categories: (categories ?? []) as HomeCategory[],
      bestIds: rows.map((r) => r.product_id),
      soldAny: rows.some((r) => Number(r.sold) > 0),
    };
  } catch {
    return empty;
  }
}
