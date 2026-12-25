import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { dictionary, isLocale } from "@/lib/dictionary";
import { formatPrice } from "@/lib/format";
import { orderCode } from "@/lib/orderCode";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

type PublicOrder = {
  name: string; status: keyof (typeof dictionary)["ar"]["orders"]; created_at: string;
  total: number; currency: string; paid: boolean; company: string | null; tracking: string | null;
  items: { name: string; quantity: number }[];
};

/** Where the parcel QR leads. Staff go on to the full order page. */
export default async function ParcelPage({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang, id } = await params;
  if (!isLocale(lang) || !/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const ar = lang === "ar";
  const t = dictionary[lang].orders;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) {
    const { data: staff } = await supabase.rpc("can_manage_orders");
    if (staff) redirect(`/${lang}/admin/orders/${id}`);
  }
  const { data } = await supabase.rpc("public_order", { p_id: id });
  const o = data as PublicOrder | null;
  if (!o) notFound();

  return (
    <main className="tq-scan">
      <div className="tq-scan-inner">
        <a className="tq-scan-back" href={`/${lang}`}>{ar ? "→ المتجر" : "← Store"}</a>
        <header>
          <span>TERQA · ترقا</span>
          <h1>{t.order} <bdi>#{orderCode(id)}</bdi></h1>
          <b>{t[o.status] ?? o.status}</b>
        </header>
        <section>
          <h2>{ar ? "صاحب الطلب" : "Customer"}</h2>
          <strong>{o.name}</strong>
          <p><bdi dir="ltr">{new Date(o.created_at).toLocaleDateString("en-GB", { timeZone: "Asia/Damascus" })}</bdi></p>
        </section>
        <section>
          <h2>{ar ? "تفاصيل الطلب" : "Order details"}</h2>
          <ul>{o.items.map((i, n) => <li key={n}><span>{i.name}</span><b>× {i.quantity}</b></li>)}</ul>
          <div className="tq-scan-total">
            <span>{o.paid ? (ar ? "مدفوع ✓" : "Paid ✓") : ar ? "المبلغ" : "Amount"}</span>
            <strong>{formatPrice(Number(o.total), o.currency, lang)}</strong>
          </div>
        </section>
        {(o.company || o.tracking) && (
          <section>
            <h2>{ar ? "الشحن" : "Shipping"}</h2>
            <strong>{o.company}</strong>
            {o.tracking && <p>{ar ? "رقم البوليصة" : "Waybill"}: <bdi dir="ltr">{o.tracking}</bdi></p>}
          </section>
        )}
      </div>
    </main>
  );
}
