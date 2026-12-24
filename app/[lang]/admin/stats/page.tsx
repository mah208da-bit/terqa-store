import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { isLocale } from "@/lib/dictionary";
import { formatPrice } from "@/lib/format";

export const dynamic = "force-dynamic";

type Stats = {
  orders: number; delivered: number; cancelled: number; open: number; customers: number;
  money: { currency: string; delivered: number; pending: number; average: number | null; discounts: number }[];
  daily: { day: string; orders: number }[];
  top: { name: string; sold: number }[];
  cities: { name: string; orders: number }[];
};

export default async function StatsPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ days?: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const ar = lang === "ar";
  const asked = Number((await searchParams).days);
  const days = [7, 30, 90, 365].includes(asked) ? asked : 30;
  const { supabase } = await requireAdmin(lang);
  const { data, error } = await supabase.rpc("admin_stats", { p_days: days });
  const s = data as Stats | null;
  const peak = Math.max(1, ...(s?.daily ?? []).map((d) => d.orders));

  const bars = (rows: { name: string; value: number }[]) => {
    const max = Math.max(1, ...rows.map((r) => r.value));
    return rows.length ? (
      <ul className="stat-bars">
        {rows.map((r) => (
          <li key={r.name}><span>{r.name}</span><progress max={max} value={r.value} /><b>{r.value}</b></li>
        ))}
      </ul>
    ) : <p className="admin-empty">{ar ? "ما في بيانات لهالفترة." : "No data for this period."}</p>;
  };

  return (
    <main className="admin-wrap">
      <p><a href={`/${lang}/admin`}>{ar ? "→ لوحة الإدارة" : "← Admin"}</a></p>
      <h1>{ar ? "الإحصائيات" : "Statistics"}</h1>
      <nav className="stat-periods">
        {[7, 30, 90, 365].map((n) => (
          <a key={n} className={n === days ? "btn btn-gold" : "btn btn-line-dark"} href={`/${lang}/admin/stats?days=${n}`}>
            {n === 365 ? (ar ? "سنة" : "Year") : ar ? `${n} يوم` : `${n} days`}
          </a>
        ))}
      </nav>
      {error || !s ? (
        <p className="auth-msg auth-error">{ar ? "ما قدرنا نجيب الإحصائيات." : "Could not load statistics."}</p>
      ) : (
        <>
          <div className="stat-cards">
            {[
              [ar ? "الطلبات" : "Orders", s.orders],
              [ar ? "تم توصيلها" : "Delivered", s.delivered],
              [ar ? "قيد التنفيذ" : "In progress", s.open],
              [ar ? "ملغية" : "Cancelled", s.cancelled],
              [ar ? "زباين جدد" : "New customers", s.customers],
            ].map(([label, value]) => (
              <div key={String(label)}><span>{label}</span><strong>{value}</strong></div>
            ))}
          </div>
          {s.money.map((m) => (
            <section key={m.currency}>
              <h2>{ar ? "المصاري" : "Money"} ({m.currency})</h2>
              <div className="stat-cards">
                <div><span>{ar ? "مبيعات تم توصيلها" : "Delivered sales"}</span><strong>{formatPrice(Number(m.delivered), m.currency, lang)}</strong></div>
                <div><span>{ar ? "لسا على الطريق" : "Pending"}</span><strong>{formatPrice(Number(m.pending), m.currency, lang)}</strong></div>
                <div><span>{ar ? "متوسط الطلب" : "Average order"}</span><strong>{formatPrice(Number(m.average ?? 0), m.currency, lang)}</strong></div>
                <div><span>{ar ? "خصومات الكوبونات" : "Coupon discounts"}</span><strong>{formatPrice(Number(m.discounts), m.currency, lang)}</strong></div>
              </div>
            </section>
          ))}
          <section>
            <h2>{ar ? "الطلبات يوم بيوم" : "Orders per day"}</h2>
            <div className="stat-chart" dir="ltr" role="img" aria-label={ar ? `أعلى يوم: ${peak} طلبات` : `Peak day: ${peak} orders`}>
              {s.daily.map((d) => (
                <i key={d.day} title={`${d.day}: ${d.orders}`} style={{ height: `${(d.orders / peak) * 100}%` }} />
              ))}
            </div>
            <p className="stat-axis" dir="ltr"><span>{s.daily[0]?.day}</span><span>max {peak}</span><span>{s.daily[s.daily.length - 1]?.day}</span></p>
          </section>
          <section><h2>{ar ? "الأكثر مبيعاً" : "Best sellers"}</h2>{bars(s.top.map((t) => ({ name: t.name, value: Number(t.sold) })))}</section>
          <section><h2>{ar ? "المدن الأكثر طلباً" : "Top cities"}</h2>{bars(s.cities.map((c) => ({ name: c.name, value: Number(c.orders) })))}</section>
        </>
      )}
    </main>
  );
}
