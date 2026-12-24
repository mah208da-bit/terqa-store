"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function StockAdjust({ lang, productId }: { lang: string; productId: string }) {
  const ar = lang === "ar";
  const router = useRouter();
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function change(sign: 1 | -1) {
    const n = Number(amount);
    if (!Number.isInteger(n) || n <= 0) return setError(ar ? "اكتب عدد صحيح." : "Enter a whole number.");
    setBusy(true);
    setError("");
    const { error: e } = await createClient().rpc("adjust_stock", { p_product: productId, p_delta: sign * n });
    setBusy(false);
    if (e) return setError(ar ? "ما انحفظ. الكمية ما بتصير أقل من صفر." : "Not saved. Stock cannot go below zero.");
    setAmount("");
    router.refresh();
  }

  return (
    <div className="stock-adjust">
      <input type="number" min="1" step="1" dir="ltr" inputMode="numeric" aria-label={ar ? "الكمية" : "Amount"} placeholder={ar ? "العدد" : "Qty"} value={amount} onChange={(e) => setAmount(e.target.value)} />
      <button type="button" className="btn btn-gold" disabled={busy} onClick={() => change(1)}>{ar ? "+ زيد" : "+ Add"}</button>
      <button type="button" className="btn btn-line-dark" disabled={busy} onClick={() => change(-1)}>{ar ? "− نقّص" : "− Remove"}</button>
      {error && <small className="stock-out" role="alert">{error}</small>}
    </div>
  );
}
