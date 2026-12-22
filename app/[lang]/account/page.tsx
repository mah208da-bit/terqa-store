import { notFound, redirect } from "next/navigation";
import CopyButton from "@/components/CopyButton";
import LogoutButton from "@/components/LogoutButton";
import HideOrderButton from "@/components/HideOrderButton";
import { dictionary, isLocale } from "@/lib/dictionary";
import { formatPrice } from "@/lib/format";
import { SITE_URL } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function Account({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const a = dictionary[lang].auth;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/${lang}/login`);

  const { data: canManageOrders } = await supabase.rpc("can_manage_orders");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, points, referral_code, is_admin")
    .eq("id", user.id)
    .maybeSingle();

  const { data: pointMoves } = await supabase
    .from("points_ledger")
    .select("id, delta, reason, created_at, order_id")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(8);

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
  const hiddenOrderIds = new Set((hiddenOrders ?? []).map((item) => item.order_id));
  const visibleOrders = (orders ?? []).filter((order) => !hiddenOrderIds.has(order.id));
  const o = dictionary[lang].orders as Record<string, string>;
  const orderCount = visibleOrders.length;
  const orderStatusHint = (status: string) => {
    const arHints: Record<string, string> = {
      pending: "وصلنا طلبك، وعم نراجعه لتأكيده.",
      confirmed: "طلبك قيد التجهيز بعناية.",
      shipped: "صار طلبك مع شركة الشحن.",
      in_transit: "طلبك بالطريق إليك.",
      delivered: "تم تسليم طلبك بنجاح. نتمنى تكون تجربتك حلوة.",
      cancelled: "تم إلغاء هذا الطلب، ولن تستمر إجراءات تجهيزه أو شحنه.",
    };
    const enHints: Record<string, string> = {
      pending: "We received your order and are reviewing it.",
      confirmed: "Your order is being carefully prepared.",
      shipped: "Your order has been handed to the shipping company.",
      in_transit: "Your order is on its way.",
      delivered: "Your order was delivered successfully. We hope you enjoyed the experience.",
      cancelled: "This order was cancelled and will not proceed to shipping.",
    };
    return (lang === "ar" ? arHints : enHints)[status] ?? "";
  };

  return (
    <main className="account-page">
      <header className="account-hero">
        <a className="auth-brand" href={`/${lang}`}>{dictionary[lang].brand}</a>
        <span className="account-eyebrow">TERQA · PERSONAL SPACE</span>
        <h1>{a.accountTitle}</h1>
        <p>{a.welcome}، {profile?.full_name || user.email}</p>
      </header>

      <section className="account-overview" aria-label={a.accountTitle}>
        <article className="account-stat-card account-referral-card">
          <span className="account-stat-label">{a.referral}</span>
          <strong dir="ltr">{profile?.referral_code ?? "—"}</strong>
          <p>{a.referralHelp}</p>
          {profile?.referral_code && (
            <CopyButton
              text={`${SITE_URL}/${lang}/signup?ref=${profile.referral_code}`}
              label={a.copyLink}
              doneLabel={a.copied}
            />
          )}
        </article>
      </section>


      <section id="points" className="loyalty-center">
        <div className="loyalty-heading">
          <span className="account-eyebrow">TERQA · REWARDS CLUB</span>
          <h2>{lang === "ar" ? "مركز نقاط ترقا" : "TERQA Rewards Center"}</h2>
          <p>{lang === "ar" ? "كل تجربة تسوّق تقرّبك أكثر من مزايا ترقا." : "Every shopping experience brings you closer to TERQA rewards."}</p>
        </div>
        <div className="loyalty-balance">
          <div>
            <span>{lang === "ar" ? "رصيدك الحالي" : "YOUR CURRENT BALANCE"}</span>
            <strong>{profile?.points ?? 0}</strong>
            <small>{lang === "ar" ? "نقطة ترقا" : "TERQA POINTS"}</small>
          </div>
          <div className="loyalty-seal" aria-hidden="true">✦</div>
        </div>
        <div className="loyalty-details">
          <div className="loyalty-rule">
            <span className="loyalty-rule-icon">✧</span>
            <div><strong>{lang === "ar" ? "اكسب مع كل طلب" : "Earn with every order"}</strong><p>{lang === "ar" ? "تُضاف النقاط وفق نظام ترقا بعد اكتمال الطلب وتسليمه." : "Points are added under TERQA's existing rules after an order is completed and delivered."}</p></div>
          </div>
          <div className="loyalty-rule">
            <span className="loyalty-rule-icon">◇</span>
            <div><strong>{lang === "ar" ? "تابع رصيدك" : "Track your balance"}</strong><p>{lang === "ar" ? "رصيدك محدث من حسابك، ويمكنك مراجعة آخر حركات النقاط أدناه." : "Your balance is shown from your account, with recent point activity below."}</p></div>
          </div>
        </div>
        <div className="loyalty-history">
          <div className="loyalty-history-head"><h3>{lang === "ar" ? "آخر حركات النقاط" : "Recent points activity"}</h3><span>{pointMoves?.length ?? 0}</span></div>
          {pointMoves && pointMoves.length > 0 ? (
            <ul>
              {pointMoves.map((move) => (
                <li key={move.id}>
                  <div>
                    <strong>{move.reason === "order" ? (lang === "ar" ? "مكافأة طلب" : "Order reward") : move.reason === "referral" ? (lang === "ar" ? "مكافأة دعوة" : "Referral reward") : move.reason}</strong>
                    <small>{new Date(move.created_at).toLocaleDateString(lang === "ar" ? "ar-SY" : "en", { year: "numeric", month: "short", day: "numeric" })}</small>
                  </div>
                  <b className={move.delta >= 0 ? "loyalty-positive" : "loyalty-negative"}>{move.delta > 0 ? "+" : ""}{move.delta} {lang === "ar" ? "نقطة" : "pts"}</b>
                </li>
              ))}
            </ul>
          ) : <p className="loyalty-no-history">{lang === "ar" ? "لسه ما في حركات نقاط مسجلة. رح تظهر هون تلقائياً لما تُضاف نقاط لحسابك." : "No points activity yet. New point movements will appear here automatically."}</p>}
        </div>
      </section>

      <section className="account-orders-section">
        <div className="account-section-heading">
          <div>
            <span className="account-eyebrow">YOUR PURCHASES</span>
            <h2>{o.title}</h2>
          </div>
          <span className="account-order-count">{orderCount} {lang === "ar" ? "طلبات" : "orders"}</span>
        </div>

        {visibleOrders.length === 0 ? (
          <div className="account-empty">
            <span className="account-empty-mark">✦</span>
            <h3>{o.none}</h3>
            <a className="btn btn-gold" href={`/${lang}`}>{a.backHome}</a>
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

      <footer className="account-footer">
        <a className="btn btn-gold" href={`/${lang}`}>{a.backHome}</a>
        {profile?.is_admin && (
          <a className="btn btn-line-dark" href={`/${lang}/admin`}>{dictionary[lang].admin.account}</a>
        )}
        {!profile?.is_admin && canManageOrders && (
          <a className="btn btn-line-dark" href={`/${lang}/admin/orders`}>{lang === "ar" ? "مساحة إدارة الطلبات" : "Order management workspace"}</a>
        )}
        <LogoutButton lang={lang} label={a.logout} />
      </footer>
    </main>
  );
}
