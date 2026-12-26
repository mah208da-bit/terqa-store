import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/admin";
import { isLocale } from "@/lib/dictionary";

export const dynamic = "force-dynamic";

type Row = {
  user_id: string;
  items: { id: string; quantity: number }[];
  updated_at: string;
  profiles: { full_name: string | null; phone: string | null } | null;
};

/** Syrian mobile numbers to the international form wa.me expects. */
function waNumber(phone: string) {
  const digits = phone.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/\D/g, "").replace(/^00/, "");
  return digits.startsWith("09") ? "963" + digits.slice(1) : digits;
}

export default async function AbandonedCarts({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const ar = lang === "ar";
  const { supabase } = await requirePermission(lang, "carts");
  const { data } = await supabase
    .from("carts")
    .select("user_id, items, updated_at, profiles(full_name, phone)")
    .lt("updated_at", new Date(Date.now() - 3 * 3600000).toISOString())
    .order("updated_at", { ascending: false })
    .limit(50);
  const carts = (data ?? []) as unknown as Row[];
  const ids = [...new Set(carts.flatMap((c) => c.items.map((i) => i.id)))].filter((id) => /^[0-9a-f-]{36}$/i.test(String(id)));
  const { data: products } = ids.length
    ? await supabase.from("products").select("id, name_ar, name_en").in("id", ids)
    : { data: [] };
  const names = new Map((products ?? []).map((p) => [p.id, ar ? p.name_ar : p.name_en]));

  return (
    <main className="admin-wrap">
      <p><a href={`/${lang}/admin`}>{ar ? "→ لوحة الإدارة" : "← Admin"}</a></p>
      <h1>{ar ? "السلات المتروكة" : "Abandoned carts"}</h1>
      <p>{ar ? "زباين مسجلين تركوا منتجات بالسلة من أكتر من 3 ساعات." : "Signed-in customers who left items in their cart over 3 hours ago."}</p>
      {carts.length === 0 && <p className="admin-empty">{ar ? "ما في سلات متروكة." : "No abandoned carts."}</p>}
      <ul className="admin-list">
        {carts.map((c) => {
          const list = c.items.filter((i) => names.has(i.id)).map((i) => `${names.get(i.id)} × ${Number(i.quantity) || 1}`).join("، ");
          const name = c.profiles?.full_name || (ar ? "زبون" : "Customer");
          const phone = c.profiles?.phone ? waNumber(c.profiles.phone) : "";
          const message = ar
            ? `مرحبا ${name}، من متجر ترقا. لسا منتجاتك بالسلة: ${list}. إذا بدك مساعدة خبرنا.`
            : `Hi ${name}, this is TERQA. Your cart is still waiting: ${list}.`;
          return (
            <li key={c.user_id}>
              <div className="admin-item">
                <strong>{name}</strong>
                <span>{list}</span>
                <small>{new Date(c.updated_at).toLocaleString(ar ? "ar-SY-u-nu-latn" : "en-GB", { timeZone: "Asia/Damascus" })}</small>
              </div>
              {phone ? (
                <a className="btn btn-line-dark" href={`https://wa.me/${phone}?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer">
                  {ar ? "ذكّره على واتساب" : "Remind on WhatsApp"}
                </a>
              ) : (
                <small>{ar ? "ما في رقم بحسابه" : "No phone on account"}</small>
              )}
            </li>
          );
        })}
      </ul>
    </main>
  );
}
