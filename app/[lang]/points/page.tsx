import SiteHeader from "@/components/SiteHeader";
import { notFound, redirect } from "next/navigation";
import RewardCoupons from "@/components/RewardCoupons";
import CopyButton from "@/components/CopyButton";
import ReferralFriends, { type ReferralFriend } from "@/components/ReferralFriends";
import WhatsAppShare from "@/components/WhatsAppShare";
import { dictionary, isLocale } from "@/lib/dictionary";
import { SITE_URL } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function PointsPage({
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
    .select("full_name, points, referral_code")
    .eq("id", user.id)
    .maybeSingle();

  const { data: pointMoves } = await supabase
    .from("points_ledger")
    .select("id, delta, reason, created_at, order_id")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(8);

  // If the SQL function is missing, hide the list and keep the rest of the page.
  const { data: friends, error: friendsError } = await supabase.rpc("my_referrals");



  return (
    <main className="account-page tq-shop">
      <SiteHeader lang={lang} />
      <header className="account-hero">
        <span className="account-eyebrow">TERQA · PERSONAL SPACE</span>
        <h1>{lang === "ar" ? "نقاطي" : "My points"}</h1>
        <p><a className="btn btn-line-dark" href={`/${lang}/account`}>{lang === "ar" ? "العودة إلى حسابي" : "Back to my account"}</a></p>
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
          {profile?.referral_code && (
            <WhatsAppShare lang={lang} link={`${SITE_URL}/${lang}/signup?ref=${profile.referral_code}`} />
          )}
        </article>
      </section>

      {!friendsError && <ReferralFriends lang={lang} friends={(friends ?? []) as ReferralFriend[]} />}

      <RewardCoupons lang={lang} points={profile?.points ?? 0} />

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
                    <strong>{move.reason === "order_delivered" ? (lang === "ar" ? "مكافأة طلب" : "Order reward") : move.reason === "referral_inviter" ? (lang === "ar" ? "مكافأة دعوة صديق" : "Referral reward") : move.reason === "referral_welcome" ? (lang === "ar" ? "هدية الانضمام" : "Welcome bonus") : move.reason === "redeem" ? (lang === "ar" ? "تبديل نقاط" : "Points redeemed") : move.reason}</strong>
                    <small>{new Date(move.created_at).toLocaleDateString(lang === "ar" ? "ar-SY" : "en", { year: "numeric", month: "short", day: "numeric" })}</small>
                  </div>
                  <b className={move.delta >= 0 ? "loyalty-positive" : "loyalty-negative"}>{move.delta > 0 ? "+" : ""}{move.delta} {lang === "ar" ? "نقطة" : "pts"}</b>
                </li>
              ))}
            </ul>
          ) : <p className="loyalty-no-history">{lang === "ar" ? "لسه ما في حركات نقاط مسجلة. رح تظهر هون تلقائياً لما تُضاف نقاط لحسابك." : "No points activity yet. New point movements will appear here automatically."}</p>}
        </div>
      </section>




    </main>
  );
}
