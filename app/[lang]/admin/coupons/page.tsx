import { notFound } from "next/navigation";
import CouponsManager, { type CouponRow } from "@/components/CouponsManager";
import { requirePermission } from "@/lib/admin";
import { isLocale } from "@/lib/dictionary";

export const dynamic = "force-dynamic";

export default async function AdminCoupons({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { supabase } = await requirePermission(lang, "coupons");
  // Personal (points) codes are not listed here.
  const { data } = await supabase.from("coupons").select("*").is("user_id", null).order("created_at", { ascending: false });
  return (
    <main className="admin-wrap">
      <p><a href={`/${lang}/admin`}>{lang === "ar" ? "→ لوحة الإدارة" : "← Admin"}</a></p>
      <h1>{lang === "ar" ? "الكوبونات" : "Coupons"}</h1>
      <CouponsManager lang={lang} coupons={(data ?? []) as CouponRow[]} />
    </main>
  );
}
