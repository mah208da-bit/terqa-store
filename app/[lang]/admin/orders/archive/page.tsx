import { notFound } from "next/navigation";
import MoveOrderToTrashButton from "@/components/MoveOrderToTrashButton";
import OrderStatusSelect from "@/components/OrderStatusSelect";
import { requirePermission } from "@/lib/admin";
import { dictionary, isLocale } from "@/lib/dictionary";
import { formatPrice } from "@/lib/format";

export const dynamic = "force-dynamic";

type Item = { product_name: string; quantity: number; free_shipping?: boolean };

export default async function AdminOrderArchive({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = dictionary[lang].orders;
  const { supabase } = await requirePermission(lang, "order_archive");
  const [{ data: ordersData }, { data: canManageOrders }, { data: canTrash }] = await Promise.all([
    supabase
      .from("orders")
      .select("id, status, total, currency, created_at, shipping_name, shipping_phone, shipping_city, shipping_address, notes, order_items(product_name, quantity, free_shipping)")
      .is("deleted_at", null)
      .in("status", ["delivered", "cancelled"])
      .order("created_at", { ascending: false })
      .limit(500),
    supabase.rpc("has_admin_permission", { p_permission: "orders" }),
    supabase.rpc("has_admin_permission", { p_permission: "order_trash" }),
  ]);
  const orders = ordersData ?? [];
  const ar = lang === "ar";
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
      <a className="auth-brand" href={`/${lang}/admin`}>{ar ? "← العودة إلى الإدارة" : "← Back to administration"}</a>
      <div className="admin-section-heading"><h1>{ar ? "أرشيف الطلبات" : "Order archive"}</h1><span className="admin-order-archive-count">{orders.length}</span></div>
      <p>{ar ? "تظهر هنا الطلبات التي تم تسليمها أو إلغاؤها لمراجعتها. تعديل الحالة أو نقلها إلى المهملات يتطلب الصلاحية المناسبة." : "Delivered and cancelled orders are kept here for review. Changing status or moving them to trash requires the matching permission."}</p>
      {orders.length === 0 ? <p className="admin-empty">{ar ? "لا توجد طلبات مؤرشفة حتى الآن." : "No archived orders yet."}</p> : (
        <ul className="admin-list orders-list">
          {orders.map((o) => (
            <li key={o.id}>
              <div className="admin-item">
                <strong>#{o.id.slice(0, 8)} · {formatPrice(Number(o.total), o.currency, lang)}</strong>
                <span>{ar ? "العميل" : "Customer"}: {o.shipping_name} · {o.shipping_phone}</span>
                <span>{o.shipping_city}، {o.shipping_address}</span>
                <span>{new Date(o.created_at).toLocaleString(ar ? "ar-SY" : "en-US")}</span>
                <span>{((o.order_items ?? []) as Item[]).map((i) => `${i.product_name} × ${i.quantity}${i.free_shipping ? (ar ? " (توصيل مجاني لهذا المنتج)" : " (free shipping for this item)") : ""}`).join("، ")}</span>
                {o.notes && <span>{o.notes}</span>}
              </div>
              {canManageOrders && <OrderStatusSelect
                orderId={o.id}
                value={o.status}
                options={["delivered", "cancelled", "confirmed", "shipped", "in_transit"]}
                labels={labels}
                savedLabel={t.saved}
                errorLabel={t.error}
              />}
              {canManageOrders && <a className="tq-label-link" href={`/${lang}/admin/orders/${o.id}/label`}>{lang === "ar" ? "🖨 ملصق" : "🖨 Label"}</a>}
              {canTrash && <MoveOrderToTrashButton orderId={o.id} lang={lang} />}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
