"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "@/components/CartProvider";
import { createClient } from "@/lib/supabase/client";
import { formatPrice } from "@/lib/format";
import { couponError } from "@/lib/coupons";
import type { Locale } from "@/lib/dictionary";

type Strings = Record<string, string>;
type LiveProduct = {
  id: string;
  name_ar: string;
  name_en: string;
  price: number;
  currency: string;
  stock: number;
  is_active: boolean;
  free_shipping: boolean;
  discount_type: "percentage" | "fixed" | null;
  discount_value: number | null;
  discount_starts_on: string | null;
  discount_ends_on: string | null;
};

function effectivePrice(product: LiveProduct) {
  const today = new Date().toISOString().slice(0, 10);
  const inPeriod =
    (!product.discount_starts_on || product.discount_starts_on <= today) &&
    (!product.discount_ends_on || product.discount_ends_on >= today);
  if (!inPeriod || !product.discount_type || !product.discount_value) return Number(product.price);
  if (product.discount_type === "percentage") {
    return Math.round(Number(product.price) * (1 - Math.min(product.discount_value, 100) / 100) * 100) / 100;
  }
  return Math.max(0, Math.round((Number(product.price) - product.discount_value) * 100) / 100);
}

export default function CheckoutForm({
  lang,
  t,
  cartT,
  defaultName,
}: {
  lang: Locale;
  t: Strings;
  cartT: Strings;
  defaultName: string;
}) {
  const router = useRouter();
  const checkoutRequestId = useRef<string | null>(null);
  useEffect(() => {
    checkoutRequestId.current = sessionStorage.getItem("terqa_checkout_request_id");
  }, []);
  const { items, ready, clear } = useCart();
  const [name, setName] = useState(defaultName);
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [method, setMethod] = useState<"cod" | "sham_cash">("cod");
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState("");
  const [coupon, setCoupon] = useState<{ code: string; off: number; base: number } | null>(null);
  const [couponMsg, setCouponMsg] = useState("");
  const [error, setError] = useState("");
  const [liveProducts, setLiveProducts] = useState<Record<string, LiveProduct>>({});
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState(false);

  useEffect(() => {
    if (!ready) return;
    if (items.length === 0) {
      setLiveProducts({});
      setCatalogLoading(false);
      setCatalogError(false);
      return;
    }
    let cancelled = false;
    setCatalogLoading(true);
    setCatalogError(false);
    createClient()
      .from("products")
      .select("id,name_ar,name_en,price,currency,stock,is_active,free_shipping,discount_type,discount_value,discount_starts_on,discount_ends_on")
      .in("id", items.map((item) => item.id))
      .then(({ data, error: queryError }) => {
        if (cancelled) return;
        if (queryError || !data) {
          setCatalogError(true);
          setLiveProducts({});
        } else {
          setLiveProducts(Object.fromEntries(data.map((p) => [p.id, {
            ...p,
            price: Number(p.price),
            discount_value: p.discount_value == null ? null : Number(p.discount_value),
          } as LiveProduct])));
        }
        setCatalogLoading(false);
      });
    return () => { cancelled = true; };
  }, [ready, items]);

  const currentItems = useMemo(
    () => items.map((item) => {
      const product = liveProducts[item.id];
      return product ? {
        ...item,
        name_ar: product.name_ar,
        name_en: product.name_en,
        price: effectivePrice(product),
        listPrice: Number(product.price),
        currency: product.currency,
        free_shipping: product.free_shipping,
        available: product.is_active && product.stock >= item.quantity,
      } : { ...item, listPrice: item.price, available: false };
    }),
    [items, liveProducts],
  );

  if (!ready) return null;

  if (items.length === 0) {
    return (
      <div>
        <p className="admin-empty">{cartT.empty}</p>
        <p className="auth-switch">
          <a href={`/${lang}`}>{cartT.continue}</a>
        </p>
      </div>
    );
  }

  const currencies = Array.from(new Set(currentItems.map((i) => i.currency)));
  const mixed = currencies.length > 1;
  const allFree = currentItems.length > 0 && currentItems.every((i) => i.free_shipping);
  const total = currentItems.reduce((n, i) => n + i.price * i.quantity, 0);
  const productsReady = !catalogLoading && !catalogError && currentItems.every((i) => liveProducts[i.id] && i.available);

  // The preview is dropped if the cart total changes; the database recalculates at checkout anyway.
  const applied = coupon && coupon.base === total ? coupon : null;

  async function applyCoupon() {
    setCouponMsg("");
    setCoupon(null);
    if (!code.trim()) return;
    const { data, error: e } = await createClient().rpc("coupon_discount", {
      p_code: code, p_total: Math.round(total * 100) / 100, p_currency: currencies[0],
    });
    if (e) setCouponMsg(couponError(e.message, lang === "ar") ?? t.errGeneric);
    else setCoupon({ code: code.trim().toUpperCase(), off: Number(data), base: total });
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!productsReady) return;
    setBusy(true);
    setError("");
    const requestPayload = {
      items: items.map((i) => ({ product_id: i.id, quantity: i.quantity })),
      name,
      phone,
      city,
      address,
      notes: notes || null,
      payment_method: method,
      coupon: applied?.code ?? null,
    };
    const requestFingerprint = JSON.stringify(requestPayload);
    const savedFingerprint = sessionStorage.getItem("terqa_checkout_request_fingerprint");
    if (!checkoutRequestId.current || savedFingerprint !== requestFingerprint) {
      checkoutRequestId.current = crypto.randomUUID();
    }
    sessionStorage.setItem("terqa_checkout_request_id", checkoutRequestId.current);
    sessionStorage.setItem("terqa_checkout_request_fingerprint", requestFingerprint);
    try {
      const { data, error: rpcErr } = await createClient().rpc(applied ? "place_order_with_coupon" : "place_order", {
        ...(applied ? { p_coupon: applied.code } : {}),
        p_request_id: checkoutRequestId.current,
        p_items: requestPayload.items,
        p_name: name,
        p_phone: phone,
        p_city: city,
        p_address: address,
        p_notes: notes || null,
        p_payment_method: method,
      });
      if (rpcErr) {
        const m = rpcErr.message || "";
        setError(
          couponError(m, lang === "ar") ??
          (m.includes("out_of_stock")
            ? t.errOutOfStock
            : m.includes("product_unavailable")
              ? t.errUnavailable
              : m.includes("mixed_currency")
                ? t.errMixed
                : t.errGeneric),
        );
        setBusy(false);
        return;
      }
      checkoutRequestId.current = null;
      sessionStorage.removeItem("terqa_checkout_request_id");
      sessionStorage.removeItem("terqa_checkout_request_fingerprint");
      clear();
      router.push(`/${lang}/orders/${data}?placed=1`);
    } catch {
      setError(t.errGeneric);
      setBusy(false);
    }
  }

  return (
    <div className="checkout-grid">
      <form className="auth-form" onSubmit={onSubmit}>
        <h2>{t.shipping}</h2>
        <label>
          <span>{t.name}</span>
          <input required autoComplete="name" value={name} onChange={(e) => { checkoutRequestId.current = null; sessionStorage.removeItem("terqa_checkout_request_id"); setName(e.target.value); }} />
        </label>
        <label>
          <span>{t.phone}</span>
          <input required type="tel" dir="ltr" autoComplete="tel" value={phone} onChange={(e) => { checkoutRequestId.current = null; sessionStorage.removeItem("terqa_checkout_request_id"); setPhone(e.target.value); }} />
        </label>
        <label>
          <span>{t.city}</span>
          <input required value={city} onChange={(e) => { checkoutRequestId.current = null; sessionStorage.removeItem("terqa_checkout_request_id"); setCity(e.target.value); }} />
        </label>
        <label>
          <span>{t.address}</span>
          <textarea required rows={3} value={address} onChange={(e) => { checkoutRequestId.current = null; sessionStorage.removeItem("terqa_checkout_request_id"); setAddress(e.target.value); }} />
        </label>
        <label>
          <span>{t.notes}</span>
          <textarea rows={2} value={notes} onChange={(e) => { checkoutRequestId.current = null; sessionStorage.removeItem("terqa_checkout_request_id"); setNotes(e.target.value); }} />
        </label>
        <label>
          <span>{lang === "ar" ? "كود خصم (اختياري)" : "Discount code (optional)"}</span>
          <input dir="ltr" value={code} onChange={(e) => { checkoutRequestId.current = null; sessionStorage.removeItem("terqa_checkout_request_id"); setCode(e.target.value); setCoupon(null); setCouponMsg(""); }} />
          <small>{lang === "ar" ? "أول طلب إلك؟ جرّب WELCOME10" : "First order? Try WELCOME10"}</small>
        </label>
        <button type="button" className="btn btn-line-dark" disabled={!productsReady || mixed} onClick={applyCoupon}>
          {lang === "ar" ? "طبّق الكود" : "Apply code"}
        </button>
        {couponMsg && <p className="auth-msg auth-error" role="alert">{couponMsg}</p>}
        <fieldset className="pay-methods">
          <legend>{t.payMethod}</legend>
          <label className={method === "sham_cash" ? "pay-opt on" : "pay-opt"}>
            <input type="radio" name="pay" checked={method === "sham_cash"} onChange={() => { checkoutRequestId.current = null; sessionStorage.removeItem("terqa_checkout_request_id"); setMethod("sham_cash"); }} />
            <span><strong>{t.payShamName}</strong><small>{t.payShamHelp}</small></span>
          </label>
          <label className={method === "cod" ? "pay-opt on" : "pay-opt"}>
            <input type="radio" name="pay" checked={method === "cod"} onChange={() => { checkoutRequestId.current = null; sessionStorage.removeItem("terqa_checkout_request_id"); setMethod("cod"); }} />
            <span><strong>{t.payCod}</strong><small>{t.payCodHelp}</small></span>
          </label>
        </fieldset>
        {catalogLoading && <p className="pay-note">{lang === "ar" ? "عم نتحقق من الأسعار والتوفر..." : "Checking current prices and availability..."}</p>}
        {catalogError && <p className="auth-msg auth-error" role="alert">{lang === "ar" ? "تعذر التحقق من أسعار المنتجات حالياً. حدّث الصفحة وحاول مرة ثانية." : "Could not verify current product prices. Refresh and try again."}</p>}
        {!catalogLoading && !catalogError && currentItems.some((i) => !i.available) && <p className="auth-msg auth-error" role="alert">{t.errUnavailable}</p>}
        {error && <p className="auth-msg auth-error" role="alert">{error}</p>}
        <p className="pay-note">
          {allFree ? t.shipFree : t.shipCarrier}{" "}
          <a href={`/${lang}/policies`}>{t.policies}</a>
        </p>
        <button type="submit" className="btn btn-gold" disabled={busy || mixed || !productsReady}>
          {busy ? t.placing : t.place}
        </button>
      </form>

      <aside className="order-summary">
        <h2>{t.summary}</h2>
        <ul>
          {currentItems.map((i) => {
            const oldPrice = i.listPrice;
            const discounted = i.price < oldPrice;
            return (
              <li key={i.id}>
                <span>
                  {lang === "ar" ? i.name_ar : i.name_en} × {i.quantity}
                  {i.free_shipping && <small className="free-ship">{lang === "ar" ? "توصيل مجاني لهذا المنتج" : "Free shipping for this product"}</small>}
                </span>
                <span>
                  {discounted && <del className="product-old-price">{formatPrice(oldPrice, i.currency, lang)}</del>}{" "}
                  {formatPrice(i.price * i.quantity, i.currency, lang)}
                </span>
              </li>
            );
          })}
        </ul>
        {mixed ? (
          <p className="auth-msg auth-error">{cartT.mixed}</p>
        ) : (
          <>
            {applied && (
              <p className="review-verified">{lang === "ar" ? "خصم الكود" : "Code discount"} {applied.code}: − {formatPrice(applied.off, currencies[0], lang)}</p>
            )}
            <p className="cart-total">
              {cartT.total}: <strong>{formatPrice(total - (applied?.off ?? 0), currencies[0], lang)}</strong>
            </p>
          </>
        )}
      </aside>
    </div>
  );
}
