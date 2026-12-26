import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { toSVG } from "bwip-js/node";
import PrintButton from "@/components/PrintButton";
import { requirePermission } from "@/lib/admin";
import { isLocale } from "@/lib/dictionary";
import { formatPrice } from "@/lib/format";
import { orderCode } from "@/lib/orderCode";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

type Item = { product_name: string; quantity: number; free_shipping?: boolean };

export default async function OrderLabel({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string; id: string }>;
  searchParams: Promise<{ full?: string }>;
}) {
  const { lang, id } = await params;
  if (!isLocale(lang)) notFound();
  const ar = lang === "ar";
  // الافتراضي: باركود بس، بدون أي معلومة عن الزبون
  const full = (await searchParams).full === "1";
  const { supabase } = await requirePermission(lang, "orders");
  const { data: o } = await supabase.from("orders").select("*, order_items(product_name, quantity, free_shipping)").eq("id", id).is("deleted_at", null).maybeSingle();
  if (!o) notFound();

  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const origin = host ? `${h.get("x-forwarded-proto") ?? "https"}://${host}` : SITE_URL;
  const code = orderCode(o.id);
  // The QR opens the parcel page: name and contents for anyone, the full order for staff.
  const qr = toSVG({ bcid: "qrcode", text: `${origin}/${lang}/t/${o.id}`, scale: 3 });
  const bars = toSVG({ bcid: "code128", text: code, height: 12, includetext: false });
  const items = o.order_items as Item[];
  const paid = o.payment_status === "paid";
  const cod = o.payment_method !== "sham_cash";
  const carrier = items.some((i) => !i.free_shipping);
  const amount = formatPrice(Number(o.total), o.currency, lang);

  return (
    <main className="admin-wrap">
      <p><a href={`/${lang}/admin/orders/${o.id}`}>{ar ? "→ رجوع للطلب" : "← Back to order"}</a></p>
      <PrintButton label={ar ? "🖨 اطبع الملصق" : "🖨 Print label"} />
      <a className="tq-label-link tq-label-mode" href={full ? "label" : "label?full=1"}>
        {full ? (ar ? "بدي باركود بس" : "Barcode only") : ar ? "لشركة الشحن: ضيف العنوان" : "For the carrier: add address"}
      </a>
      <article className={full ? "label" : "label label-only"}>
        {full && (
        <>
        <header>
          <div><b>TERQA · ترقا</b><small>{new Date(o.created_at).toLocaleDateString("en-GB", { timeZone: "Asia/Damascus" })}</small></div>
          <span className="label-qr" dangerouslySetInnerHTML={{ __html: qr }} />
        </header>
        <section>
          <small>{ar ? "إلى" : "To"}</small>
          <strong>{o.shipping_name}</strong>
          <span><bdi dir="ltr">{o.shipping_phone}</bdi></span>
          <span>{o.shipping_city}، {o.shipping_address}</span>
        </section>
        <section className="label-money">
          {paid ? (
            <strong>{ar ? "مدفوع ✓" : "PAID ✓"}</strong>
          ) : cod ? (
            <strong>{ar ? "المطلوب عند الاستلام" : "Collect on delivery"}: {amount}</strong>
          ) : (
            <strong>{ar ? "شام كاش: لسا ما تأكد الدفع" : "Sham Cash: payment not confirmed"}</strong>
          )}
          <span>{carrier ? (ar ? "+ أجور الشحن على الزبون" : "+ carrier fee paid by customer") : ar ? "توصيل مجاني" : "Free shipping"}</span>
        </section>
        <section>
          <small>{ar ? "المحتويات" : "Contents"}</small>
          {items.map((i, n) => <span key={n}>{i.product_name} × {i.quantity}</span>)}
        </section>
        {(o.shipping_company_name || o.shipping_tracking_number) && (
          <section>
            <small>{ar ? "الشحن" : "Shipping"}</small>
            <span>{o.shipping_company_name} <bdi dir="ltr">{o.shipping_company_phone}</bdi></span>
            {o.shipping_tracking_number && <span>{ar ? "رقم البوليصة" : "Waybill"}: <bdi dir="ltr">{o.shipping_tracking_number}</bdi></span>}
          </section>
        )}
        </>
        )}
        {full ? (
          <footer>
            <span className="label-bars" dangerouslySetInnerHTML={{ __html: bars }} />
            <b dir="ltr">{code}</b>
          </footer>
        ) : (
          <a className="label-qr" href={`/${lang}/t/${o.id}`} dangerouslySetInnerHTML={{ __html: qr }} />
        )}
      </article>
    </main>
  );
}
