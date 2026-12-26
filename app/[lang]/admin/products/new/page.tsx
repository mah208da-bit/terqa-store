import { notFound } from "next/navigation";
import ProductForm from "@/components/ProductForm";
import { requirePermission } from "@/lib/admin";
import { dictionary, isLocale } from "@/lib/dictionary";

export const dynamic = "force-dynamic";

export default async function NewProduct({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = dictionary[lang].admin;
  const { supabase } = await requirePermission(lang, "products");

  const { data } = await supabase
    .from("categories")
    .select("id, name_ar, name_en")
    .order("sort_order");
  const categories = (data ?? []).map((c) => ({
    id: c.id as string,
    name: lang === "ar" ? (c.name_ar as string) : (c.name_en as string),
  }));

  return (
    <main className="admin-wrap">
      <a className="auth-brand" href={`/${lang}/admin`}>
        {t.back}
      </a>
      <h1>{t.addProduct}</h1>
      <ProductForm lang={lang} t={t} categories={categories} />
    </main>
  );
}
