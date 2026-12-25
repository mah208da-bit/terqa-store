import SiteHeader from "@/components/SiteHeader";
import { notFound } from "next/navigation";
import CardRating from "@/components/CardRating";
import { dictionary, isLocale } from "@/lib/dictionary";
import { formatPrice, getEffectivePrice, hasActiveDiscount, productName } from "@/lib/products";
import { searchProducts } from "@/lib/search";
import { getCategories } from "@/lib/categories";

export const dynamic = "force-dynamic";

export default async function SearchPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ q?: string; category?: string; min?: string; max?: string; currency?: string; stock?: string; sale?: string; free?: string; sort?: string }>;
}) {
  const { lang } = await params;
  const sp = await searchParams;
  const q = sp.q ?? "";
  if (!isLocale(lang)) notFound();
  const t = dictionary[lang];
  const s = t.shop;
  const query = q.slice(0, 80);
  const num = (v?: string) => (v && Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : undefined);
  const [results, categories] = await Promise.all([
    searchProducts(query, {
      category: sp.category || undefined, min: num(sp.min), max: num(sp.max), currency: sp.currency === "SYP" ? "SYP" : "USD",
      inStock: sp.stock === "1", sale: sp.sale === "1", freeShip: sp.free === "1", sort: sp.sort || undefined,
    }),
    getCategories(lang),
  ]);
  const ar = lang === "ar";

  return (
    <main className="product-page tq-shop">
      <SiteHeader lang={lang} />
      <form key={JSON.stringify(sp)} className="auth-form search-filters" role="search" action={`/${lang}/search`}>
        <input type="search" name="q" defaultValue={query} placeholder={t.search} aria-label={t.search} />
        <div className="filter-grid">
          <label><span>{ar ? "القسم" : "Category"}</span>
            <select name="category" defaultValue={sp.category ?? ""}>
              <option value="">{ar ? "كل الأقسام" : "All"}</option>
              {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
            </select></label>
          <label><span>{ar ? "الترتيب" : "Sort"}</span>
            <select name="sort" defaultValue={sp.sort ?? ""}>
              <option value="">{ar ? "الأنسب" : "Best match"}</option>
              <option value="new">{ar ? "الأحدث" : "Newest"}</option>
              <option value="cheap">{ar ? "الأرخص" : "Price: low to high"}</option>
              <option value="expensive">{ar ? "الأغلى" : "Price: high to low"}</option>
              <option value="rating">{ar ? "الأعلى تقييماً" : "Top rated"}</option>
            </select></label>
          <label><span>{ar ? "السعر من" : "Min price"}</span><input type="number" name="min" min="0" step="any" dir="ltr" defaultValue={sp.min ?? ""} /></label>
          <label><span>{ar ? "السعر إلى" : "Max price"}</span><input type="number" name="max" min="0" step="any" dir="ltr" defaultValue={sp.max ?? ""} /></label>
          <label><span>{ar ? "العملة (للسعر)" : "Currency"}</span>
            <select name="currency" defaultValue={sp.currency ?? "USD"}><option value="USD">USD</option><option value="SYP">SYP</option></select></label>
        </div>
        <div className="filter-checks">
          <label className="admin-check"><input type="checkbox" name="stock" value="1" defaultChecked={sp.stock === "1"} /><span>{ar ? "المتوفر بس" : "In stock"}</span></label>
          <label className="admin-check"><input type="checkbox" name="sale" value="1" defaultChecked={sp.sale === "1"} /><span>{ar ? "عليه خصم" : "On sale"}</span></label>
          <label className="admin-check"><input type="checkbox" name="free" value="1" defaultChecked={sp.free === "1"} /><span>{ar ? "توصيل مجاني" : "Free delivery"}</span></label>
        </div>
        <div className="account-actions">
          <button type="submit" className="btn btn-gold">{ar ? "بحث" : "Search"}</button>
          <a className="btn btn-line-dark" href={`/${lang}/search`}>{ar ? "مسح الفلاتر" : "Clear"}</a>
          <a className="btn btn-line-dark" href={`/${lang}/favorites`}>{ar ? "المفضلة ♥" : "Favorites ♥"}</a>
        </div>
      </form>
      {query.trim() && (
        <h1>
          {s.searchFor} «{query}»
        </h1>
      )}
      {results.length === 0 ? (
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
                {p.stock <= 0 && <p className="stock-out">{lang === "ar" ? "نفد المخزون" : "Out of stock"}</p>}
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
