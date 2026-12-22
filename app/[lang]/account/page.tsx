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
    .order("created_at", { ascending: false })
    .limit(10);
  const o = dictionary[lang].orders as Record<string, string>;

  return (
    <main className="auth-wrap">
      <a className="auth-brand" href={`/${lang}`}>
        {dictionary[lang].brand}
      </a>
      <h1>{a.accountTitle}</h1>
      <p className="account-hello">
        {a.welcome} {profile?.full_name || user.email}
      </p>
      <dl className="account-stats">
        <div>
          <dt>{a.points}</dt>
          <dd>{profile?.points ?? 0}</dd>
        </div>
        <div>
          <dt>{a.referral}</dt>
          <dd dir="ltr">{profile?.referral_code ?? "-"}</dd>
          <small>{a.referralHelp}</small>
          {profile?.referral_code && (
            <CopyButton
              text={`${SITE_URL}/${lang}/signup?ref=${profile.referral_code}`}
              label={a.copyLink}
              doneLabel={a.copied}
            />
          )}
        </div>
      </dl>
      <h2 className="account-h2">{o.title}</h2>
      {!orders || orders.length === 0 ? (
        <p className="admin-empty">{o.none}</p>
      ) : (
        <ul className="admin-list">
          {orders.map((x) => (
            <li key={x.id}>
              <div className="admin-item">
                <a href={`/${lang}/orders/${x.id}`}>
                  <strong>
                    {o.order} #{x.id.slice(0, 8)}
                  </strong>
                </a>
                <span>
                  {o[x.status] ?? x.status} · {formatPrice(Number(x.total), x.currency, lang)}
                </span>
                <a className="order-track-link" href={`/${lang}/orders/${x.id}`}>
                  {o.trackOrder}
                </a>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="account-actions">
        <a className="btn btn-gold" href={`/${lang}`}>
          {a.backHome}
        </a>
        {profile?.is_admin && (
          <a className="btn btn-line-dark" href={`/${lang}/admin`}>
            {dictionary[lang].admin.account}
          </a>
        )}
        <LogoutButton lang={lang} label={a.logout} />
      </div>
    </main>
  );
}
