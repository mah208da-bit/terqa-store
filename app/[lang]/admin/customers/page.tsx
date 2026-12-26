import { notFound } from "next/navigation";
import CustomerTrashButton from "@/components/CustomerTrashButton";
import { requirePermission } from "@/lib/admin";
import { isLocale } from "@/lib/dictionary";

export const dynamic = "force-dynamic";

const waNumber = (phone: string) => phone.replace(/[^0-9]/g, "").replace(/^00/, "").replace(/^09/, "9639");

export default async function Customers({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ q?: string; view?: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const ar = lang === "ar";
  const query = await searchParams;
  const q = String(query.q ?? "").trim().toLowerCase();
  const trash = query.view === "trash";
  const { supabase } = await requirePermission(lang, "customers");
  const [{ data, error }, { data: orders }, { data: hiddenData }, { data: cartData }] = await Promise.all([
    supabase.from("profiles").select("id, full_name, phone, city, address, created_at").order("created_at", { ascending: false }).limit(1000),
    supabase.from("orders").select("user_id").is("deleted_at", null).limit(5000),
    supabase.from("hidden_customers").select("user_id"),
    supabase.from("carts").select("user_id, items").limit(1000),
  ]);
  const counts = new Map<string, number>();
  for (const o of orders ?? []) counts.set(o.user_id, (counts.get(o.user_id) ?? 0) + 1);
  const hidden = new Set((hiddenData ?? []).map((h) => h.user_id));
  const all = (data ?? []).filter((c) => hidden.has(c.id) === trash);

  // What each customer has in their shopping cart right now.
  const carts = new Map((cartData ?? []).map((c) => [c.user_id, c.items as { id: string; quantity: number }[]]));
  const ids = [...new Set((cartData ?? []).flatMap((c) => (c.items as { id: string }[]).map((i) => i.id)))].filter((id) => /^[0-9a-f-]{36}$/i.test(String(id)));
  const { data: products } = ids.length
    ? await supabase.from("products").select("id, name_ar, name_en").in("id", ids)
    : { data: [] };
  const names = new Map((products ?? []).map((p) => [p.id, ar ? p.name_ar : p.name_en]));
  const cartText = (id: string) =>
    (carts.get(id) ?? []).filter((i) => names.has(i.id)).map((i) => `${names.get(i.id)} × ${Number(i.quantity) || 1}`).join("، ");
  const rows = q ? all.filter((c) => `${c.full_name ?? ""} ${c.phone ?? ""} ${c.city ?? ""}`.toLowerCase().includes(q)) : all;

  return (
    <main className="admin-wrap">
      <p><a href={`/${lang}/admin`}>{ar ? "→ لوحة الإدارة" : "← Admin"}</a></p>
      <h1>{trash ? (ar ? "العملاء المحذوفين" : "Deleted customers") : ar ? "العملاء المسجلون" : "Registered customers"}</h1>
      <p>
        <a className="admin-text-link" href={trash ? `/${lang}/admin/customers` : `/${lang}/admin/customers?view=trash`}>
          {trash ? (ar ? "→ رجوع للعملاء" : "← Back to customers") : `🗑 ${ar ? "سلة المحذوفات" : "Trash"} (${hidden.size})`}
        </a>
      </p>
      <form className="tq-find" role="search">
        {trash && <input type="hidden" name="view" value="trash" />}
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
              {cartText(c.id) && <span className="tq-incart">🛒 {ar ? "بسلته" : "In cart"}: {cartText(c.id)}</span>}
            </div>
            {c.phone && (
              <a className="btn btn-line-dark" href={`https://wa.me/${waNumber(c.phone)}`} target="_blank" rel="noopener noreferrer">{ar ? "واتساب" : "WhatsApp"}</a>
            )}
            <CustomerTrashButton userId={c.id} lang={lang} restore={trash} />
          </li>
        ))}
      </ul>
    </main>
  );
}
