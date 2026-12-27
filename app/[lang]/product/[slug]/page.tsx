import SiteHeader from "@/components/SiteHeader";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ProductGallery from "@/components/ProductGallery";
import AddToCartButton from "@/components/AddToCartButton";
import FavoriteButton from "@/components/FavoriteButton";
import Countdown from "@/components/Countdown";
import Recommendations from "@/components/Recommendations";
import ProductReviews from "@/components/ProductReviews";
import { dictionary, isLocale } from "@/lib/dictionary";
import { SITE_URL } from "@/lib/site";
import {
  formatPrice,
  getEffectivePrice,
  hasActiveDiscount,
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
  const title = productName(p, lang);
  const description = productDescription(p, lang).slice(0, 160) || title;
  return {
    title: { absolute: `${title} | ${dictionary[lang].brand}` },
    description,
    alternates: {
      canonical: `/${lang}/product/${p.slug}`,
      languages: { ar: `/ar/product/${p.slug}`, en: `/en/product/${p.slug}` },
    },
    openGraph: {
      title,
      description,
      type: "website",
      ...(p.image_url ? { images: [p.image_url] } : {}),
    },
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
  const salePrice = getEffectivePrice(p);
  const discounted = hasActiveDiscount(p);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: productName(p, lang),
    description: productDescription(p, lang) || undefined,
    image: p.image_url ? [p.image_url, ...(p.extra_images ?? [])] : undefined,
    offers: {
      "@type": "Offer",
      price: salePrice,
      priceCurrency: p.currency,
      availability: p.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      url: `${SITE_URL}/${lang}/product/${p.slug}`,
    },
  };

  return (
    <main className="product-page tq-shop">
      <SiteHeader lang={lang} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <div className="product-detail product-detail-premium">
        <ProductGallery
          key={p.id}
          ar={lang === "ar"}
          alt={productName(p, lang)}
          images={[p.image_url, ...(p.extra_images ?? [])].filter((u): u is string => !!u)}
          video={p.video_url ?? null}
        />
        <div className="product-info-panel">
          <span className="product-detail-kicker">{lang === "ar" ? "ترقا · اختير بعناية" : "TERQA · SELECTED FOR YOU"}</span>
          <h1>{productName(p, lang)}</h1>
          <p className="product-price">{discounted && <del className="product-old-price">{formatPrice(p.price, p.currency, lang)}</del>} <strong>{formatPrice(salePrice, p.currency, lang)}</strong>{discounted && p.price > 0 && <span className="product-sale-label">{lang === "ar" ? "وفر " + Math.round(((p.price - salePrice) / p.price) * 100) + "%" : "SAVE " + Math.round(((p.price - salePrice) / p.price) * 100) + "%"}</span>}</p>
          {discounted && <Countdown endsOn={p.discount_ends_on} lang={lang} />}
          <p className={p.stock <= 0 ? "stock-out" : p.stock <= (p.min_stock ?? 3) ? "stock-low" : "stock-in"}>
            {p.stock <= 0
              ? s.outOfStock
              : p.stock <= (p.min_stock ?? 3)
                ? (lang === "ar" ? "متبقي " + p.stock + " فقط — سارع بالطلب" : "Only " + p.stock + " left — order soon")
                : s.inStock}
          </p>
          {p.free_shipping && <p className="free-ship">{dictionary[lang].policies.freeShip}</p>}
          <div className="account-actions product-detail-actions">
            <AddToCartButton
              disabled={p.stock <= 0}
              maxQuantity={p.stock}
              label={dictionary[lang].cartPage.add}
              addedLabel={dictionary[lang].cartPage.added}
              item={{
                id: p.id,
                slug: p.slug,
                name_ar: p.name_ar,
                name_en: p.name_en,
                price: salePrice,
                currency: p.currency,
                image_url: p.image_url,
                free_shipping: p.free_shipping,
              }}
            />
            <span className="detail-favorite"><FavoriteButton productId={p.id} label={lang === "ar" ? "إضافة إلى المفضلة" : "Add to favorites"} /></span>
            <a className="btn btn-line-dark" href={`/${lang}/cart`}>
              {dictionary[lang].cartPage.title}
            </a>
          </div>
          {productDescription(p, lang) && (
            <p className="product-desc">{productDescription(p, lang)}</p>
          )}
        </div>
      </div>
      <Recommendations key={p.id} lang={lang} productId={p.id} />
      <ProductReviews productId={p.id} lang={lang} />
    </main>
  );
}
