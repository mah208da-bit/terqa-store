import { notFound } from "next/navigation";
import CartView from "@/components/CartView";
import { dictionary, isLocale } from "@/lib/dictionary";

export default async function CartPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = dictionary[lang].cartPage;

  return (
    <main className="admin-wrap">
      <a className="auth-brand" href={`/${lang}`}>
        {dictionary[lang].brand}
      </a>
      <h1>{t.title}</h1>
      <CartView lang={lang} t={t} />
    </main>
  );
}
