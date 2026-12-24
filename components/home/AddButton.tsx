"use client";

import { useState } from "react";
import { useCart, type CartItem } from "@/components/CartProvider";
import Icon from "@/components/home/Icon";

export default function AddButton({ item, disabled, ar }: { item: Omit<CartItem, "quantity">; disabled: boolean; ar: boolean }) {
  const { add } = useCart();
  const [added, setAdded] = useState(false);
  return (
    <button
      type="button"
      className="lx-gold lx-add"
      disabled={disabled}
      onClick={() => {
        add(item, 1);
        setAdded(true);
        window.setTimeout(() => setAdded(false), 1500);
      }}
    >
      <Icon name="cart" />
      {disabled ? (ar ? "نفد المخزون" : "Sold out") : added ? (ar ? "تمت الإضافة ✓" : "Added ✓") : ar ? "أضف إلى السلة" : "Add to cart"}
    </button>
  );
}
