import { notFound } from "next/navigation";
import OffersManager, { type OfferRow } from "@/components/OffersManager";
import { requirePermission } from "@/lib/admin";
import { isLocale } from "@/lib/dictionary";

export const dynamic = "force-dynamic";

export default async function AdminOffers({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { supabase } = await requirePermission(lang, "offers");
  const { data } = await supabase
    .from("products")
    .select("id, name_ar, name_en, price, currency, discount_type, discount_value, discount_starts_on, discount_ends_on")
    .order("created_at", { ascending: false });
  return (
    <main className="admin-wrap">
      <p><a href={`/${lang}/admin`}>{lang === "ar" ? "→ لوحة الإدارة" : "← Admin"}</a></p>
      <h1>{lang === "ar" ? "إدارة العروض" : "Manage offers"}</h1>
      <OffersManager lang={lang} products={(data ?? []) as OfferRow[]} />
    </main>
  );
}
