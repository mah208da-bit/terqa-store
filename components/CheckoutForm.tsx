"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "@/components/CartProvider";
import { createClient } from "@/lib/supabase/client";
import { formatPrice } from "@/lib/format";
import type { Locale } from "@/lib/dictionary";

type Strings = Record<string, string>;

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
  const { items, ready, clear } = useCart();
  const [name, setName] = useState(defaultName);
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [method, setMethod] = useState<"cod" | "sham_cash">("cod");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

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

  const currencies = Array.from(new Set(items.map((i) => i.currency)));
  const mixed = currencies.length > 1;
  const allFree = items.every((i) => i.free_shipping);
  const total = items.reduce((n, i) => n + i.price * i.quantity, 0);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { data, error: rpcErr } = await createClient().rpc("place_order", {
        p_items: items.map((i) => ({ product_id: i.id, quantity: i.quantity })),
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
          m.includes("out_of_stock")
            ? t.errOutOfStock
            : m.includes("product_unavailable")
              ? t.errUnavailable
              : m.includes("mixed_currency")
                ? t.errMixed
                : t.errGeneric,
        );
        setBusy(false);
        return;
      }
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
          <input required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          <span>{t.phone}</span>
          <input required type="tel" dir="ltr" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </label>
        <label>
          <span>{t.city}</span>
          <input required value={city} onChange={(e) => setCity(e.target.value)} />
        </label>
        <label>
          <span>{t.address}</span>
          <textarea required rows={3} value={address} onChange={(e) => setAddress(e.target.value)} />
        </label>
        <label>
          <span>{t.notes}</span>
          <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </label>
        <fieldset className="pay-methods">
          <legend>{t.payMethod}</legend>
          <label className={method === "sham_cash" ? "pay-opt on" : "pay-opt"}>
            <input
              type="radio"
              name="pay"
              checked={method === "sham_cash"}
              onChange={() => setMethod("sham_cash")}
            />
            <span>
              <strong>{t.payShamName}</strong>
              <small>{t.payShamHelp}</small>
            </span>
          </label>
          <label className={method === "cod" ? "pay-opt on" : "pay-opt"}>
            <input
              type="radio"
              name="pay"
              checked={method === "cod"}
              onChange={() => setMethod("cod")}
            />
            <span>
              <strong>{t.payCod}</strong>
              <small>{t.payCodHelp}</small>
            </span>
          </label>
        </fieldset>
        {error && (
          <p className="auth-msg auth-error" role="alert">
            {error}
          </p>
        )}
        <p className="pay-note">
          {allFree ? t.shipFree : t.shipCarrier}{" "}
          <a href={`/${lang}/policies`}>{t.policies}</a>
        </p>
        <button type="submit" className="btn btn-gold" disabled={busy || mixed}>
          {busy ? t.placing : t.place}
        </button>
      </form>

      <aside className="order-summary">
        <h2>{t.summary}</h2>
        <ul>
          {items.map((i) => (
            <li key={i.id}>
              <span>
                {lang === "ar" ? i.name_ar : i.name_en} × {i.quantity}
              </span>
              <span>{formatPrice(i.price * i.quantity, i.currency, lang)}</span>
            </li>
          ))}
        </ul>
        {mixed ? (
          <p className="auth-msg auth-error">{cartT.mixed}</p>
        ) : (
          <p className="cart-total">
            {cartT.total}: <strong>{formatPrice(total, currencies[0], lang)}</strong>
          </p>
        )}
      </aside>
    </div>
  );
}
