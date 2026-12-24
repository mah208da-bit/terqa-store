"use client";

import { useEffect, useState } from "react";
import FavoriteButton from "@/components/FavoriteButton";
import { getFavorites } from "@/lib/favorites";
import { createClient } from "@/lib/supabase/client";
import { formatPrice } from "@/lib/format";
import { getEffectivePrice, hasActiveDiscount, type Product } from "@/lib/products";
import type { Locale } from "@/lib/dictionary";

export default function FavoritesList({ lang }: { lang: Locale }) {
  const ar = lang === "ar";
  const [products, setProducts] = useState<Product[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    (async () => {
      const ids = await getFavorites();
      if (!ids.length) return setProducts([]);
      const { data, error } = await createClient()
        .from("products")
        .select("id, slug, name_ar, name_en, price, currency, stock, image_url, is_active, discount_type, discount_value, discount_starts_on, discount_ends_on")
        .in("id", ids)
        .eq("is_active", true);
      if (error || !data) return setFailed(true);
      setProducts(
        (data as unknown as Product[])
          .map((p) => ({ ...p, price: Number(p.price), discount_value: p.discount_value == null ? null : Number(p.discount_value) }))
          .sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)),
      );
    })();
  }, []);

  if (failed) return <p className="admin-empty">{ar ? "ما قدرنا نجيب المفضلة. حدّث الصفحة." : "Could not load favorites. Refresh the page."}</p>;
  if (!products) return <p className="admin-empty">{ar ? "لحظة..." : "Loading..."}</p>;
  if (!products.length) return <p className="admin-empty">{ar ? "المفضلة فاضية. اضغط القلب على أي منتج لتحفظه هون." : "No favorites yet. Tap the heart on any product."}</p>;

  return (
    <ul className="product-grid">
      {products.map((p, i) => (
        <li key={p.id} className="product">
          <div className="product-media">
            <a href={`/${lang}/product/${p.slug}`}>
              {p.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="product-img" src={p.image_url} alt={ar ? p.name_ar : p.name_en} />
              ) : (
                <div className={`product-img img-${(i % 4) + 1}`} aria-hidden="true" />
              )}
            </a>
            <FavoriteButton productId={p.id} label={ar ? "المفضلة" : "Favorite"} />
          </div>
          <div className="product-body">
            <h3>{ar ? p.name_ar : p.name_en}</h3>
            <p className="price">
              {hasActiveDiscount(p) && <del className="product-old-price">{formatPrice(p.price, p.currency, lang)}</del>}{" "}
              <strong>{formatPrice(getEffectivePrice(p), p.currency, lang)}</strong>
            </p>
            {p.stock <= 0 && <p className="stock-out">{ar ? "نفد المخزون" : "Out of stock"}</p>}
            <a className="btn btn-ink" href={`/${lang}/product/${p.slug}`}>{ar ? "عرض المنتج" : "View"}</a>
          </div>
        </li>
      ))}
    </ul>
  );
}
