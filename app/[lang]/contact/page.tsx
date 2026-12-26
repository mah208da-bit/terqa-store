import SiteHeader from "@/components/SiteHeader";
import { notFound } from "next/navigation";
import { isLocale } from "@/lib/dictionary";
import { createClient } from "@/lib/supabase/server";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

type ContactItem = { key: string; label: string; value: string; href: string; external: boolean };

function whatsappHref(value: string) {
  if (/^https?:\/\//i.test(value)) return value;
  let phone = value.replace(/\D/g, "").replace(/^00/, "");
  if (phone.startsWith("09")) phone = `963${phone.slice(1)}`;
  else if (phone.startsWith("9") && phone.length === 9) phone = `963${phone}`;
  return phone ? `https://wa.me/${phone}` : "";
}

export default async function ContactPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const s = await getSettings(await createClient());
  const ar = lang === "ar";
  const items: ContactItem[] = [];
  const add = (key: string, label: string, raw: string | null | undefined, href: string, external = false) => {
    const value = (raw ?? "").trim();
    if (value && href) items.push({ key, label, value, href, external });
  };

  const wa = (s.contact_whatsapp ?? "").trim();
  add("whatsapp", "WhatsApp", wa, whatsappHref(wa), true);
  const facebook = (s.contact_facebook ?? "").trim();
  add("facebook", "Facebook", facebook, facebook, true);
  const instagram = (s.contact_instagram ?? "").trim();
  add("instagram", "Instagram", instagram, instagram, true);
  const email = (s.contact_email ?? "").trim();
  add("email", ar ? "البريد الإلكتروني" : "Email", email, email ? `mailto:${email}` : "");
  const service = (s.contact_customer_service ?? "").trim();
  add("service", ar ? "خدمة العملاء" : "Customer service", service, /^https?:\/\//i.test(service) ? service : service ? `tel:${service.replace(/\s/g, "")}` : "", /^https?:\/\//i.test(service));
  const phone = (s.contact_main_phone ?? "").trim();
  add("phone", ar ? "رقم التواصل الرئيسي" : "Main phone", phone, phone ? `tel:${phone.replace(/\s/g, "")}` : "");
  (s.contact_extra_links ?? "").split("\n").map((line) => line.trim()).filter(Boolean).forEach((line, index) => {
    const [label, url] = line.split("|").map((part) => part.trim());
    if (label && url && /^https?:\/\//i.test(url)) add(`extra-${index}`, label, url, url, true);
  });

  return (
    <main className="account-page tq-shop tq-contact-page">
      <SiteHeader lang={lang} />
      <header className="account-hero tq-contact-hero">
        <span className="account-eyebrow">TERQA · CUSTOMER CARE</span>
        <h1>{ar ? "نحن هنا لمساعدتك" : "We are here to help"}</h1>
        <p>{ar ? "اختر وسيلة التواصل المناسبة، وسنسعد بخدمتك." : "Choose the contact method that works best for you. We are happy to help."}</p>
      </header>
      {items.length ? (
        <section className="tq-contact-grid" aria-label={ar ? "وسائل التواصل" : "Contact methods"}>
          {items.map((item) => (
            <article className="tq-contact-card" key={item.key}>
              <span className="tq-contact-label">{item.label}</span>
              <strong dir="auto">{item.value}</strong>
              <a className="btn btn-gold" href={item.href} target={item.external ? "_blank" : undefined} rel={item.external ? "noopener noreferrer" : undefined}>
                {ar ? "تواصل الآن" : "Contact now"}
              </a>
            </article>
          ))}
        </section>
      ) : (
        <section className="tq-contact-empty">
          <span aria-hidden="true">✦</span>
          <h2>{ar ? "قنوات التواصل قيد التجهيز" : "Contact channels are being prepared"}</h2>
          <p>{ar ? "لم تُضف بيانات التواصل إلى المتجر بعد. يمكنك العودة لتصفح المنتجات حالياً." : "The store's contact details have not been added yet. You can return to browsing the store."}</p>
        </section>
      )}
      <footer className="account-footer"><a className="btn btn-gold" href={`/${lang}`}>{ar ? "العودة إلى المتجر" : "Back to store"}</a></footer>
    </main>
  );
}
