import { notFound } from "next/navigation";
import CardRating from "@/components/CardRating";
import { dictionary, isLocale } from "@/lib/dictionary";
import { formatPrice, getEffectivePrice, hasActiveDiscount, productName } from "@/lib/products";
import { searchProducts } from "@/lib/search";

export const dynamic = "force-dynamic";

export default async function SearchPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const { lang } = await params;
  const { q = "" } = await searchParams;
  if (!isLocale(lang)) notFound();
  const t = dictionary[lang];
  const s = t.shop;
  const query = q.slice(0, 80);
  const results = query.trim() ? await searchProducts(query) : [];

  return (
    <main className="product-page">
      <a className="auth-brand" href={`/${lang}`}>
        {s.back}
      </a>
      <form className="search search-page" role="search" action={`/${lang}/search`}>
        <input type="search" name="q" defaultValue={query} placeholder={t.search} aria-label={t.search} autoFocus />
      </form>
      {query.trim() && (
        <h1>
          {s.searchFor} «{query}»
        </h1>
      )}
      {query.trim() && results.length === 0 ? (
        <p className="admin-empty">{s.noResults}</p>
      ) : (
        <ul className="product-grid">
          {results.map((p, i) => (
            <li key={p.id} className="product">
              <a href={`/${lang}/product/${p.slug}`}>
                {p.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="product-img" src={p.image_url} alt={productName(p, lang)} />
                ) : (
                  <div className={`product-img img-${(i % 4) + 1}`} aria-hidden="true" />
                )}
              </a>
              <div className="product-body">
                <h3>{productName(p, lang)}</h3>
                <CardRating productId={p.id} />
                <p className="price">{hasActiveDiscount(p) && <del className="product-old-price">{formatPrice(p.price, p.currency, lang)}</del>} <strong>{formatPrice(getEffectivePrice(p), p.currency, lang)}</strong>{hasActiveDiscount(p) && <span className="product-sale-label">{lang === "ar" ? "خصم" : "SALE"}</span>}</p>
                <a className="btn btn-ink" href={`/${lang}/product/${p.slug}`}>
                  {s.view}
                </a>
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
