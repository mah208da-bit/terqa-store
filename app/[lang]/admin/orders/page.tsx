import { notFound } from "next/navigation";
import OrderStatusSelect from "@/components/OrderStatusSelect";
import OrderShippingForm from "@/components/OrderShippingForm";
import MoveOrderToTrashButton from "@/components/MoveOrderToTrashButton";
import { requireOrderManager } from "@/lib/admin";
import { dictionary, isLocale } from "@/lib/dictionary";
import { formatPrice } from "@/lib/format";

export const dynamic = "force-dynamic";

type Item = { product_name: string; quantity: number; free_shipping?: boolean };
type Company = { id: string; name: string; phone: string | null; tracking_url: string | null };

export default async function AdminOrders({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = dictionary[lang].orders;
  const { supabase } = await requireOrderManager(lang);

  const [{ data }, { data: companyData }, { data: canTrash }] = await Promise.all([
    supabase
      .from("orders")
      .select(
        "id, status, payment_method, payment_status, payment_reference, total, currency, created_at, shipping_name, shipping_phone, shipping_city, shipping_address, notes, shipping_company_id, shipping_company_name, shipping_company_phone, shipping_tracking_url, shipping_tracking_number, shipping_expected_date, shipping_note, order_items(product_name, quantity, free_shipping)",
      )
      .is("deleted_at", null)
      .not("status", "in", '("delivered","cancelled")')
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("shipping_companies")
      .select("id, name, phone, tracking_url")
      .eq("is_active", true)
      .order("name"),
    supabase.rpc("has_admin_permission", { p_permission: "order_trash" }),
  ]);
  const orders = data ?? [];
  const companies = (companyData ?? []) as Company[];
  const labels = {
    pending: t.pending,
    confirmed: t.confirmed,
    shipped: t.shipped,
    in_transit: t.in_transit,
    delivered: t.delivered,
    cancelled: t.cancelled,
  };

  return (
    <main className="admin-wrap">
      <a className="auth-brand" href={`/${lang}/admin`}>
        {dictionary[lang].admin.back}
      </a>
      <div className="admin-section-heading"><h1>{t.all}</h1><div className="admin-order-shortcuts"><a className="btn btn-gold" href={`/${lang}/admin/orders/archive`}>{lang === "ar" ? "أرشيف الطلبات" : "Order archive"}</a><a className="btn btn-line-dark" href={`/${lang}/admin/orders/trash`}>{lang === "ar" ? "سلة المهملات" : "Trash"}</a></div></div>
      <form className="tq-find" action={`/${lang}/admin/orders/find`}>
        <input name="code" required dir="ltr" autoComplete="off" placeholder={lang === "ar" ? "امسح الباركود أو اكتب رمز الطلب" : "Scan or type the order code"} />
        <button className="tq-gold" type="submit">{lang === "ar" ? "افتح" : "Open"}</button>
      </form>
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
                    .map((i) => `${i.product_name} × ${i.quantity}${i.free_shipping ? (lang === "ar" ? " (توصيل مجاني لهذا المنتج)" : " (free shipping for this item)") : ""}`)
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
                options={["pending", "confirmed", "shipped", "in_transit", "delivered", "cancelled"]}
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
              <a className="tq-label-link" href={`/${lang}/admin/orders/${o.id}/label`}>{lang === "ar" ? "🖨 ملصق" : "🖨 Label"}</a>
              {canTrash && <MoveOrderToTrashButton orderId={o.id} lang={lang} />}
              <OrderShippingForm
                orderId={o.id}
                lang={lang}
                companies={companies}
                initial={{
                  shipping_company_id: o.shipping_company_id,
                  shipping_company_name: o.shipping_company_name,
                  shipping_company_phone: o.shipping_company_phone,
                  shipping_tracking_url: o.shipping_tracking_url,
                  shipping_tracking_number: o.shipping_tracking_number,
                  shipping_expected_date: o.shipping_expected_date,
                  shipping_note: o.shipping_note,
                }}
              />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
