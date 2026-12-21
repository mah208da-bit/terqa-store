import type { Metadata } from "next";
import { notFound } from "next/navigation";
import AddToCartButton from "@/components/AddToCartButton";
import { dictionary, isLocale } from "@/lib/dictionary";
import {
  formatPrice,
  getProductBySlug,
  productDescription,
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
  const p = await getProductBySlug(slug);
  if (!p) return {};
  return {
    title: `${productName(p, lang)} | ${dictionary[lang].brand}`,
    description: productDescription(p, lang).slice(0, 160),
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}) {
  const { lang, slug } = await params;
  if (!isLocale(lang)) notFound();
  const p = await getProductBySlug(slug);
  if (!p) notFound();
  const s = dictionary[lang].shop;

  return (
    <main className="product-page">
      <a className="auth-brand" href={`/${lang}`}>
        {s.back}
      </a>
      <div className="product-detail">
        {p.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="product-photo" src={p.image_url} alt={productName(p, lang)} />
        ) : (
          <div className="product-photo img-1" aria-hidden="true" />
        )}
        <div>
          <h1>{productName(p, lang)}</h1>
          <p className="product-price">{formatPrice(p.price, p.currency, lang)}</p>
          <p className={p.stock > 0 ? "stock-in" : "stock-out"}>
            {p.stock > 0 ? s.inStock : s.outOfStock}
          </p>
          {p.free_shipping && <p className="free-ship">{dictionary[lang].policies.freeShip}</p>}
          <div className="account-actions">
            <AddToCartButton
              disabled={p.stock <= 0}
              label={dictionary[lang].cartPage.add}
              addedLabel={dictionary[lang].cartPage.added}
              item={{
                id: p.id,
                slug: p.slug,
                name_ar: p.name_ar,
                name_en: p.name_en,
                price: p.price,
                currency: p.currency,
                image_url: p.image_url,
                free_shipping: p.free_shipping,
              }}
            />
            <a className="btn btn-line-dark" href={`/${lang}/cart`}>
              {dictionary[lang].cartPage.title}
            </a>
          </div>
          {productDescription(p, lang) && (
            <p className="product-desc">{productDescription(p, lang)}</p>
          )}
        </div>
      </div>
    </main>
  );
}
