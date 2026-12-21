import { notFound } from "next/navigation";
import AuthForm from "@/components/AuthForm";
import { dictionary, isLocale } from "@/lib/dictionary";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ ref?: string }>;
}) {
  const { lang } = await params;
  const { ref } = await searchParams;
  if (!isLocale(lang)) notFound();
  const t = dictionary[lang];
  const a = t.auth;

  return (
    <main className="auth-wrap">
      <a className="auth-brand" href={`/${lang}`}>
        {t.brand}
      </a>
      <h1>{a.signupTitle}</h1>
      <AuthForm mode="signup" lang={lang} t={a} initialRef={(ref ?? "").slice(0, 16)} />
      <p className="auth-switch">
        {a.haveAccount} <a href={`/${lang}/login`}>{a.loginTitle}</a>
      </p>
    </main>
  );
}
