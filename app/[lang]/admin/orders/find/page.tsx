import { notFound, redirect } from "next/navigation";
import { requirePermission } from "@/lib/admin";
import { isLocale } from "@/lib/dictionary";
import { codeRange } from "@/lib/orderCode";

export const dynamic = "force-dynamic";

export default async function FindOrder({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ code?: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const ar = lang === "ar";
  const code = String((await searchParams).code ?? "");
  const { supabase } = await requirePermission(lang, "orders");
  const range = codeRange(code);
  if (range) {
    const { data } = await supabase.from("orders").select("id").gte("id", range.from).lte("id", range.to).limit(1);
    if (data?.[0]) redirect(`/${lang}/admin/orders/${data[0].id}`);
  }
  return (
    <main className="admin-wrap">
      <p><a href={`/${lang}/admin/orders`}>{ar ? "→ كل الطلبات" : "← All orders"}</a></p>
      <h1>{ar ? "ما لقينا الطلب" : "Order not found"}</h1>
      <p className="admin-empty">{ar ? "تأكد من الرمز المكتوب تحت الباركود (8 أحرف وأرقام)." : "Check the 8-character code under the barcode."}</p>
    </main>
  );
}
