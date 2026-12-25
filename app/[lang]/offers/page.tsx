import SiteHeader from "@/components/SiteHeader";
import { notFound } from "next/navigation";
import CardRating from "@/components/CardRating";
import Countdown from "@/components/Countdown";
import { dictionary, isLocale } from "@/lib/dictionary";
import { getActiveOffers } from "@/lib/offers";
import { formatPrice, getEffectivePrice, productName, type Product } from "@/lib/products";

export const dynamic = "force-dynamic";

export default async function OffersPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const ar = lang === "ar";
  const offers = await getActiveOffers();
  const today = new Date().toISOString().slice(0, 10);
  const daily = offers.filter((p) => p.discount_ends_on === today);
  const others = offers.filter((p) => p.discount_ends_on !== today);

  const grid = (items: Product[]) => (
    <ul className="product-grid">
      {items.map((p, i) => (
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
            <p className="price">
              <del className="product-old-price">{formatPrice(p.price, p.currency, lang)}</del>{" "}
              <strong>{formatPrice(getEffectivePrice(p), p.currency, lang)}</strong>
            </p>
            <Countdown endsOn={p.discount_ends_on} lang={lang} />
            <a className="btn btn-ink" href={`/${lang}/product/${p.slug}`}>{dictionary[lang].shop.view}</a>
          </div>
        </li>
      ))}
    </ul>
  );

  return (
    <main className="product-page tq-shop">
      <SiteHeader lang={lang} />
      <h1>{ar ? "العروض" : "Offers"}</h1>
      {offers.length === 0 && <p className="admin-empty">{ar ? "ما في عروض حالياً." : "No offers right now."}</p>}
      {daily.length > 0 && (<section><h2>{ar ? "عروض اليوم" : "Today's deals"}</h2>{grid(daily)}</section>)}
      {others.length > 0 && (<section><h2>{ar ? "عروض لفترة محدودة" : "Limited-time offers"}</h2>{grid(others)}</section>)}
    </main>
  );
}
