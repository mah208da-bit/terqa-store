"use client";

import { useCart } from "@/components/CartProvider";

export default function CartLink({ lang, label }: { lang: string; label: string }) {
  const { count } = useCart();
  return (
    <a href={`/${lang}/cart`} className="cart" aria-label={label} title={label}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 4h2l2.1 11.1a2 2 0 0 0 2 1.6h8.8a2 2 0 0 0 1.9-1.4L22 8H6" />
        <circle cx="10" cy="20" r="1.2" />
        <circle cx="18" cy="20" r="1.2" />
      </svg>
      <span className="cart-count">{count}</span>
    </a>
  );
}
