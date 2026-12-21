"use client";

import { useCart } from "@/components/CartProvider";
import { formatPrice } from "@/lib/format";
import type { Locale } from "@/lib/dictionary";

type Strings = Record<string, string>;

export default function CartView({ lang, t }: { lang: Locale; t: Strings }) {
  const { items, ready, setQuantity, remove } = useCart();

  if (!ready) return null;

  if (items.length === 0) {
    return (
      <div>
        <p className="admin-empty">{t.empty}</p>
        <p className="auth-switch">
          <a href={`/${lang}`}>{t.continue}</a>
        </p>
      </div>
    );
  }

  const currencies = Array.from(new Set(items.map((i) => i.currency)));
  const mixed = currencies.length > 1;
  const total = items.reduce((n, i) => n + i.price * i.quantity, 0);

  return (
    <div>
      <ul className="admin-list">
        {items.map((i) => (
          <li key={i.id}>
            {i.image_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="admin-thumb" src={i.image_url} alt="" />
            ) : (
              <span className="admin-thumb admin-thumb-empty" aria-hidden="true" />
            )}
            <div className="admin-item">
              <a href={`/${lang}/product/${i.slug}`}>
                <strong>{lang === "ar" ? i.name_ar : i.name_en}</strong>
              </a>
              <span>{formatPrice(i.price, i.currency, lang)}</span>
            </div>
            <div className="qty">
              <button type="button" aria-label="-" onClick={() => setQuantity(i.id, i.quantity - 1)}>
                −
              </button>
              <span aria-label={t.quantity}>{i.quantity}</span>
              <button type="button" aria-label="+" onClick={() => setQuantity(i.id, i.quantity + 1)}>
                +
              </button>
            </div>
            <button type="button" className="link-btn" onClick={() => remove(i.id)}>
              {t.remove}
            </button>
          </li>
        ))}
      </ul>

      {mixed ? (
        <p className="auth-msg auth-error" role="alert">
          {t.mixed}
        </p>
      ) : (
        <p className="cart-total">
          {t.total}: <strong>{formatPrice(total, currencies[0], lang)}</strong>
        </p>
      )}

      <div className="account-actions">
        {!mixed && (
          <a className="btn btn-gold" href={`/${lang}/checkout`}>
            {t.checkout}
          </a>
        )}
        <a className="btn btn-line-dark" href={`/${lang}`}>
          {t.continue}
        </a>
      </div>
    </div>
  );
}
