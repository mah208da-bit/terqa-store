import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/admin";
import { isLocale } from "@/lib/dictionary";

export const dynamic = "force-dynamic";

export default async function Subscribers({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const ar = lang === "ar";
  const { supabase } = await requirePermission(lang, "subscribers");
  const { data } = await supabase.from("subscribers").select("email").order("created_at", { ascending: false }).limit(1000);
  return (
    <main className="admin-wrap">
      <p><a href={`/${lang}/admin`}>{ar ? "→ لوحة الإدارة" : "← Admin"}</a></p>
      <h1>{ar ? "مشتركين النشرة" : "Newsletter subscribers"}</h1>
      {data?.length ? (
        <textarea readOnly dir="ltr" rows={14} style={{ width: "100%" }} value={data.map((r) => r.email).join("\n")} />
      ) : (
        <p className="admin-empty">{ar ? "لسا ما في مشتركين." : "No subscribers yet."}</p>
      )}
    </main>
  );
}
