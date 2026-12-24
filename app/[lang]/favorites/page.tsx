import { notFound } from "next/navigation";
import FavoritesList from "@/components/FavoritesList";
import { dictionary, isLocale } from "@/lib/dictionary";

export default async function FavoritesPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return (
    <main className="product-page">
      <a className="auth-brand" href={`/${lang}`}>{dictionary[lang].shop.back}</a>
      <h1>{lang === "ar" ? "المفضلة" : "Favorites"}</h1>
      <FavoritesList lang={lang} />
    </main>
  );
}
