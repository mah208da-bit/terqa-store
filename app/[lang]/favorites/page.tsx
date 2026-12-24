import { notFound } from "next/navigation";
import FavoritesList from "@/components/FavoritesList";
import { dictionary, isLocale } from "@/lib/dictionary";

export default async function FavoritesPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return (
    <main className="tq-page">
      <header className="tq-hero">
        <a href={`/${lang}`}>{lang === "ar" ? "→ المتجر" : "← Store"}</a>
        <a href={`/${lang}/account`}>{lang === "ar" ? "حسابي" : "My account"}</a>
        <span>TERQA · ترقا</span>
        <h1>{lang === "ar" ? "المفضلة" : "Favorites"}</h1>
      </header>
      <FavoritesList lang={lang} />
    </main>
  );
}
