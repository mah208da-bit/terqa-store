import { notFound } from "next/navigation";
import OrderTrashActions from "@/components/OrderTrashActions";
import { requirePermission } from "@/lib/admin";
import { dictionary, isLocale } from "@/lib/dictionary";
import { formatPrice } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AdminOrderTrash({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { supabase, user } = await requirePermission(lang, "order_trash");
  const [{ data: orders }, { data: profile }] = await Promise.all([
    supabase.from("orders")
      .select("id, total, currency, created_at, shipping_name, shipping_phone, deleted_at")
      .not("deleted_at", "is", null)
      .order("deleted_at", { ascending: false }),
    supabase.from("profiles").select("is_admin").eq("id", user.id).maybeSingle(),
  ]);
  const admin = Boolean(profile?.is_admin);
  const ar = lang === "ar";
  return <main className="admin-wrap">
    <a className="auth-brand" href={`/${lang}/admin/orders`}>{ar ? "← العودة إلى الطلبات" : "← Back to orders"}</a>
    <h1>{ar ? "سلة مهملات الطلبات" : "Order trash"}</h1>
    <p>{ar ? "الطلبات هنا مخفية عن العملاء وقائمة الطلبات الأساسية. يمكنك استعادتها، والحذف النهائي متاح للمدير فقط." : "Orders here are hidden from customers and the main list. Restore them anytime; only the admin can permanently delete."}</p>
    {!orders?.length ? <p className="admin-empty">{ar ? "سلة المهملات فارغة." : "The trash is empty."}</p> : <ul className="admin-list orders-list">
      {orders.map((o) => <li key={o.id}>
        <div className="admin-item">
          <strong>#{o.id.slice(0, 8)} · {formatPrice(Number(o.total), o.currency, lang)}</strong>
          <span>{ar ? "العميل" : "Customer"}: {o.shipping_name} · {o.shipping_phone}</span>
          <span>{ar ? "تاريخ النقل" : "Moved"}: {new Date(o.deleted_at).toLocaleString(ar ? "ar-SY" : "en-US")}</span>
        </div>
        <OrderTrashActions orderId={o.id} lang={lang} admin={admin} />
      </li>)}
    </ul>}
  </main>;
}
