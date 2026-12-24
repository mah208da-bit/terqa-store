"use client";

import { useEffect, useState } from "react";
import AddButton from "@/components/home/AddButton";
import { getFavorites, setFavorite } from "@/lib/favorites";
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
        .select("id, slug, name_ar, name_en, price, currency, stock, image_url, is_active, free_shipping, discount_type, discount_value, discount_starts_on, discount_ends_on")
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

  async function drop(ids: string[]) {
    for (const id of ids) {
      if (!(await setFavorite(id, false))) {
        window.alert(ar ? "ما قدرنا نحذف، جرّب مرة ثانية." : "Could not remove. Try again.");
        return;
      }
      setProducts((list) => list?.filter((p) => p.id !== id) ?? null);
    }
  }

  if (failed) return <p className="admin-empty">{ar ? "ما قدرنا نجيب المفضلة. حدّث الصفحة." : "Could not load favorites. Refresh the page."}</p>;
  if (!products) return <p className="admin-empty">{ar ? "لحظة..." : "Loading..."}</p>;
  if (!products.length) {
    return (
      <div className="tq-empty">
        <span aria-hidden="true">♡</span>
        <p>{ar ? "المفضلة فاضية. اضغط القلب على أي منتج لتحفظه هون." : "No favorites yet. Tap the heart on any product."}</p>
        <a className="tq-gold" href={`/${lang}`}>{ar ? "تسوّق الآن" : "Shop now"}</a>
      </div>
    );
  }

  return (
    <>
      <div className="tq-bar">
        <strong>{ar ? `${products.length} منتج بالمفضلة` : `${products.length} saved`}</strong>
        <button
          type="button"
          className="tq-danger"
          onClick={() => {
            if (window.confirm(ar ? "حذف كل المنتجات من المفضلة؟" : "Remove all favorites?")) drop(products.map((p) => p.id));
          }}
        >
          {ar ? "🗑 حذف الكل" : "🗑 Clear all"}
        </button>
      </div>
      <ul className="tq-grid">
        {products.map((p) => {
          const price = getEffectivePrice(p);
          return (
            <li key={p.id} className="tq-card">
              <a href={`/${lang}/product/${p.slug}`}>
                {p.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="tq-photo" src={p.image_url} alt={ar ? p.name_ar : p.name_en} />
                ) : (
                  <span className="tq-photo" aria-hidden="true">✦</span>
                )}
                <h3>{ar ? p.name_ar : p.name_en}</h3>
              </a>
              <span className="tq-price">
                <b>{formatPrice(price, p.currency, lang)}</b>
                {hasActiveDiscount(p) && <del>{formatPrice(p.price, p.currency, lang)}</del>}
              </span>
              {p.stock <= 0 && <small className="stock-out">{ar ? "نفد المخزون" : "Out of stock"}</small>}
              <AddButton ar={ar} disabled={p.stock <= 0} item={{ id: p.id, slug: p.slug, name_ar: p.name_ar, name_en: p.name_en, price, currency: p.currency, image_url: p.image_url, free_shipping: p.free_shipping }} />
              <button type="button" className="tq-danger" onClick={() => drop([p.id])}>🗑 {ar ? "حذف من المفضلة" : "Remove"}</button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
