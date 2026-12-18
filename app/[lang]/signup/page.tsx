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
    <main className="auth-wrap">
      <a className="auth-brand" href={`/${lang}`}>
        {t.brand}
      </a>
      <h1>{a.signupTitle}</h1>
      <AuthForm mode="signup" lang={lang} t={a} />
      <p className="auth-switch">
        {a.haveAccount} <a href={`/${lang}/login`}>{a.loginTitle}</a>
      </p>
    </main>
  );
}
