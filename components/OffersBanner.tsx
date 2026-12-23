import { getActiveOffers } from "@/lib/offers";

export default async function OffersBanner({ lang }: { lang: string }) {
  const offers = await getActiveOffers();
  if (offers.length === 0) return null;
  return (
    <a className="offers-banner" href={`/${lang}/offers`}>
      {lang === "ar" ? `🔥 عروض لفترة محدودة (${offers.length}) ←` : `🔥 Limited-time offers (${offers.length}) →`}
    </a>
  );
}
