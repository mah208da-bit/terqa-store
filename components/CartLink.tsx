"use client";

import { useCart } from "@/components/CartProvider";

export default function CartLink({ lang, label }: { lang: string; label: string }) {
  const { count } = useCart();
  return (
    <a href={`/${lang}/cart`} className="cart">
      {label}
      <span className="cart-count">{count}</span>
    </a>
  );
}
