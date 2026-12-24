import type { Metadata } from "next";
import { notFound } from "next/navigation";
import "@fontsource/reem-kufi/600.css";
import "@fontsource/reem-kufi/700.css";
import "@fontsource/ibm-plex-sans-arabic/400.css";
import "@fontsource/ibm-plex-sans-arabic/500.css";
import "@fontsource/ibm-plex-sans-arabic/600.css";
import "./globals.css";
import { CartProvider } from "@/components/CartProvider";
import CartSync from "@/components/CartSync";
import { dictionary, isLocale, locales } from "@/lib/dictionary";
import { SITE_URL } from "@/lib/site";

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = dictionary[lang];
  return {
    metadataBase: new URL(SITE_URL),
    verification: { google: "EZkip86tBgoy8Quoi5A7qxbc4r1m-2LBzMkVQXpWFwc" },
    title: { default: t.metaTitle, template: `%s | ${t.brand}` },
    description: t.metaDescription,
    openGraph: {
      type: "website",
      siteName: t.brand,
      title: t.metaTitle,
      description: t.metaDescription,
      locale: lang === "ar" ? "ar_SY" : "en_US",
    },
    twitter: { card: "summary_large_image", title: t.metaTitle, description: t.metaDescription },
  };
}

export default async function LangLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  return (
    <html lang={lang} dir={lang === "ar" ? "rtl" : "ltr"}>
      <body>
        <CartProvider>
          {children}
          <CartSync />
        </CartProvider>
      </body>
    </html>
  );
}
