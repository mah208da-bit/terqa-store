"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import CopyButton from "@/components/CopyButton";
import { createClient } from "@/lib/supabase/client";

type Coupon = { code: string; discount_value: number; used: boolean };

export default function RewardCoupons({ lang, points }: { lang: string; points: number }) {
  const ar = lang === "ar";
  const router = useRouter();
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { data } = await createClient().rpc("my_coupons");
    setCoupons((data ?? []) as Coupon[]);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function redeem() {
    if (!window.confirm(ar ? "تبديل 100 نقطة بكود خصم 5$؟" : "Exchange 100 points for a $5 code?")) return;
    setBusy(true);
    setError("");
    const { error: e } = await createClient().rpc("redeem_points");
    if (e) setError(ar ? "ما قدرنا نبدّل النقاط." : "Could not redeem points.");
    else {
      await load();
      router.refresh();
    }
    setBusy(false);
  }

  return (
    <section className="reviews">
      <h2>{ar ? "بدّل نقاطك" : "Redeem your points"}</h2>
      <p>{ar ? "كل 100 نقطة = كود خصم 5$ للطلبات بالدولار." : "100 points = a $5 code for USD orders."}</p>
      <button type="button" className="btn btn-gold" disabled={busy || points < 100} onClick={redeem}>
        {points < 100 ? (ar ? `ناقصك ${100 - points} نقطة` : `${100 - points} points to go`) : ar ? "بدّل 100 نقطة" : "Redeem 100 points"}
      </button>
      {error && <p className="auth-msg auth-error" role="alert">{error}</p>}
      <ul>
        {coupons.map((c) => (
          <li key={c.code}>
            <strong dir="ltr">{c.code}</strong> · ${Number(c.discount_value)}{" "}
            {c.used ? <small>{ar ? "مستعمل" : "Used"}</small> : <CopyButton text={c.code} label={ar ? "نسخ" : "Copy"} doneLabel={ar ? "تم النسخ" : "Copied"} />}
          </li>
        ))}
      </ul>
    </section>
  );
}
