import { notFound, redirect } from "next/navigation";
import AccountProfileForm from "@/components/AccountProfileForm";
import HideOrderButton from "@/components/HideOrderButton";
import Icon from "@/components/home/Icon";
import CopyButton from "@/components/CopyButton";
import LogoutButton from "@/components/LogoutButton";
import WhatsAppShare from "@/components/WhatsAppShare";
import { dictionary, isLocale } from "@/lib/dictionary";
import { SITE_URL } from "@/lib/site";
import { formatPrice } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type OrderItem = { product_name: string; quantity: number };
type CustomerOrder = {
  id: string;
  status: string;
  total: number;
  currency: string;
  created_at: string;
  order_items: OrderItem[] | null;
};

export default async function Account({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const ar = lang === "ar";
  const a = dictionary[lang].auth;
  const t = dictionary[lang].orders;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/${lang}/login`);

  const [{ data: profile }, { data: orders }, { data: hiddenOrders }] = await Promise.all([
    supabase.from("profiles").select("full_name, phone, city, address, referral_code, is_admin").eq("id", user.id).maybeSingle(),
    supabase.from("orders").select("id, status, total, currency, created_at, order_items(product_name, quantity)").eq("user_id", user.id).is("deleted_at", null).order("created_at", { ascending: false }).limit(50),
    supabase.from("hidden_customer_orders").select("order_id").eq("user_id", user.id),
  ]);

  const hiddenOrderIds = new Set((hiddenOrders ?? []).map((item) => item.order_id));
  const orderRows = ((orders ?? []).filter((order) => !hiddenOrderIds.has(order.id)).slice(0, 20)) as CustomerOrder[];
  // Keep completed/cancelled records intact; only separate their presentation.
  const archivedOrderRows = orderRows.filter((order) => order.status === "delivered" || order.status === "cancelled");
  const activeOrderRows = orderRows.filter((order) => order.status !== "delivered" && order.status !== "cancelled");
  const statusLabels: Record<string, string> = {
    pending: t.pending, confirmed: t.confirmed, shipped: t.shipped,
    in_transit: t.in_transit, delivered: t.delivered, cancelled: t.cancelled,
  };

  const steps = ["pending", "confirmed", "shipped", "in_transit", "delivered"];

  return (
    <main className="account-page">
      <header className="account-hero">
        <a className="auth-brand" href={`/${lang}`}>{dictionary[lang].brand}</a>
        <span className="account-eyebrow">TERQA · PERSONAL SPACE</span>
        <h1>{a.accountTitle}</h1>
        <p>{a.welcome}، {profile?.full_name || user.email}</p>
        <p><a className="btn btn-line-dark" href={`/${lang}/points`}>{ar ? "الانتقال إلى نقاطي" : "Go to my points"}</a></p>
      </header>

      <section className="account-overview">
        <AccountProfileForm
          lang={lang}
          userId={user.id}
          initialName={profile?.full_name ?? ""}
          initialPhone={profile?.phone ?? ""}
          initialCity={profile?.city ?? ""}
          initialAddress={profile?.address ?? ""}
        />
        <article className="account-stat-card account-referral-card">
          <span className="account-stat-label">{a.referral}</span>
          <strong dir="ltr">{profile?.referral_code ?? "—"}</strong>
          <p>{a.referralHelp}</p>
          <div className="tq-share">
          {profile?.referral_code && (
            <CopyButton
              text={`${SITE_URL}/${lang}/signup?ref=${profile.referral_code}`}
              label={a.copyLink}
              doneLabel={a.copied}
            />
          )}
          {profile?.referral_code && (
            <WhatsAppShare lang={lang} link={`${SITE_URL}/${lang}/signup?ref=${profile.referral_code}`} />
          )}
          </div>
        </article>
      </section>

      <section className="tq-orders">
        <div className="tq-orders-head">
          <span>TERQA · ORDER HISTORY</span>
          <h2>{ar ? "طلباتي" : "My orders"}</h2>
          <p>{ar ? "تابع طلباتك وحالة كل طلب من مكان واحد." : "Review your orders and their latest status in one place."}</p>
        </div>
        {activeOrderRows.length ? (
          <ul>
            {activeOrderRows.map((order) => {
              const step = steps.indexOf(order.status);
              return (
                <li key={order.id} className="tq-card">
                  <div className="tq-order-top">
                    <strong>{t.order} <bdi>#{order.id.slice(0, 8).toUpperCase()}</bdi></strong>
                    <span className={`tq-status ${order.status}`}>{statusLabels[order.status] ?? order.status}</span>
                  </div>
                  <p>{(order.order_items ?? []).map((item) => `${item.product_name} × ${item.quantity}`).join("، ")}</p>
                  {step >= 0 && (
                    <ol className="tq-steps" aria-hidden="true">
                      {steps.map((name, i) => <li key={name} className={i <= step ? "on" : undefined} />)}
                    </ol>
                  )}
                  <div className="tq-order-meta">
                    <small>{new Date(order.created_at).toLocaleDateString(ar ? "ar-SY-u-nu-latn" : "en-US")}</small>
                    <b>{formatPrice(order.total, order.currency, lang)}</b>
                  </div>
                  <div className="tq-order-actions">
                    <a className="tq-gold" href={`/${lang}/orders/${order.id}`}>{t.trackOrder}</a>
                    <HideOrderButton orderId={order.id} lang={lang} />
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="tq-empty">
            <span className="tq-medal" aria-hidden="true"><Icon name="cart" /></span>
            <h3>{ar ? "ما عندك طلبات حالياً." : "You have no orders yet."}</h3>
            <p>{ar ? "أول طلب إلك رح يظهر هون، وبتتابعه خطوة بخطوة." : "Your first order will appear here."}</p>
            <a className="tq-gold" href={`/${lang}`}>{ar ? "تسوّق الآن" : "Shop now"}</a>
          </div>
        )}
      </section>

      {archivedOrderRows.length > 0 && (
        <section className="tq-orders tq-archived-orders">
          <div className="tq-orders-head">
            <span>TERQA · COMPLETED ORDERS</span>
            <h2>{ar ? "الطلبات السابقة" : "Past orders"}</h2>
            <p>{ar ? "طلباتك التي تم توصيلها أو إلغاؤها محفوظة هنا للرجوع إليها." : "Delivered and cancelled orders are kept here for reference."}</p>
          </div>
          <ul>
            {archivedOrderRows.map((order) => (
              <li key={order.id} className="tq-card">
                <div className="tq-order-top">
                  <strong>{t.order} <bdi>#{order.id.slice(0, 8).toUpperCase()}</bdi></strong>
                  <span className={`tq-status ${order.status}`}>{statusLabels[order.status] ?? order.status}</span>
                </div>
                <p>{(order.order_items ?? []).map((item) => `${item.product_name} × ${item.quantity}`).join("، ")}</p>
                <div className="tq-order-meta">
                  <small>{new Date(order.created_at).toLocaleDateString(ar ? "ar-SY-u-nu-latn" : "en-US")}</small>
                  <b>{formatPrice(order.total, order.currency, lang)}</b>
                </div>
                <div className="tq-order-actions">
                  <a className="tq-gold" href={`/${lang}/orders/${order.id}`}>{t.trackOrder}</a>
                  <HideOrderButton orderId={order.id} lang={lang} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <nav className="account-actions tq-tiles" aria-label={ar ? "روابط الحساب" : "Account links"}>
        <a href={`/${lang}/favorites`}><Icon name="heart" /><span>{ar ? "المفضلة" : "Favorites"}</span></a>
        {profile?.is_admin && (
          <a href={`/${lang}/admin`}>
            <Icon name="grid" /><span>{dictionary[lang].admin.account}</span>
          </a>
        )}
        <a href={`/${lang}`}>
          <Icon name="home" /><span>{ar ? "الرئيسية" : "Home"}</span>
        </a>
        <LogoutButton lang={lang} label={a.logout} />
      </nav>
    </main>
  );
}
