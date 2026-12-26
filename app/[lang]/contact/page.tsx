import SiteHeader from "@/components/SiteHeader";
import { notFound } from "next/navigation";
import { dictionary, isLocale } from "@/lib/dictionary";
import { createClient } from "@/lib/supabase/server";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function ContactPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const s = await getSettings(await createClient());
  const ar = lang === "ar";
  const items: { key: string; label: string; href: string; value: string }[] = [];
  const add = (key: string, label: string, value: string, href: string) => {
    if (value.trim()) items.push({ key, label, value: value.trim(), href });
  };
  const wa = s.contact_whatsapp ?? "";
  const isUrl = (value: string) => value.startsWith("http://") || value.startsWith("https://");
  const waDigits = wa.replace(/[^0-9]/g, "").replace(/^00/, "").replace(/^09/, "9639");
  add("whatsapp", "WhatsApp", wa, isUrl(wa) ? wa : `https://wa.me/${waDigits}`);
  add("facebook", "Facebook", s.contact_facebook ?? "", s.contact_facebook ?? "");
  const instagram = s.contact_instagram?.trim() || "https://www.instagram.com/terqa_sy/";
  add("instagram", "Instagram", instagram, instagram);
  add("email", ar ? "البريد الإلكتروني" : "Email", s.contact_email ?? "", `mailto:${s.contact_email ?? ""}`);
  add("service", ar ? "خدمة العملاء" : "Customer service", s.contact_customer_service ?? "", s.contact_customer_service?.startsWith("http") ? s.contact_customer_service : `tel:${(s.contact_customer_service ?? "").replace(/\s/g, "")}`);
  add("phone", ar ? "رقم التواصل الرئيسي" : "Main phone", s.contact_main_phone ?? "", `tel:${(s.contact_main_phone ?? "").replace(/\s/g, "")}`);
  const extra = (s.contact_extra_links ?? "").split("\n").map((line) => line.trim()).filter(Boolean);
  extra.forEach((line, index) => {
    const [label, url] = line.split("|").map((part) => part.trim());
    if (label && url && /^https?:\/\//i.test(url)) add(`extra-${index}`, label, url, url);
  });

  return (
    <main className="account-page tq-shop">
      <SiteHeader lang={lang} />
      <header className="account-hero">
        <span className="account-eyebrow">TERQA · CUSTOMER SERVICE</span>
        <h1>{ar ? "خدمة العملاء" : "Customer service"}</h1>
        <p>{ar ? "يسعدنا تواصلك معنا. اختر وسيلة التواصل المناسبة." : "We would be happy to hear from you. Choose your preferred contact method."}</p>
      </header>
      <section className="account-overview" style={{ gridTemplateColumns: "1fr" }}>
        {items.length ? items.map((item) => (
          <article className="account-stat-card" key={item.key}>
            <span className="account-stat-label">{item.label}</span>
            <strong style={{ fontSize: "1.1rem" }}>{item.value}</strong>
            <a className="account-track-button" href={item.href} target={item.href.startsWith("http://") || item.href.startsWith("https://") ? "_blank" : undefined} rel={item.href.startsWith("http://") || item.href.startsWith("https://") ? "noreferrer" : undefined}>
              {ar ? "تواصل الآن" : "Contact now"}
            </a>
          </article>
        )) : (
          <div className="account-empty">
            <h3>{ar ? "بيانات التواصل غير متاحة حالياً." : "Contact details are not available yet."}</h3>
          </div>
        )}
      </section>
      <footer className="account-footer"><a className="btn btn-gold" href={`/${lang}`}>{ar ? "العودة إلى المتجر" : "Back to store"}</a></footer>
    </main>
  );
}
