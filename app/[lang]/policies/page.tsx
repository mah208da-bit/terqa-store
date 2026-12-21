import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { dictionary, isLocale } from "@/lib/dictionary";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return {
    title: dictionary[lang].policies.title,
    alternates: {
      canonical: `/${lang}/policies`,
      languages: { ar: "/ar/policies", en: "/en/policies" },
    },
  };
}

export default async function PoliciesPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = dictionary[lang].policies;
  const sections: [string, readonly string[]][] = [
    [t.deliveryTitle, t.delivery],
    [t.codTitle, t.cod],
    [t.shamTitle, t.sham],
    [t.returnTitle, t.returns],
  ];
  return (
    <main className="admin-wrap policies">
      <a className="auth-brand" href={`/${lang}`}>
        {dictionary[lang].brand}
      </a>
      <h1>{t.title}</h1>
      {sections.map(([title, lines]) => (
        <section key={title}>
          <h2>{title}</h2>
          <ul>
            {lines.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
