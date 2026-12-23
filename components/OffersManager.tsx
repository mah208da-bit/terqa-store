"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { offerEndsAt } from "@/lib/offers";
import { formatPrice } from "@/lib/format";

export type OfferRow = {
  id: string; name_ar: string; name_en: string; price: number; currency: string;
  discount_type: string | null; discount_value: number | null;
  discount_starts_on: string | null; discount_ends_on: string | null;
};

const utcDay = (plus = 0) => new Date(Date.now() + plus * 86400000).toISOString().slice(0, 10);

export default function OffersManager({ lang, products }: { lang: string; products: OfferRow[] }) {
  const ar = lang === "ar";
  const router = useRouter();
  const [picked, setPicked] = useState<string[]>([]);
  const [type, setType] = useState("percentage");
  const [value, setValue] = useState("10");
  const [start, setStart] = useState(utcDay());
  const [end, setEnd] = useState(utcDay());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const endText = (day: string) =>
    new Date(offerEndsAt(day)).toLocaleString(ar ? "ar-SY-u-nu-latn" : "en-GB", { timeZone: "Asia/Damascus", dateStyle: "medium", timeStyle: "short" });

  async function save(patch: Record<string, unknown>) {
    setBusy(true);
    setMessage("");
    const { data, error } = await createClient().from("products").update(patch).in("id", picked).select("id");
    setBusy(false);
    if (error || data?.length !== picked.length) {
      setMessage(ar ? "ما انحفظ العرض. جرّب مرة تانية." : "Could not save. Please try again.");
      return;
    }
    setPicked([]);
    setMessage(ar ? "تم الحفظ." : "Saved.");
    router.refresh();
  }

  function apply(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(value);
    const tooBig = type === "percentage" ? n >= 100 : products.some((p) => picked.includes(p.id) && n >= Number(p.price));
    if (!picked.length) return setMessage(ar ? "اختار منتج واحد على الأقل." : "Pick at least one product.");
    if (!(n > 0) || tooBig) return setMessage(ar ? "قيمة الخصم لازم تكون أكبر من صفر وأقل من السعر." : "Discount must be above zero and below the price.");
    if (end < start || end < utcDay()) return setMessage(ar ? "تاريخ النهاية مو صح." : "Check the end date.");
    save({ discount_type: type, discount_value: n, discount_starts_on: start, discount_ends_on: end });
  }

  return (
    <form className="auth-form admin-form" onSubmit={apply}>
      <label>
        <span>{ar ? "نوع الخصم" : "Discount type"}</span>
        <select value={type} onChange={(e) => setType(e.target.value)}>
          <option value="percentage">{ar ? "نسبة مئوية" : "Percentage"}</option>
          <option value="fixed">{ar ? "قيمة ثابتة" : "Fixed amount"}</option>
        </select>
      </label>
      <label>
        <span>{ar ? "قيمة الخصم" : "Value"}</span>
        <input type="number" min="0.01" step="0.01" dir="ltr" required value={value} onChange={(e) => setValue(e.target.value)} />
      </label>
      <button type="button" className="btn btn-line-dark" onClick={() => { setStart(utcDay()); setEnd(utcDay()); }}>
        {ar ? "عرض اليوم" : "Today only"}
      </button>
      <label>
        <span>{ar ? "البداية" : "Starts"}</span>
        <input type="date" required value={start} onChange={(e) => setStart(e.target.value)} />
      </label>
      <label>
        <span>{ar ? "النهاية" : "Ends"}</span>
        <input type="date" required value={end} onChange={(e) => setEnd(e.target.value)} />
        {end && <small>{ar ? "بينتهي بتوقيت سوريا: " : "Ends (Syria time): "}{endText(end)}</small>}
      </label>
      <ul className="admin-list">
        {products.map((p) => (
          <li key={p.id}>
            <label className="admin-check">
              <input type="checkbox" checked={picked.includes(p.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, p.id] : picked.filter((id) => id !== p.id))} />
              <span>
                {ar ? p.name_ar : p.name_en} · {formatPrice(Number(p.price), p.currency, lang as "ar" | "en")}
                {p.discount_type && (
                  <small> · {ar ? "خصم" : "Discount"} {p.discount_value}{p.discount_type === "percentage" ? "%" : ""} {p.discount_ends_on && `→ ${p.discount_ends_on}`}</small>
                )}
              </span>
            </label>
          </li>
        ))}
      </ul>
      {message && <p className="auth-msg" role="status">{message}</p>}
      <div className="account-actions">
        <button type="submit" className="btn btn-gold" disabled={busy}>{ar ? "طبّق الخصم" : "Apply discount"}</button>
        <button type="button" className="btn btn-danger" disabled={busy || !picked.length} onClick={() => save({ discount_type: null, discount_value: null, discount_starts_on: null, discount_ends_on: null })}>
          {ar ? "شيل الخصم" : "Remove discount"}
        </button>
      </div>
    </form>
  );
}
