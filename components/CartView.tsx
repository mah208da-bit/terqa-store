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
  const { items, ready, setQuantity, remove, clear } = useCart();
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
  const ar = lang === "ar";
  if (items.length === 0) {
    return (
      <div className="tq-empty">
        <span aria-hidden="true">✦</span>
        <p>{t.empty}</p>
        <a className="tq-gold" href={`/${lang}`}>{t.continue}</a>
      </div>
    );
  }

  const currencies = Array.from(new Set(currentItems.map((i) => i.currency)));
  const mixed = currencies.length > 1;
  const total = currentItems.reduce((n, i) => n + i.price * i.quantity, 0);
  const saved = currentItems.reduce((n, i) => n + Math.max(0, i.listPrice - i.price) * i.quantity, 0);
  const pieces = currentItems.reduce((n, i) => n + i.quantity, 0);
  const canCheckout = !checking && !failed && currentItems.every((i) => fresh[i.id] && i.available);
  const empty = () => {
    if (window.confirm(ar ? "حذف كل المنتجات من السلة؟" : "Remove everything from the cart?")) clear();
  };

  return (
    <div className="tq-cart">
      <div>
        <div className="tq-bar">
          <strong>{ar ? `${pieces} قطعة بالسلة` : `${pieces} item(s)`}</strong>
          <button type="button" className="tq-danger" onClick={empty}>{ar ? "🗑 حذف الكل" : "🗑 Clear all"}</button>
        </div>
        {checking && <p className="pay-note">{ar ? "عم نحدّث الأسعار والتوفر..." : "Refreshing prices and availability..."}</p>}
        {failed && <p className="auth-msg auth-error" role="alert">{ar ? "تعذر تحديث الأسعار. حدّث الصفحة وحاول مرة ثانية." : "Could not refresh prices. Refresh and try again."}</p>}
        <ul className="tq-lines">
          {currentItems.map((i) => (
            <li key={i.id} className="tq-card">
              {i.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="tq-thumb" src={i.image_url} alt="" />
              ) : (
                <span className="tq-thumb" aria-hidden="true">✦</span>
              )}
              <div className="tq-info">
                <a href={`/${lang}/product/${i.slug}`}><strong>{ar ? i.name_ar : i.name_en}</strong></a>
                <span className="tq-price">
                  <b>{formatPrice(i.price, i.currency, lang)}</b>
                  {i.price < i.listPrice && <del>{formatPrice(i.listPrice, i.currency, lang)}</del>}
                </span>
                {i.free_shipping && <small className="free-ship">{ar ? "توصيل مجاني لهذا المنتج فقط" : "Free shipping for this product only"}</small>}
                {!i.available && !checking && <small className="stock-out">{ar ? "غير متوفر بالكمية المطلوبة" : "Unavailable in requested quantity"}</small>}
              </div>
              <div className="tq-controls">
                <div className="tq-qty">
                  <button type="button" aria-label="-" onClick={() => setQuantity(i.id, i.quantity - 1)}>−</button>
                  <span aria-label={t.quantity}>{i.quantity}</span>
                  <button type="button" aria-label="+" onClick={() => setQuantity(i.id, i.quantity + 1)}>+</button>
                </div>
                <button type="button" className="tq-danger" onClick={() => remove(i.id)}>🗑 {ar ? "حذف" : "Remove"}</button>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <aside className="tq-summary">
        <h2>{ar ? "ملخص الطلب" : "Order summary"}</h2>
        {mixed ? (
          <p className="auth-msg auth-error" role="alert">{t.mixed}</p>
        ) : (
          <>
            {saved > 0 && <p><span>{ar ? "وفّرت" : "You save"}</span><b>{formatPrice(saved, currencies[0], lang)}</b></p>}
            <p className="tq-total"><span>{t.total}</span><strong>{formatPrice(total, currencies[0], lang)}</strong></p>
            <small>{ar ? "أجور الشحن بتندفع لشركة الشحن، إلا للمنتجات اللي توصيلها مجاني." : "Carrier fees are paid to the shipping company, except free-shipping items."}</small>
            <a className={canCheckout ? "tq-gold" : "tq-gold disabled"} aria-disabled={!canCheckout} href={canCheckout ? `/${lang}/checkout` : undefined}>{t.checkout}</a>
          </>
        )}
        <a className="tq-ghost" href={`/${lang}`}>{t.continue}</a>
      </aside>
    </div>
  );
}
