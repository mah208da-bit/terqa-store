"use client";

import { useEffect, useMemo, useState } from "react";
import { useCart } from "@/components/CartProvider";
import { createClient } from "@/lib/supabase/client";
import { formatPrice } from "@/lib/format";
import type { Locale } from "@/lib/dictionary";

type Strings = Record<string, string>;
type FreshProduct = {
  id: string; price: number; currency: string; stock: number; is_active: boolean; free_shipping: boolean;
  discount_type: "percentage" | "fixed" | null; discount_value: number | null;
  discount_starts_on: string | null; discount_ends_on: string | null;
};

function salePrice(p: FreshProduct) {
  const today = new Date().toISOString().slice(0, 10);
  if (!p.discount_type || !p.discount_value ||
      (p.discount_starts_on && today < p.discount_starts_on) ||
      (p.discount_ends_on && today > p.discount_ends_on)) return Number(p.price);
  if (p.discount_type === "percentage") return Math.round(Number(p.price) * (1 - Math.min(p.discount_value, 100) / 100) * 100) / 100;
  return Math.max(0, Math.round((Number(p.price) - p.discount_value) * 100) / 100);
}

export default function CartView({ lang, t }: { lang: Locale; t: Strings }) {
  const { items, ready, setQuantity, remove } = useCart();
  const [fresh, setFresh] = useState<Record<string, FreshProduct>>({});
  const [checking, setChecking] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!ready) return;
    if (!items.length) { setFresh({}); setChecking(false); setFailed(false); return; }
    let cancelled = false;
    setChecking(true);
    createClient().from("products")
      .select("id,price,currency,stock,is_active,free_shipping,discount_type,discount_value,discount_starts_on,discount_ends_on")
      .in("id", items.map((item) => item.id))
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error || !data) { setFailed(true); setFresh({}); }
        else {
          setFailed(false);
          setFresh(Object.fromEntries(data.map((p) => [p.id, {
            ...p, price: Number(p.price), discount_value: p.discount_value == null ? null : Number(p.discount_value),
          } as FreshProduct])));
        }
        setChecking(false);
      });
    return () => { cancelled = true; };
  }, [ready, items]);

  const currentItems = useMemo(() => items.map((item) => {
    const p = fresh[item.id];
    return p ? { ...item, price: salePrice(p), listPrice: Number(p.price), currency: p.currency, free_shipping: p.free_shipping, available: p.is_active && p.stock >= item.quantity } : { ...item, listPrice: item.price, available: false };
  }), [items, fresh]);

  if (!ready) return null;
  if (items.length === 0) {
    return <div><p className="admin-empty">{t.empty}</p><p className="auth-switch"><a href={`/${lang}`}>{t.continue}</a></p></div>;
  }

  const currencies = Array.from(new Set(currentItems.map((i) => i.currency)));
  const mixed = currencies.length > 1;
  const total = currentItems.reduce((n, i) => n + i.price * i.quantity, 0);
  const canCheckout = !checking && !failed && currentItems.every((i) => fresh[i.id] && i.available);

  return (
    <div>
      {checking && <p className="pay-note">{lang === "ar" ? "عم نحدّث الأسعار والتوفر..." : "Refreshing prices and availability..."}</p>}
      {failed && <p className="auth-msg auth-error" role="alert">{lang === "ar" ? "تعذر تحديث الأسعار. حدّث الصفحة وحاول مرة ثانية." : "Could not refresh prices. Refresh and try again."}</p>}
      <ul className="admin-list">
        {currentItems.map((i) => {
          const original = i.listPrice;
          return (
            <li key={i.id}>
              {i.image_url ? <img className="admin-thumb" src={i.image_url} alt="" /> : <span className="admin-thumb admin-thumb-empty" aria-hidden="true" />}
              <div className="admin-item">
                <a href={`/${lang}/product/${i.slug}`}><strong>{lang === "ar" ? i.name_ar : i.name_en}</strong></a>
                <span>{i.price < original && <del className="product-old-price">{formatPrice(original, i.currency, lang)}</del>} {formatPrice(i.price, i.currency, lang)}{i.free_shipping && <small className="free-ship">{lang === "ar" ? "توصيل مجاني لهذا المنتج فقط" : "Free shipping for this product only"}</small>}</span>
                {!i.available && <small className="stock-out">{lang === "ar" ? "غير متوفر بالكمية المطلوبة" : "Unavailable in requested quantity"}</small>}
              </div>
              <div className="qty">
                <button type="button" aria-label="-" onClick={() => setQuantity(i.id, i.quantity - 1)}>−</button>
                <span aria-label={t.quantity}>{i.quantity}</span>
                <button type="button" aria-label="+" onClick={() => setQuantity(i.id, i.quantity + 1)}>+</button>
              </div>
              <button type="button" className="link-btn" onClick={() => remove(i.id)}>{t.remove}</button>
            </li>
          );
        })}
      </ul>
      {mixed ? <p className="auth-msg auth-error" role="alert">{t.mixed}</p> : <p className="cart-total">{t.total}: <strong>{formatPrice(total, currencies[0], lang)}</strong></p>}
      <div className="account-actions">
        {!mixed && <a className={canCheckout ? "btn btn-gold" : "btn btn-gold disabled"} aria-disabled={!canCheckout} href={canCheckout ? `/${lang}/checkout` : undefined}>{t.checkout}</a>}
        <a className="btn btn-line-dark" href={`/${lang}`}>{t.continue}</a>
      </div>
    </div>
  );
}
