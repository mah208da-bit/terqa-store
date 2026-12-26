import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/admin";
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
  const { supabase } = await requirePermission(lang, "stats");
  const { data, error } = await supabase.rpc("admin_stats", { p_days: days });
  const s = data as Stats | null;
  const peak = Math.max(1, ...(s?.daily ?? []).map((d) => d.orders));

  const num = (n: number) => new Intl.NumberFormat("en-US").format(n);
  const ranking = (rows: { name: string; value: number }[]) => {
    const max = Math.max(1, ...rows.map((r) => r.value));
    return rows.length ? (
      <ol className="st-rank">
        {rows.map((r, i) => (
          <li key={r.name}>
            <i>{i + 1}</i>
            <span>{r.name}</span>
            <b>{num(r.value)}</b>
            <em style={{ width: `${(r.value / max) * 100}%` }} />
          </li>
        ))}
      </ol>
    ) : <p className="st-none">{ar ? "ما في بيانات لهالفترة." : "No data for this period."}</p>;
  };
  const status = s ? [
    { key: "done", label: ar ? "تم توصيلها" : "Delivered", value: s.delivered },
    { key: "open", label: ar ? "قيد التنفيذ" : "In progress", value: s.open },
    { key: "off", label: ar ? "ملغية" : "Cancelled", value: s.cancelled },
  ] : [];
  const active = (s?.daily ?? []).filter((d) => d.orders > 0);

  return (
    <main className="tq-page">
      <header className="tq-hero">
        <a href={`/${lang}/admin`}>{ar ? "→ لوحة الإدارة" : "← Admin"}</a>
        <span>TERQA · ANALYTICS</span>
        <h1>{ar ? "الإحصائيات" : "Statistics"}</h1>
        <nav className="st-periods">
          {[7, 30, 90, 365].map((n) => (
            <a key={n} aria-current={n === days ? "page" : undefined} href={`/${lang}/admin/stats?days=${n}`}>
              {n === 365 ? (ar ? "سنة" : "Year") : ar ? `${n} يوم` : `${n} days`}
            </a>
          ))}
        </nav>
      </header>
      {error || !s ? (
        <p className="auth-msg auth-error">{ar ? "ما قدرنا نجيب الإحصائيات." : "Could not load statistics."}</p>
      ) : (
        <div className="st">
          {s.money.map((m) => (
            <section key={m.currency} className="st-money">
              <article className="st-hero-figure">
                <span>{ar ? "مبيعات تم توصيلها" : "Delivered sales"}</span>
                <strong>{formatPrice(Number(m.delivered), m.currency, lang)}</strong>
              </article>
              <article><span>{ar ? "لسا على الطريق" : "Pending"}</span><strong>{formatPrice(Number(m.pending), m.currency, lang)}</strong></article>
              <article><span>{ar ? "متوسط الطلب" : "Average order"}</span><strong>{formatPrice(Number(m.average ?? 0), m.currency, lang)}</strong></article>
              <article><span>{ar ? "خصومات الكوبونات" : "Coupon discounts"}</span><strong>{formatPrice(Number(m.discounts), m.currency, lang)}</strong></article>
            </section>
          ))}
          <section className="st-counts">
            <article><span>{ar ? "كل الطلبات" : "Orders"}</span><strong>{num(s.orders)}</strong></article>
            <article><span>{ar ? "زباين جدد" : "New customers"}</span><strong>{num(s.customers)}</strong></article>
          </section>
          <section className="st-panel st-wide">
            <h2>{ar ? "حالة الطلبات" : "Order status"}</h2>
            {s.orders > 0 && (
              <div className="st-split" aria-hidden="true">
                {status.filter((x) => x.value > 0).map((x) => <i key={x.key} className={x.key} style={{ flexGrow: x.value }} />)}
              </div>
            )}
            <ul className="st-legend">
              {status.map((x) => (
                <li key={x.key}><i className={x.key} />{x.label}<b>{num(x.value)}</b><small>{s.orders ? Math.round((x.value / s.orders) * 100) : 0}%</small></li>
              ))}
            </ul>
          </section>
          <section className="st-panel st-wide">
            <h2>{ar ? "الطلبات يوم بيوم" : "Orders per day"}</h2>
            <p className="st-note">{ar ? `أعلى يوم: ${active.length ? peak : 0} · بدون الملغية` : `Peak day: ${active.length ? peak : 0} · excluding cancelled`}</p>
            <div className="st-columns" dir="ltr">
              {s.daily.map((d) => (
                <span key={d.day} tabIndex={0} data-tip={`${d.day.slice(5)} : ${d.orders}`} aria-label={`${d.day}: ${d.orders}`}>
                  <i style={{ height: `${(d.orders / peak) * 100}%` }} />
                </span>
              ))}
            </div>
            <p className="st-axis" dir="ltr"><span>{s.daily[0]?.day}</span><span>{s.daily[s.daily.length - 1]?.day}</span></p>
            {active.length > 0 && (
              <details>
                <summary>{ar ? "عرض كجدول" : "Show as table"}</summary>
                <table><tbody>{active.map((d) => <tr key={d.day}><td dir="ltr">{d.day}</td><td>{d.orders}</td></tr>)}</tbody></table>
              </details>
            )}
          </section>
          <section className="st-panel"><h2>{ar ? "الأكثر مبيعاً" : "Best sellers"}</h2>{ranking(s.top.map((t) => ({ name: t.name, value: Number(t.sold) })))}</section>
          <section className="st-panel"><h2>{ar ? "المدن الأكثر طلباً" : "Top cities"}</h2>{ranking(s.cities.map((c) => ({ name: c.name, value: Number(c.orders) })))}</section>
        </div>
      )}
    </main>
  );
}
