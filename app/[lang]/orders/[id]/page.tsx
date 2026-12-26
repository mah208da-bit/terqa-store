import SiteHeader from "@/components/SiteHeader";
import { notFound, redirect } from "next/navigation";
import { dictionary, isLocale } from "@/lib/dictionary";
import { formatPrice } from "@/lib/format";
import CopyButton from "@/components/CopyButton";
import PaymentReferenceForm from "@/components/PaymentReferenceForm";
import { getSettings } from "@/lib/settings";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type Item = { product_name: string; unit_price: number; quantity: number; free_shipping?: boolean };

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string; id: string }>;
  searchParams: Promise<{ placed?: string }>;
}) {
  const { lang, id } = await params;
  const { placed } = await searchParams;
  if (!isLocale(lang)) notFound();
  const t = dictionary[lang].orders;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/${lang}/login`);

  const { data: order } = await supabase
    .from("orders")
    .select(
      "id, coupon_code, discount_amount, status, payment_method, payment_status, payment_reference, total, currency, created_at, shipping_name, shipping_phone, shipping_city, shipping_address, shipping_company_name, shipping_company_phone, shipping_tracking_url, shipping_tracking_number, shipping_expected_date, shipping_note, order_items(product_name, unit_price, quantity, free_shipping)",
    )
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!order) notFound();

  const isSham = order.payment_method === "sham_cash";
  const settings = isSham && order.payment_status !== "paid" ? await getSettings(supabase) : {};
  const tt = t as Record<string, string>;
  const items = (order.order_items ?? []) as Item[];
  const statusLabel = (t as Record<string, string>)[order.status] ?? order.status;
  const date = new Date(order.created_at).toLocaleDateString(
    lang === "ar" ? "ar-SY-u-nu-latn" : "en-US",
  );
  const trackingSteps = ["pending", "confirmed", "shipped", "in_transit", "delivered"];
  const currentStep = trackingSteps.indexOf(order.status);

  return (
    <main className="admin-wrap tq-shop">
      <SiteHeader lang={lang} />
      <h1>
        {t.order} #{order.id.slice(0, 8)}
      </h1>
      {placed && (
        <p className="auth-msg auth-info" role="status">
          {t.thanks}
        </p>
      )}
      <section className="tracking-panel" aria-labelledby="tracking-title">
        <h2 id="tracking-title">{tt.trackingTitle}</h2>
        {order.status === "cancelled" ? (
          <p className="tracking-cancelled">{tt.cancelled}</p>
        ) : (
          <ol className="order-tracking">
            {trackingSteps.map((step, index) => (
              <li
                key={step}
                className={`tracking-step ${currentStep >= index ? "is-complete" : ""} ${currentStep === index ? "is-current" : ""}`}
                aria-current={currentStep === index ? "step" : undefined}
              >
                <span className="tracking-dot" aria-hidden="true">
                  {currentStep > index ? "✓" : index + 1}
                </span>
                <strong>{tt[step]}</strong>
              </li>
            ))}
          </ol>
        )}
      </section>
      {(order.shipping_company_name || order.shipping_company_phone || order.shipping_tracking_url || order.shipping_tracking_number || order.shipping_expected_date || order.shipping_note) && (
        <section className="tracking-panel" aria-labelledby="carrier-title">
          <h2 id="carrier-title">{lang === "ar" ? "تفاصيل الشحنة" : "Shipment details"}</h2>
          {order.shipping_company_name && (
            <p><strong>{lang === "ar" ? "شركة الشحن:" : "Shipping company:"}</strong> {order.shipping_company_name}</p>
          )}
          {order.shipping_company_phone && (
            <p><strong>{lang === "ar" ? "هاتف الشركة:" : "Company phone:"}</strong> <a dir="ltr" href={`tel:${order.shipping_company_phone}`}>{order.shipping_company_phone}</a></p>
          )}
          {order.shipping_tracking_number && (
            <p><strong>{lang === "ar" ? "رقم التتبع:" : "Tracking number:"}</strong> <span dir="ltr">{order.shipping_tracking_number}</span></p>
          )}
          {order.shipping_expected_date && (
            <p><strong>{lang === "ar" ? "موعد الوصول المتوقع:" : "Expected delivery:"}</strong> {new Date(`${order.shipping_expected_date}T00:00:00`).toLocaleDateString(lang === "ar" ? "ar-SY-u-nu-latn" : "en-US")}</p>
          )}
          {order.shipping_note && <p>{order.shipping_note}</p>}
          {order.shipping_tracking_url && (order.shipping_tracking_url.startsWith("https://") || order.shipping_tracking_url.startsWith("http://")) && (
            <p><a className="btn btn-line-dark" href={order.shipping_tracking_url} target="_blank" rel="noopener noreferrer">{lang === "ar" ? "تابع الشحنة لدى شركة الشحن" : "Track with shipping company"}</a></p>
          )}
        </section>
      )}
      <dl className="account-stats">
        <div>
          <dt>{t.status}</dt>
          <dd>{statusLabel}</dd>
          <small>
            {t.date}: {date} · {isSham ? t.methodSham : t.methodCod}
          </small>
        </div>
        {isSham && (
          <div>
            <dt>{t.paymentStatus}</dt>
            <dd>{tt[order.payment_status] ?? order.payment_status}</dd>
            {order.payment_reference && (
              <small>
                {t.refShown}: <span dir="ltr">{order.payment_reference}</span>
              </small>
            )}
          </div>
        )}
      </dl>
      {isSham && order.payment_status !== "paid" && order.status !== "cancelled" && (
        <section className="sham-box">
          <h2>{t.shamTitle}</h2>
          <p>{t.shamIntro}</p>
          <p className="cart-total">
            {t.amount}: <strong>{formatPrice(Number(order.total), order.currency, lang)}</strong>
          </p>
          <div className="sham-qr">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/sham-cash-qr.png" alt={t.scan} width={220} height={220} />
            <small>{t.scan}</small>
          </div>
          {settings.sham_cash_account ? (
            <div className="sham-account">
              <span>{t.orCode}</span>
              <strong dir="ltr" className="sham-code">{settings.sham_cash_account}</strong>
              <CopyButton text={settings.sham_cash_account} label={t.copy} doneLabel={t.copied} />
              {settings.sham_cash_name && (
                <p>
                  {t.holder}: <strong>{settings.sham_cash_name}</strong>
                </p>
              )}
              {settings.sham_cash_note && <p>{settings.sham_cash_note}</p>}
            </div>
          ) : (
            <p className="auth-msg auth-error">{t.noAccount}</p>
          )}
          <PaymentReferenceForm orderId={order.id} initial={order.payment_reference ?? ""} t={tt} />
        </section>
      )}
      <h2>{t.items}</h2>
      <ul className="admin-list">
        {items.map((i, n) => (
          <li key={n}>
            <div className="admin-item">
              <strong>{i.product_name}</strong>
              <span>
                {formatPrice(Number(i.unit_price), order.currency, lang)} × {i.quantity}
                {i.free_shipping && <small className="free-ship">{lang === "ar" ? "توصيل مجاني لهذا المنتج فقط" : "Free shipping for this product only"}</small>}
              </span>
            </div>
          </li>
        ))}
      </ul>
      {Number(order.discount_amount) > 0 && (
        <p>{lang === "ar" ? "خصم الكود" : "Code discount"} <span dir="ltr">{order.coupon_code}</span>: − {formatPrice(Number(order.discount_amount), order.currency, lang)}</p>
      )}
      <p className="cart-total">
        {t.total}: <strong>{formatPrice(Number(order.total), order.currency, lang)}</strong>
      </p>
      <p className="auth-switch">
        {order.shipping_name} · {order.shipping_phone}
        <br />
        {order.shipping_city}، {order.shipping_address}
      </p>
      <div className="account-actions">
        <a className="btn btn-line-dark" href={`/${lang}/account`}>
          {dictionary[lang].auth.accountTitle}
        </a>
      </div>
    </main>
  );
}
