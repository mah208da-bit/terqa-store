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
          <a
            href={`/${lang}/contact`}
            aria-label={lang === "ar" ? "خدمة العملاء" : "Customer service"}
            style={{
              position: "fixed",
              right: "20px",
              bottom: "22px",
              zIndex: 80,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "10px",
              minHeight: "52px",
              padding: "0 18px",
              borderRadius: "999px",
              background: "#0b5b43",
              color: "#fffaf0",
              border: "1px solid #c5a45b",
              boxShadow: "0 8px 26px rgba(0,0,0,.22)",
              textDecoration: "none",
              fontSize: "14px",
              fontWeight: 700,
              lineHeight: 1,
            }}
          >
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 13v-2a9 9 0 0 1 18 0v2" />
              <path d="M3 13a2 2 0 0 0 2 2h1v-5H5a2 2 0 0 0-2 2Z" />
              <path d="M21 13a2 2 0 0 1-2 2h-1v-5h1a2 2 0 0 1 2 2Z" />
              <path d="M18 16a6 6 0 0 1-6 4h-1" />
            </svg>
            <span>{lang === "ar" ? "خدمة العملاء" : "Customer service"}</span>
          </a>
        </CartProvider>
      </body>
    </html>
  );
}
