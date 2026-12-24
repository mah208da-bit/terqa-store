import { notFound } from "next/navigation";
import MoveOrderToTrashButton from "@/components/MoveOrderToTrashButton";
import OrderShippingForm from "@/components/OrderShippingForm";
import OrderStatusSelect from "@/components/OrderStatusSelect";
import { requireOrderManager } from "@/lib/admin";
import { dictionary, isLocale } from "@/lib/dictionary";
import { formatPrice } from "@/lib/format";
import { orderCode } from "@/lib/orderCode";

export const dynamic = "force-dynamic";

export default async function AdminOrder({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang, id } = await params;
  if (!isLocale(lang)) notFound();
  const ar = lang === "ar";
  const t = dictionary[lang].orders;
  const { supabase } = await requireOrderManager(lang);
  const [{ data: o }, { data: companies }] = await Promise.all([
    supabase.from("orders").select("*, order_items(product_name, quantity)").eq("id", id).is("deleted_at", null).maybeSingle(),
    supabase.from("shipping_companies").select("id, name, phone, tracking_url").eq("is_active", true).order("name"),
  ]);
  if (!o) notFound();
  const labels = { pending: t.pending, confirmed: t.confirmed, shipped: t.shipped, in_transit: t.in_transit, delivered: t.delivered, cancelled: t.cancelled };

  return (
    <main className="admin-wrap">
      <p><a href={`/${lang}/admin/orders`}>{ar ? "→ كل الطلبات" : "← All orders"}</a></p>
      <h1>{t.order} #{orderCode(o.id)}</h1>
      <ul className="admin-list">
        <li>
          <div className="admin-item">
            <strong>{o.shipping_name} · {formatPrice(Number(o.total), o.currency, lang)}</strong>
            <span><bdi dir="ltr">{o.shipping_phone}</bdi></span>
            <span>{o.shipping_city}، {o.shipping_address}</span>
            <span>{(o.order_items as { product_name: string; quantity: number }[]).map((i) => `${i.product_name} × ${i.quantity}`).join("، ")}</span>
            <span>{o.payment_method === "sham_cash" ? t.methodSham : t.methodCod}{o.payment_reference ? ` · ${t.refShown}: ${o.payment_reference}` : ""}</span>
            {o.notes && <span>{o.notes}</span>}
          </div>
          <label className="tq-field">{ar ? "حالة الطلب" : "Order status"}
            <OrderStatusSelect orderId={o.id} value={o.status} options={["pending", "confirmed", "shipped", "in_transit", "delivered", "cancelled"]} labels={labels} savedLabel={t.saved} errorLabel={t.error} />
          </label>
          <label className="tq-field">{ar ? "حالة الدفع" : "Payment"}
            <OrderStatusSelect orderId={o.id} field="payment_status" value={o.payment_status} options={["unpaid", "submitted", "paid"]} labels={{ unpaid: t.unpaid, submitted: t.submitted, paid: t.paid }} savedLabel={t.saved} errorLabel={t.error} />
          </label>
          <a className="tq-gold" href={`/${lang}/admin/orders/${o.id}/label`}>{ar ? "🖨 طباعة ملصق الطرد" : "🖨 Print parcel label"}</a>
          <MoveOrderToTrashButton orderId={o.id} lang={lang} />
        </li>
      </ul>
      <OrderShippingForm orderId={o.id} lang={lang} companies={companies ?? []} initial={o} />
    </main>
  );
}
