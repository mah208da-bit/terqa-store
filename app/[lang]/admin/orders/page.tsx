import { notFound } from "next/navigation";
import OrderStatusSelect from "@/components/OrderStatusSelect";
import { requireAdmin } from "@/lib/admin";
import { dictionary, isLocale } from "@/lib/dictionary";
import { formatPrice } from "@/lib/format";

export const dynamic = "force-dynamic";

type Item = { product_name: string; quantity: number };

export default async function AdminOrders({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = dictionary[lang].orders;
  const { supabase } = await requireAdmin(lang);

  const { data } = await supabase
    .from("orders")
    .select(
      "id, status, payment_method, payment_status, payment_reference, total, currency, created_at, shipping_name, shipping_phone, shipping_city, shipping_address, notes, order_items(product_name, quantity)",
    )
    .order("created_at", { ascending: false })
    .limit(100);
  const orders = data ?? [];
  const labels = {
    pending: t.pending,
    confirmed: t.confirmed,
    shipped: t.shipped,
    delivered: t.delivered,
    cancelled: t.cancelled,
  };

  return (
    <main className="admin-wrap">
      <a className="auth-brand" href={`/${lang}/admin`}>
        {dictionary[lang].admin.back}
      </a>
      <h1>{t.all}</h1>
      {orders.length === 0 ? (
        <p className="admin-empty">{t.emptyAdmin}</p>
      ) : (
        <ul className="admin-list orders-list">
          {orders.map((o) => (
            <li key={o.id}>
              <div className="admin-item">
                <strong>
                  #{o.id.slice(0, 8)} · {formatPrice(Number(o.total), o.currency, lang)}
                </strong>
                <span>
                  {t.customer}: {o.shipping_name} · {o.shipping_phone}
                </span>
                <span>
                  {o.shipping_city}، {o.shipping_address}
                </span>
                <span>
                  {((o.order_items ?? []) as Item[])
                    .map((i) => `${i.product_name} × ${i.quantity}`)
                    .join("، ")}
                </span>
                <span>
                  {o.payment_method === "sham_cash" ? t.methodSham : t.methodCod}
                  {o.payment_reference && (
                    <>
                      {" · "}
                      {t.refShown}: <span dir="ltr">{o.payment_reference}</span>
                    </>
                  )}
                </span>
                {o.notes && <span>{o.notes}</span>}
              </div>
              <OrderStatusSelect
                orderId={o.id}
                value={o.status}
                labels={labels}
                savedLabel={t.saved}
                errorLabel={t.error}
              />
              <OrderStatusSelect
                orderId={o.id}
                field="payment_status"
                options={["unpaid", "submitted", "paid"]}
                value={o.payment_status}
                labels={{ unpaid: t.unpaid, submitted: t.submitted, paid: t.paid }}
                savedLabel={t.saved}
                errorLabel={t.error}
              />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
