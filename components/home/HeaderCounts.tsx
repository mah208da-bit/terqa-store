"use client";

import { useEffect, useState } from "react";
import { useCart } from "@/components/CartProvider";
import Icon from "@/components/home/Icon";
import { getFavorites } from "@/lib/favorites";

export default function HeaderCounts({ lang }: { lang: string }) {
  const locale: "ar" | "en" = lang === "en" ? "en" : "ar";
  const ar = locale === "ar";
  const { count } = useCart();
  const [favorites, setFavorites] = useState(0);
  useEffect(() => {
    const load = () => getFavorites().then((ids) => setFavorites(ids.length));
    load();
    window.addEventListener("terqa-favorites", load);
    return () => window.removeEventListener("terqa-favorites", load);
  }, []);
  const item = (href: string, icon: string, label: string, badge?: number) => (
    <a href={href} className="lx-action">
      <span className="lx-circle">
        <Icon name={icon} />
        {badge !== undefined && <b>{badge}</b>}
      </span>
      <small>{label}</small>
    </a>
  );
  return (
    <div className="lx-actions">
      {item(`/${locale}/cart`, "cart", ar ? "سلة التسوق" : "Cart", count)}
      {item(`/${locale}/favorites`, "heart", ar ? "المفضلة" : "Favorites", favorites)}
      {item(`/${locale}/account`, "user", ar ? "حسابي" : "Account")}
    </div>
  );
}
