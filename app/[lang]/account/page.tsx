import { notFound, redirect } from "next/navigation";
import LogoutButton from "@/components/LogoutButton";
import { dictionary, isLocale } from "@/lib/dictionary";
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
        </div>
      </dl>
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
