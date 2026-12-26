import { notFound } from "next/navigation";
import StaffManager from "@/components/StaffManager";
import { requireAdmin } from "@/lib/admin";
import { dictionary, isLocale } from "@/lib/dictionary";

export const dynamic = "force-dynamic";

export default async function AdminTeam({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { supabase } = await requireAdmin(lang);
  const { data, error } = await supabase
    .from("staff_members")
    .select("id, email, display_name, user_id, can_manage_orders, full_access, permissions, is_active, created_at")
    .order("created_at", { ascending: false });

  return (
    <main className="admin-wrap">
      <a className="auth-brand" href={`/${lang}/admin`}>{dictionary[lang].admin.back}</a>
      <StaffManager staff={error ? [] : data ?? []} lang={lang} />
      {error && <p className="auth-msg auth-error">{lang === "ar" ? "يجب تشغيل ملف staff_permissions.sql بعد بقية ملفات إعداد قاعدة البيانات أولاً." : "Run supabase/staff_permissions.sql after the other database setup files."}</p>}
    </main>
  );
}
