import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { isLocale } from "@/lib/dictionary";

export const dynamic = "force-dynamic";

const waNumber = (phone: string) => phone.replace(/[^0-9]/g, "").replace(/^00/, "").replace(/^09/, "9639");

export default async function Customers({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const ar = lang === "ar";
  const q = String((await searchParams).q ?? "").trim().toLowerCase();
  const { supabase } = await requireAdmin(lang);
  const [{ data, error }, { data: orders }] = await Promise.all([
    supabase.from("profiles").select("id, full_name, phone, city, address, created_at").order("created_at", { ascending: false }).limit(1000),
    supabase.from("orders").select("user_id").is("deleted_at", null).limit(5000),
  ]);
  const counts = new Map<string, number>();
  for (const o of orders ?? []) counts.set(o.user_id, (counts.get(o.user_id) ?? 0) + 1);
  const all = data ?? [];
  const rows = q ? all.filter((c) => `${c.full_name ?? ""} ${c.phone ?? ""} ${c.city ?? ""}`.toLowerCase().includes(q)) : all;

  return (
    <main className="admin-wrap">
      <p><a href={`/${lang}/admin`}>{ar ? "→ لوحة الإدارة" : "← Admin"}</a></p>
      <h1>{ar ? "العملاء المسجلون" : "Registered customers"}</h1>
      <form className="tq-find" role="search">
        <input type="search" name="q" defaultValue={q} placeholder={ar ? "ابحث بالاسم أو الرقم أو المدينة" : "Search name, phone or city"} />
        <button className="tq-gold" type="submit">{ar ? "بحث" : "Search"}</button>
      </form>
      {error && <p className="auth-msg auth-error">{ar ? "ما قدرنا نجيب العملاء." : "Could not load customers."}</p>}
      {!error && rows.length === 0 && <p className="admin-empty">{ar ? "ما في نتائج." : "No customers found."}</p>}
      <ul className="admin-list">
        {rows.map((c) => (
          <li key={c.id}>
            <span className="tq-avatar" aria-hidden="true">{(c.full_name || "؟").trim().charAt(0)}</span>
            <div className="admin-item">
              <strong>{c.full_name || (ar ? "بدون اسم" : "No name")}</strong>
              {c.phone && <span><bdi dir="ltr">{c.phone}</bdi></span>}
              {(c.city || c.address) && <span>{[c.city, c.address].filter(Boolean).join("، ")}</span>}
              <small>{ar ? "طلباته" : "Orders"}: {counts.get(c.id) ?? 0} · {ar ? "انضم" : "Joined"} {new Date(c.created_at).toLocaleDateString(ar ? "ar-SY-u-nu-latn" : "en-GB", { timeZone: "Asia/Damascus" })}</small>
            </div>
            {c.phone && (
              <a className="btn btn-line-dark" href={`https://wa.me/${waNumber(c.phone)}`} target="_blank" rel="noopener noreferrer">{ar ? "واتساب" : "WhatsApp"}</a>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}
