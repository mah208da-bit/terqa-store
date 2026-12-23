"use client";

import { useEffect, useState } from "react";
import { useCart, type CartItem } from "@/components/CartProvider";

const FAVORITES_KEY = "terqa-favorites-v1";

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
  const [favorite, setFavorite] = useState(false);

  useEffect(() => {
    try {
      const ids = JSON.parse(localStorage.getItem(FAVORITES_KEY) || "[]");
      setFavorite(Array.isArray(ids) && ids.includes(item.id));
    } catch {
      setFavorite(false);
    }
  }, [item.id]);

  function toggleFavorite() {
    try {
      const parsed = JSON.parse(localStorage.getItem(FAVORITES_KEY) || "[]");
      const ids: string[] = Array.isArray(parsed) ? parsed : [];
      const next = favorite ? ids.filter((id) => id !== item.id) : [...ids.filter((id) => id !== item.id), item.id];
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
      setFavorite(!favorite);
    } catch {
      setFavorite(!favorite);
    }
  }

  return (
    <>
      <button
        type="button"
        className={`favorite-toggle${favorite ? " is-favorite" : ""}`}
        aria-label={favorite ? (favoriteLabel + " ✓") : favoriteLabel}
        aria-pressed={favorite}
        onClick={toggleFavorite}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M20.8 4.7a5.5 5.5 0 0 0-7.8 0L12 5.8l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.4 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z" />
        </svg>
      </button>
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
