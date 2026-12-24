"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { formatPrice } from "@/lib/format";
import { getEffectivePrice, hasActiveDiscount, type Product } from "@/lib/products";
import type { Locale } from "@/lib/dictionary";

// Recently viewed products stay on the visitor's device.
const SEEN = "terqa-seen-v1";

export default function Recommendations({ lang, productId }: { lang: Locale; productId?: string }) {
  const ar = lang === "ar";
  const [products, setProducts] = useState<Product[]>([]);

  useEffect(() => {
    let cancelled = false;
    let seen: string[] = [];
    try {
      const raw = JSON.parse(localStorage.getItem(SEEN) || "[]");
      if (Array.isArray(raw)) seen = raw.filter((x) => /^[0-9a-f-]{36}$/i.test(x));
      if (productId) localStorage.setItem(SEEN, JSON.stringify([productId, ...seen.filter((x) => x !== productId)].slice(0, 20)));
    } catch {
      /* storage blocked */
    }
    (async () => {
      const supabase = createClient();
      const { data: ids, error } = await supabase.rpc("recommended_products", { p_product: productId ?? null, p_seen: seen, p_limit: 4 });
      if (error || !ids?.length) return;
      const order = ids as string[];
      const { data } = await supabase
        .from("products")
        .select("id, slug, name_ar, name_en, price, currency, stock, image_url, is_active, discount_type, discount_value, discount_starts_on, discount_ends_on")
        .in("id", order);
      if (cancelled || !data) return;
      setProducts(
        (data as unknown as Product[])
          .map((p) => ({ ...p, price: Number(p.price), discount_value: p.discount_value == null ? null : Number(p.discount_value) }))
          .sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)),
      );
    })();
    return () => { cancelled = true; };
  }, [productId]);

  if (!products.length) return null;
  return (
    <section className="recommendations">
      <h2>{productId ? (ar ? "ممكن يعجبك كمان" : "You may also like") : ar ? "اقتراحات إلك" : "Picked for you"}</h2>
      <ul className="product-grid">
        {products.map((p, i) => (
          <li key={p.id} className="product">
            <a href={`/${lang}/product/${p.slug}`}>
              {p.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="product-img" src={p.image_url} alt={ar ? p.name_ar : p.name_en} loading="lazy" />
              ) : (
                <div className={`product-img img-${(i % 4) + 1}`} aria-hidden="true" />
              )}
            </a>
            <div className="product-body">
              <h3>{ar ? p.name_ar : p.name_en}</h3>
              <p className="price">
                {hasActiveDiscount(p) && <del className="product-old-price">{formatPrice(p.price, p.currency, lang)}</del>}{" "}
                <strong>{formatPrice(getEffectivePrice(p), p.currency, lang)}</strong>
              </p>
              <a className="btn btn-ink" href={`/${lang}/product/${p.slug}`}>{ar ? "عرض المنتج" : "View"}</a>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
