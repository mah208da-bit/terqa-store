"use client";

import { useState } from "react";
import { useCart, type CartItem } from "@/components/CartProvider";

export default function AddToCartButton({
  item,
  label,
  addedLabel,
  disabled,
}: {
  item: Omit<CartItem, "quantity">;
  label: string;
  addedLabel: string;
  disabled?: boolean;
}) {
  const { add } = useCart();
  const [done, setDone] = useState(false);

  return (
    <button
      type="button"
      className="btn btn-gold"
      disabled={disabled}
      onClick={() => {
        add(item, 1);
        setDone(true);
        setTimeout(() => setDone(false), 2000);
      }}
    >
      {done ? addedLabel : label}
    </button>
  );
}
