"use client";

import { useEffect, useState } from "react";
import { offerEndsAt } from "@/lib/offers";

export default function Countdown({ endsOn, lang }: { endsOn: string | null | undefined; lang: string }) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    if (!endsOn) return;
    const tick = () => setLeft(offerEndsAt(endsOn) - Date.now());
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [endsOn]);
  if (left === null) return null;
  const ar = lang === "ar";
  if (left <= 0) return <p className="countdown">{ar ? "انتهى العرض" : "Offer ended"}</p>;
  const total = Math.floor(left / 1000);
  const two = (n: number) => String(n).padStart(2, "0");
  const days = Math.floor(total / 86400);
  return (
    <p className="countdown">
      {ar ? "بينتهي العرض بعد" : "Offer ends in"}{" "}
      {days > 0 && <b>{ar ? `${days} يوم و` : `${days}d `}</b>}
      <b dir="ltr">{two(Math.floor(total / 3600) % 24)}:{two(Math.floor(total / 60) % 60)}:{two(total % 60)}</b>
    </p>
  );
}
