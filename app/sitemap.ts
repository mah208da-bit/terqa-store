import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { SITE_URL } from "@/lib/site";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [];
  const add = (path: string, lastModified?: string) => {
    entries.push({
      url: `${SITE_URL}/ar${path}`,
      lastModified,
      alternates: { languages: { ar: `${SITE_URL}/ar${path}`, en: `${SITE_URL}/en${path}` } },
    });
    entries.push({
      url: `${SITE_URL}/en${path}`,
      lastModified,
      alternates: { languages: { ar: `${SITE_URL}/ar${path}`, en: `${SITE_URL}/en${path}` } },
    });
  };
  add("");
  add("/policies");

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (url && key) {
    try {
      const supabase = createClient(url, key, {
        global: {
          fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(5000) }),
        },
      });
      const [{ data: cats }, { data: prods }] = await Promise.all([
        supabase.from("categories").select("slug"),
        supabase.from("products").select("slug, created_at").eq("is_active", true),
      ]);
      for (const c of cats ?? []) add(`/category/${c.slug}`);
      for (const p of prods ?? []) add(`/product/${p.slug}`, p.created_at ?? undefined);
    } catch {
      /* database unreachable: static pages only */
    }
  }
  return entries;
}
