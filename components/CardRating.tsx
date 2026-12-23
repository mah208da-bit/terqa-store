"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Summary = { product_id: string; average: number; total: number };

// One request per page view, shared by every card.
let cache: { at: number; rows: Promise<Summary[]> } | null = null;
function summaries() {
  if (!cache || Date.now() - cache.at > 30000) {
    const rows = Promise.resolve(createClient().rpc("review_summaries"))
      .then(({ data }) => (data ?? []) as Summary[])
      .catch(() => []);
    cache = { at: Date.now(), rows };
  }
  return cache.rows;
}

export default function CardRating({ productId }: { productId: string }) {
  const [summary, setSummary] = useState<Summary | null>(null);
  useEffect(() => {
    summaries().then((rows) => setSummary(rows.find((r) => r.product_id === productId) ?? null));
  }, [productId]);
  if (!summary) return null;
  return (
    <p className="card-rating">
      <span aria-hidden="true">★</span> {Number(summary.average).toFixed(1)} ({summary.total})
    </p>
  );
}
