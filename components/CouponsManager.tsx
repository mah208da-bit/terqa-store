"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export type CouponRow = {
  id: string; code: string; discount_type: string; discount_value: number; min_total: number;
  first_order_only: boolean; max_uses: number | null; ends_on: string | null; is_active: boolean;
};

export default function CouponsManager({ lang, coupons }: { lang: string; coupons: CouponRow[] }) {
  const ar = lang === "ar";
  const router = useRouter();
  const [code, setCode] = useState("");
  const [type, setType] = useState("percentage");
  const [value, setValue] = useState("10");
  const [min, setMin] = useState("");
  const [uses, setUses] = useState("");
  const [ends, setEnds] = useState("");
  const [first, setFirst] = useState(false);
  const [message, setMessage] = useState("");

  async function done(result: PromiseLike<{ error: unknown }>) {
    const { error } = await result;
    setMessage(error ? (ar ? "ما انحفظ. تأكد إنه الكود مو مكرر والقيمة صح." : "Not saved. Check the code is unique and the value is valid.") : ar ? "تم الحفظ." : "Saved.");
    if (!error) router.refresh();
    return !error;
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const ok = await done(createClient().from("coupons").insert({
      code: code.trim().toUpperCase(), discount_type: type, discount_value: Number(value),
      min_total: Number(min) || 0, max_uses: uses ? Number(uses) : null, ends_on: ends || null, first_order_only: first,
    }));
    if (ok) setCode("");
  }

  return (
    <>
      <form className="auth-form admin-form" onSubmit={add}>
        <label><span>{ar ? "الكود (أحرف إنكليزية وأرقام)" : "Code"}</span><input required dir="ltr" pattern="[A-Za-z0-9\-]{3,24}" value={code} onChange={(e) => setCode(e.target.value)} /></label>
        <label><span>{ar ? "نوع الخصم" : "Type"}</span>
          <select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="percentage">{ar ? "نسبة مئوية" : "Percentage"}</option>
            <option value="fixed">{ar ? "مبلغ بالدولار" : "Fixed USD"}</option>
          </select></label>
        <label><span>{ar ? "القيمة" : "Value"}</span><input required type="number" min="0.01" step="0.01" max={type === "percentage" ? 99 : undefined} dir="ltr" value={value} onChange={(e) => setValue(e.target.value)} /></label>
        <label><span>{ar ? "أقل قيمة طلب بالدولار (اختياري)" : "Minimum USD (optional)"}</span><input type="number" min="0" step="0.01" dir="ltr" value={min} onChange={(e) => setMin(e.target.value)} /></label>
        <label><span>{ar ? "عدد مرات الاستخدام الكلي (اختياري)" : "Total uses (optional)"}</span><input type="number" min="1" step="1" dir="ltr" value={uses} onChange={(e) => setUses(e.target.value)} /></label>
        <label><span>{ar ? "آخر يوم (اختياري)" : "Last day (optional)"}</span><input type="date" value={ends} onChange={(e) => setEnds(e.target.value)} /></label>
        <label className="admin-check"><input type="checkbox" checked={first} onChange={(e) => setFirst(e.target.checked)} /><span>{ar ? "لأول طلب بس" : "First order only"}</span></label>
        {message && <p className="auth-msg" role="status">{message}</p>}
        <button type="submit" className="btn btn-gold">{ar ? "أضف الكود" : "Add code"}</button>
      </form>
      <ul className="admin-list">
        {coupons.map((c) => (
          <li key={c.id}>
            <div className="admin-item">
              <strong dir="ltr">{c.code}</strong>
              <span>
                {c.discount_value}{c.discount_type === "percentage" ? "%" : "$"}
                {c.first_order_only && (ar ? " · أول طلب" : " · first order")}
                {c.ends_on && ` · → ${c.ends_on}`}
                {!c.is_active && (ar ? " · موقوف" : " · off")}
              </span>
            </div>
            <button type="button" className="btn btn-line-dark" onClick={() => done(createClient().from("coupons").update({ is_active: !c.is_active }).eq("id", c.id))}>
              {c.is_active ? (ar ? "إيقاف" : "Disable") : ar ? "تفعيل" : "Enable"}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
