import { notFound } from "next/navigation";
import StockAdjust from "@/components/StockAdjust";
import { requirePermission } from "@/lib/admin";
import { isLocale } from "@/lib/dictionary";

export const dynamic = "force-dynamic";

export default async function Inventory({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const ar = lang === "ar";
  const { supabase } = await requirePermission(lang, "inventory");
  const [{ data: products }, { data: sales }] = await Promise.all([
    supabase.from("products").select("id, name_ar, name_en, stock, min_stock, is_active"),
    supabase.rpc("sales_last_30_days"),
  ]);
  const sold = new Map(((sales ?? []) as { product_id: string; sold: number }[]).map((s) => [s.product_id, Number(s.sold)]));
  // 0 = out, 1 = low, 2 = fine
  const level = (p: { stock: number; min_stock: number | null }) => (p.stock <= 0 ? 0 : p.stock <= (p.min_stock ?? 3) ? 1 : 2);
  const rows = (products ?? []).slice().sort((a, b) => level(a) - level(b) || a.stock - b.stock);
  const count = (n: number) => rows.filter((p) => level(p) === n).length;

  return (
    <main className="admin-wrap">
      <p><a href={`/${lang}/admin`}>{ar ? "→ لوحة الإدارة" : "← Admin"}</a></p>
      <h1>{ar ? "المخزون" : "Inventory"}</h1>
      <p>
        {ar ? `نفد: ${count(0)} · قرّب يخلص: ${count(1)} · متوفر: ${count(2)}` : `Out: ${count(0)} · Low: ${count(1)} · OK: ${count(2)}`}
      </p>
      <p><small>{ar ? "المنتج اللي بيخلص بيتوقف بيعه تلقائياً، والطلب الملغي بترجع كميته." : "Sold-out products stop selling automatically; cancelled orders are restocked."}</small></p>
      <ul className="admin-list">
        {rows.map((p) => {
          const month = sold.get(p.id) ?? 0;
          return (
            <li key={p.id}>
              <div className="admin-item">
                <strong><a href={`/${lang}/admin/products/${p.id}`}>{ar ? p.name_ar : p.name_en}</a></strong>
                <span className={["stock-out", "stock-low", "stock-in"][level(p)]}>
                  {level(p) === 0 ? (ar ? "نفد المخزون" : "Out of stock") : (ar ? `المتوفر: ${p.stock}` : `Available: ${p.stock}`)}
                </span>
                <small>
                  {ar ? `انباع بآخر 30 يوم: ${month}` : `Sold in 30 days: ${month}`}
                  {month > 0 && p.stock > 0 && (ar ? ` · بيكفي تقريباً ${Math.ceil((p.stock * 30) / month)} يوم` : ` · about ${Math.ceil((p.stock * 30) / month)} days left`)}
                  {!p.is_active && (ar ? " · مخفي" : " · hidden")}
                </small>
              </div>
              <StockAdjust lang={lang} productId={p.id} />
            </li>
          );
        })}
      </ul>
    </main>
  );
}
