import SiteHeader from "@/components/SiteHeader";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CardRating from "@/components/CardRating";
import { dictionary, isLocale } from "@/lib/dictionary";
import {
  formatPrice,
  getEffectivePrice,
  hasActiveDiscount,
  getCategoryWithProducts,
  productName,
} from "@/lib/products";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!isLocale(lang)) return {};
  const c = await getCategoryWithProducts(slug);
  if (!c) return {};
  return {
    title: { absolute: `${lang === "ar" ? c.name_ar : c.name_en} | ${dictionary[lang].brand}` },
    alternates: {
      canonical: `/${lang}/category/${slug}`,
      languages: { ar: `/ar/category/${slug}`, en: `/en/category/${slug}` },
    },
  };
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}) {
  const { lang, slug } = await params;
  if (!isLocale(lang)) notFound();
  const c = await getCategoryWithProducts(slug);
  if (!c) notFound();
  const s = dictionary[lang].shop;

  return (
    <main className="product-page tq-shop">
      <SiteHeader lang={lang} />
      <h1>{lang === "ar" ? c.name_ar : c.name_en}</h1>
      {c.products.length === 0 ? (
        <p className="admin-empty">{s.emptyCategory}</p>
      ) : (
        <ul className="product-grid">
          {c.products.map((p, i) => (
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
