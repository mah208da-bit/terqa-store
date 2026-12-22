import { notFound, redirect } from "next/navigation";
import CopyButton from "@/components/CopyButton";
import LogoutButton from "@/components/LogoutButton";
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

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, points, referral_code, is_admin")
    .eq("id", user.id)
    .maybeSingle();

  const { data: orders } = await supabase
    .from("orders")
    .select("id, status, total, currency, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(10);
  const o = dictionary[lang].orders as Record<string, string>;
  const orderCount = orders?.length ?? 0;

  return (
    <main className="account-page">
      <header className="account-hero">
        <a className="auth-brand" href={`/${lang}`}>{dictionary[lang].brand}</a>
        <span className="account-eyebrow">TERQA · PERSONAL SPACE</span>
        <h1>{a.accountTitle}</h1>
        <p>{a.welcome}، {profile?.full_name || user.email}</p>
      </header>

      <section className="account-overview" aria-label={a.accountTitle}>
        <article id="points" className="account-stat-card account-points-card">
          <span className="account-stat-label">{a.points}</span>
          <strong>{profile?.points ?? 0}</strong>
          <span className="account-stat-note">TERQA POINTS</span>
        </article>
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

      <section className="account-orders-section">
        <div className="account-section-heading">
          <div>
            <span className="account-eyebrow">YOUR PURCHASES</span>
            <h2>{o.title}</h2>
          </div>
          <span className="account-order-count">{orderCount} {lang === "ar" ? "طلبات" : "orders"}</span>
        </div>

        {!orders || orders.length === 0 ? (
          <div className="account-empty">
            <span className="account-empty-mark">✦</span>
            <h3>{o.none}</h3>
            <a className="btn btn-gold" href={`/${lang}`}>{a.backHome}</a>
          </div>
        ) : (
          <div className="account-order-list">
            {orders.map((x) => (
              <article className="account-order-card" key={x.id}>
                <div className="account-order-topline">
                  <span className="account-order-number">{o.order} <bdi>#{x.id.slice(0, 8).toUpperCase()}</bdi></span>
                  <span className={`account-order-status status-${x.status}`}>
                    <i aria-hidden="true" />
                    {o[x.status] ?? x.status}
                  </span>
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
        <LogoutButton lang={lang} label={a.logout} />
      </footer>
    </main>
  );
}
