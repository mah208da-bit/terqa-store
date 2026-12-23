"use client";

import { useState } from "react";
import { useCart, type CartItem } from "@/components/CartProvider";

export default function AddToCartButton({
  item,
  label,
  addedLabel,
  disabled,
  maxQuantity = 99,
}: {
  item: Omit<CartItem, "quantity">;
  label: string;
  addedLabel: string;
  disabled?: boolean;
  maxQuantity?: number;
}) {
  const { add } = useCart();
  const [done, setDone] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const limit = Math.max(1, Math.min(99, maxQuantity));

  return (
    <div className="detail-cart-controls">
      <div className="detail-quantity" aria-label="Quantity">
        <button type="button" aria-label="Decrease quantity" onClick={() => setQuantity((n) => Math.max(1, n - 1))}>−</button>
        <span>{quantity}</span>
        <button type="button" aria-label="Increase quantity" disabled={quantity >= limit} onClick={() => setQuantity((n) => Math.min(limit, n + 1))}>+</button>
      </div>
      <button
        type="button"
        className="btn btn-gold detail-add-button"
        disabled={disabled}
        onClick={() => {
          add(item, quantity);
          setDone(true);
          window.setTimeout(() => setDone(false), 2000);
        }}
      >
        {done ? addedLabel : label}
      </button>
    </div>
  );
}
