import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { SITE_URL } from "@/lib/site";

export const revalidate = 3600;

// بس الأساسي لجوجل: الصفحة الرئيسية وصفحات المنتجات
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [{ url: `${SITE_URL}/ar` }];

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (url && key) {
    try {
      const supabase = createClient(url, key, {
        global: {
          fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(5000) }),
        },
      });
      const { data: prods } = await supabase.from("products").select("slug, created_at").eq("is_active", true);
      for (const p of prods ?? []) {
        entries.push({ url: `${SITE_URL}/ar/product/${p.slug}`, lastModified: p.created_at ?? undefined });
      }
    } catch {
      /* database unreachable: home page only */
    }
  }
  return entries;
}
