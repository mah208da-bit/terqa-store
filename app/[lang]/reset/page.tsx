import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ResetForm from "@/components/ResetForm";
import SiteHeader from "@/components/SiteHeader";
import { isLocale } from "@/lib/dictionary";

export const metadata: Metadata = { robots: { index: false } };

export default async function Page({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return (
    <main className="auth-wrap tq-shop">
      <SiteHeader lang={lang} />
      <h1>{lang === "ar" ? "استرجاع كلمة السر" : "Reset password"}</h1>
      <ResetForm lang={lang} />
      <p className="auth-switch"><a href={`/${lang}/login`}>{lang === "ar" ? "رجوع لتسجيل الدخول" : "Back to sign in"}</a></p>
    </main>
  );
}
