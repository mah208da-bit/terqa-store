import SiteHeader from "@/components/SiteHeader";
import { notFound } from "next/navigation";
import { dictionary, isLocale } from "@/lib/dictionary";

export default async function About({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const ar = lang === "ar";
  return (
    <main className="product-page tq-shop">
      <SiteHeader lang={lang} />
      <h1>{ar ? "من نحن" : "About us"}</h1>
      <p>{ar ? "ترقا متجر إلكتروني بهوية سورية، مقرّه حمص، وبيوصل لكل المحافظات السورية عن طريق شركات الشحن." : "TERQA is a Syrian online store based in Homs, delivering to every Syrian governorate through shipping companies."}</p>
      <p>{ar ? "بتقدر تدفع عند الاستلام أو عن طريق شام كاش." : "Pay with cash on delivery or Sham Cash."}</p>
      <p><a className="btn btn-gold" href={`/${lang}/contact`}>{ar ? "خدمة العملاء" : "Customer service"}</a></p>
    </main>
  );
}
