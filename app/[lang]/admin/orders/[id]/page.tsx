import { notFound } from "next/navigation";
import MoveOrderToTrashButton from "@/components/MoveOrderToTrashButton";
import OrderShippingForm from "@/components/OrderShippingForm";
import OrderStatusSelect from "@/components/OrderStatusSelect";
import { requirePermission } from "@/lib/admin";
import { dictionary, isLocale } from "@/lib/dictionary";
import { formatPrice } from "@/lib/format";
import { orderCode } from "@/lib/orderCode";

export const dynamic = "force-dynamic";

export default async function AdminOrder({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang, id } = await params;
  if (!isLocale(lang)) notFound();
  const ar = lang === "ar";
  const t = dictionary[lang].orders;
  const { supabase } = await requirePermission(lang, "orders");
  const [{ data: o }, { data: companies }] = await Promise.all([
    supabase.from("orders").select("*, order_items(product_name, quantity)").eq("id", id).is("deleted_at", null).maybeSingle(),
    supabase.from("shipping_companies").select("id, name, phone, tracking_url").eq("is_active", true).order("name"),
  ]);
  if (!o) notFound();
  const labels = { pending: t.pending, confirmed: t.confirmed, shipped: t.shipped, in_transit: t.in_transit, delivered: t.delivered, cancelled: t.cancelled };

  const items = o.order_items as { product_name: string; quantity: number }[];
  const phone = String(o.shipping_phone ?? "");
  const wa = phone.replace(/[^0-9]/g, "").replace(/^00/, "").replace(/^09/, "9639");
  const paid = o.payment_status === "paid";

  return (
    <main className="tq-scan">
      <div className="tq-scan-inner">
        <a className="tq-scan-back" href={`/${lang}/admin/orders`}>{ar ? "→ كل الطلبات" : "← All orders"}</a>
        <header>
          <span>TERQA · ترقا</span>
          <h1>{t.order} <bdi>#{orderCode(o.id)}</bdi></h1>
          <b>{labels[o.status as keyof typeof labels] ?? o.status}</b>
        </header>

        <section>
          <h2>{ar ? "الزبون" : "Customer"}</h2>
          <strong>{o.shipping_name}</strong>
          <p><bdi dir="ltr">{phone}</bdi></p>
          <p>{o.shipping_city}، {o.shipping_address}</p>
          <div className="tq-scan-actions">
            <a href={`tel:${phone.replace(/\s/g, "")}`}>{ar ? "📞 اتصل" : "📞 Call"}</a>
            <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer">{ar ? "💬 واتساب" : "💬 WhatsApp"}</a>
          </div>
        </section>

        <section>
          <h2>{ar ? "الطلب" : "Items"}</h2>
          <ul>{items.map((i, n) => <li key={n}><span>{i.product_name}</span><b>× {i.quantity}</b></li>)}</ul>
          <div className="tq-scan-total">
            <span>{paid ? (ar ? "مدفوع ✓" : "Paid ✓") : ar ? "المبلغ" : "Amount"}</span>
            <strong>{formatPrice(Number(o.total), o.currency, lang)}</strong>
          </div>
          <p>{o.payment_method === "sham_cash" ? t.methodSham : t.methodCod}{o.payment_reference ? ` · ${t.refShown}: ${o.payment_reference}` : ""}</p>
          {o.notes && <p>{o.notes}</p>}
        </section>

        {(o.shipping_company_name || o.shipping_tracking_number) && (
          <section>
            <h2>{ar ? "الشحن" : "Shipping"}</h2>
            <strong>{o.shipping_company_name}</strong>
            {o.shipping_company_phone && <p><bdi dir="ltr">{o.shipping_company_phone}</bdi></p>}
            {o.shipping_tracking_number && <p>{ar ? "رقم البوليصة" : "Waybill"}: <bdi dir="ltr">{o.shipping_tracking_number}</bdi></p>}
            {o.shipping_expected_date && <p>{ar ? "موعد الوصول المتوقع" : "Expected"}: <bdi dir="ltr">{o.shipping_expected_date}</bdi></p>}
            {o.shipping_tracking_url && /^https?:/.test(o.shipping_tracking_url) && <p><a href={o.shipping_tracking_url} target="_blank" rel="noopener noreferrer">{ar ? "تتبع الشحنة ↗" : "Track ↗"}</a></p>}
          </section>
        )}

        <section>
          <h2>{ar ? "تحديث الحالة" : "Update"}</h2>
          <label className="tq-field">{ar ? "حالة الطلب" : "Order status"}
            <OrderStatusSelect orderId={o.id} value={o.status} options={["pending", "confirmed", "shipped", "in_transit", "delivered", "cancelled"]} labels={labels} savedLabel={t.saved} errorLabel={t.error} />
          </label>
          <label className="tq-field">{ar ? "حالة الدفع" : "Payment"}
            <OrderStatusSelect orderId={o.id} field="payment_status" value={o.payment_status} options={["unpaid", "submitted", "paid"]} labels={{ unpaid: t.unpaid, submitted: t.submitted, paid: t.paid }} savedLabel={t.saved} errorLabel={t.error} />
          </label>
          <a className="tq-gold" href={`/${lang}/admin/orders/${o.id}/label`}>{ar ? "🖨 طباعة الباركود" : "🖨 Print barcode"}</a>
          <MoveOrderToTrashButton orderId={o.id} lang={lang} />
        </section>

        <details>
          <summary>{ar ? "تعديل بيانات الشحن" : "Edit shipping details"}</summary>
          <OrderShippingForm orderId={o.id} lang={lang} companies={companies ?? []} initial={o} />
        </details>
      </div>
    </main>
  );
}
