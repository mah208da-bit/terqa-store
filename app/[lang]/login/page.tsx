import SiteHeader from "@/components/SiteHeader";
import { notFound } from "next/navigation";
import AuthForm from "@/components/AuthForm";
import { dictionary, isLocale } from "@/lib/dictionary";

export default async function Page({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = dictionary[lang];
  const a = t.auth;

  return (
    <main className="auth-wrap tq-shop">
      <SiteHeader lang={lang} />
      <h1>{a.loginTitle}</h1>
      <AuthForm mode="login" lang={lang} t={a} />
      <p className="auth-switch">
        <a href={`/${lang}/reset`}>{lang === "ar" ? "نسيت كلمة السر؟" : "Forgot your password?"}</a>
      </p>
      <p className="auth-switch">
        {a.noAccount} <a href={`/${lang}/signup`}>{a.signupTitle}</a>
      </p>
    </main>
  );
}
