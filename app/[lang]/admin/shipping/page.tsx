import { notFound } from "next/navigation";
import ShippingCompaniesManager from "@/components/ShippingCompaniesManager";
import { requirePermission } from "@/lib/admin";
import { dictionary, isLocale } from "@/lib/dictionary";

export const dynamic = "force-dynamic";

export default async function AdminShipping({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { supabase } = await requirePermission(lang, "shipping");
  const { data } = await supabase
    .from("shipping_companies")
    .select("id, name, phone, tracking_url, notes, is_active")
    .order("created_at", { ascending: false });

  return (
    <main className="admin-wrap">
      <a className="auth-brand" href={`/${lang}/admin`}>{dictionary[lang].admin.back}</a>
      <h1>{lang === "ar" ? "إدارة شركات الشحن" : "Shipping companies"}</h1>
      <p>{lang === "ar" ? "أضف شركات الشحن التي تتعامل معها، ثم اختر الشركة المناسبة لكل طلب من صفحة الطلبات." : "Add your shipping partners, then assign one to each order from the orders page."}</p>
      <ShippingCompaniesManager companies={data ?? []} lang={lang} />
    </main>
  );
}
