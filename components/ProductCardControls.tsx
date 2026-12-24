"use client";

import { useState } from "react";
import FavoriteButton from "@/components/FavoriteButton";
import { useCart, type CartItem } from "@/components/CartProvider";

export default function ProductCardControls({
  item,
  disabled,
  addLabel,
  addedLabel,
  favoriteLabel,
}: {
  item: Omit<CartItem, "quantity">;
  disabled: boolean;
  addLabel: string;
  addedLabel: string;
  favoriteLabel: string;
}) {
  const { add } = useCart();
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  return (
    <>
      <FavoriteButton productId={item.id} label={favoriteLabel} />
      <div className="product-card-controls">
        <div className="product-quantity" aria-label="Quantity">
          <button type="button" aria-label="Decrease quantity" onClick={() => setQuantity((n) => Math.max(1, n - 1))}>−</button>
          <span>{quantity}</span>
          <button type="button" aria-label="Increase quantity" onClick={() => setQuantity((n) => Math.min(99, n + 1))}>+</button>
        </div>
        <button
          type="button"
          className="product-add-button"
          disabled={disabled}
          onClick={() => {
            add(item, quantity);
            setAdded(true);
            window.setTimeout(() => setAdded(false), 1800);
          }}
        >
          {added ? addedLabel : addLabel}
        </button>
      </div>
    </>
  );
}
