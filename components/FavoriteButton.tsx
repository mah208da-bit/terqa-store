"use client";

import { useEffect, useState } from "react";
import { getFavorites, setFavorite } from "@/lib/favorites";

export default function FavoriteButton({ productId, label }: { productId: string; label: string }) {
  const [favorite, setState] = useState(false);

  useEffect(() => {
    getFavorites().then((ids) => setState(ids.includes(productId)));
  }, [productId]);

  async function toggle() {
    const next = !favorite;
    setState(next);
    if (!(await setFavorite(productId, next))) setState(!next);
  }

  return (
    <button
      type="button"
      className={`favorite-toggle${favorite ? " is-favorite" : ""}`}
      aria-label={favorite ? label + " ✓" : label}
      aria-pressed={favorite}
      onClick={toggle}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M20.8 4.7a5.5 5.5 0 0 0-7.8 0L12 5.8l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.4 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z" />
      </svg>
    </button>
  );
}
