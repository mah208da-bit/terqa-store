import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { dictionary, isLocale } from "@/lib/dictionary";
import { formatPrice, productName, type Product } from "@/lib/products";

export const dynamic = "force-dynamic";

export default async function AdminHome({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = dictionary[lang].admin;
  const { supabase } = await requireAdmin(lang);

  const { data } = await supabase
    .from("products")
    .select("id, slug, name_ar, name_en, price, currency, stock, image_url, is_active")
    .order("created_at", { ascending: false });
  const products = (data ?? []) as Product[];

  return (
    <main className="admin-wrap">
      <a className="auth-brand" href={`/${lang}`}>
        {dictionary[lang].brand}
      </a>
      <h1>{t.title}</h1>
      <p>
        <a className="btn btn-line-dark" href={`/${lang}/admin/orders`}>
          {dictionary[lang].orders.all}
        </a>
        <a className="btn btn-line-dark" href={`/${lang}/admin/settings`}>
          {dictionary[lang].settings.link}
        </a>
        <a className="btn btn-line-dark" href={`/${lang}/admin/shipping`}>
          {lang === "ar" ? "شركات الشحن" : "Shipping companies"}
        </a>
      </p>
      <div className="admin-bar">
        <h2>{t.products}</h2>
        <a className="btn btn-gold" href={`/${lang}/admin/products/new`}>
          {t.addProduct}
        </a>
      </div>

      {products.length === 0 ? (
        <p className="admin-empty">{t.empty}</p>
      ) : (
        <ul className="admin-list">
          {products.map((p) => (
            <li key={p.id}>
              {p.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="admin-thumb" src={p.image_url} alt="" />
              ) : (
                <span className="admin-thumb admin-thumb-empty" aria-hidden="true" />
              )}
              <div className="admin-item">
                <strong>{productName(p, lang)}</strong>
                <span>
                  {formatPrice(Number(p.price), p.currency, lang)} · {t.stock}: {p.stock} ·{" "}
                  {p.is_active ? t.visible : t.hidden}
                </span>
              </div>
              <a className="btn btn-line-dark" href={`/${lang}/admin/products/${p.id}`}>
                {t.edit}
              </a>
            </li>
          ))}
        </ul>
      )}
      <p className="auth-switch">
        <a href={`/${lang}/account`}>{dictionary[lang].auth.accountTitle}</a>
      </p>
    </main>
  );
}
