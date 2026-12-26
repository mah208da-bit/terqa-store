import { notFound } from "next/navigation";
import SiteHeader from "@/components/SiteHeader";
import HideOrderButton from "@/components/HideOrderButton";
import { createClient } from "@/lib/supabase/server";
import { formatPrice } from "@/lib/format";
import Recommendations from "@/components/Recommendations";
import CartView from "@/components/CartView";
import { dictionary, isLocale } from "@/lib/dictionary";

export default async function CartPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = dictionary[lang].cartPage;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  let visibleOrders: any[] = [];
  if (user) {
    const { data: orders } = await supabase
      .from("orders")
      .select("id, status, total, currency, created_at, deleted_at")
      .eq("user_id", user.id)
      .is("deleted_at", null)
      .order("created_at", { ascending: false });
    const { data: hiddenOrders } = await supabase
      .from("hidden_customer_orders")
      .select("order_id")
      .eq("user_id", user.id);
    const hiddenIds = new Set((hiddenOrders ?? []).map((item) => item.order_id));
    visibleOrders = (orders ?? []).filter((order) => !hiddenIds.has(order.id));
  }
  const o = dictionary[lang].orders as Record<string, string>;
  const orderStatusHint = (status: string) => {
    const hints: Record<string, string> = lang === "ar" ? {
      pending: "وصلنا طلبك، وعم نراجعه لتأكيده.",
      confirmed: "طلبك قيد التجهيز بعناية.",
      shipped: "صار طلبك مع شركة الشحن.",
      in_transit: "طلبك بالطريق إليك.",
      delivered: "تم تسليم طلبك بنجاح. نتمنى تكون تجربتك حلوة.",
      cancelled: "تم إلغاء هذا الطلب، ولن تستمر إجراءات تجهيزه أو شحنه.",
    } : {
      pending: "We received your order and are reviewing it.",
      confirmed: "Your order is being carefully prepared.",
      shipped: "Your order has been handed to the shipping company.",
      in_transit: "Your order is on its way.",
      delivered: "Your order was delivered successfully.",
      cancelled: "This order was cancelled.",
    };
    return hints[status] ?? "";
  };

  return (
    <main className="tq-page">
      <SiteHeader lang={lang} />
      <header className="tq-hero">
        <a href={`/${lang}`}>{lang === "ar" ? "→ المتجر" : "← Store"}</a>
        <span>TERQA · ترقا</span>
        <h1>{t.title}</h1>
      </header>
      <CartView lang={lang} t={t} />
      <Recommendations lang={lang} />
      {user && (
        <section className="account-orders-section">
          <div className="account-section-heading">
            <div>
              <span className="account-eyebrow">YOUR PURCHASES</span>
              <h2>{lang === "ar" ? "طلباتي" : "My orders"}</h2>
            </div>
            <span className="account-order-count">{visibleOrders.length} {lang === "ar" ? "طلبات" : "orders"}</span>
          </div>
          {visibleOrders.length === 0 ? (
            <div className="account-empty">
              <span className="account-empty-mark">✦</span>
              <h3>{o.none}</h3>
            </div>
          ) : (
            <div className="account-order-list">
              {visibleOrders.map((x) => (
                <article className="account-order-card" key={x.id}>
                  <div className="account-order-topline">
                    <span className="account-order-number">{o.order} <bdi>#{x.id.slice(0, 8).toUpperCase()}</bdi></span>
                    <div className="account-order-status-wrap">
                      <span className={`account-order-status status-${x.status}`}>
                        <i aria-hidden="true" />
                        {o[x.status] ?? x.status}
                      </span>
                      <small className={`account-order-status-hint status-hint-${x.status}`}>{orderStatusHint(x.status)}</small>
                    </div>
                  </div>
                  <div className="account-order-bottomline">
                    <div className="account-order-meta">
                      <span>{o.date}</span>
                      <strong>{new Date(x.created_at).toLocaleDateString(lang === "ar" ? "ar-SY" : "en", { year: "numeric", month: "short", day: "numeric" })}</strong>
                    </div>
                    <div className="account-order-meta account-order-total">
                      <span>{o.total}</span>
                      <strong>{formatPrice(Number(x.total), x.currency, lang)}</strong>
                    </div>
                    <a className="account-track-button" href={`/${lang}/orders/${x.id}`}>
                      {o.trackOrder}<span aria-hidden="true">←</span>
                    </a>
                    <HideOrderButton orderId={x.id} lang={lang} />
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </main>
  );
}
