import { notFound } from "next/navigation";
import SettingsForm from "@/components/SettingsForm";
import { requirePermission } from "@/lib/admin";
import { dictionary, isLocale } from "@/lib/dictionary";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function AdminSettings({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = dictionary[lang].settings;
  const { supabase } = await requirePermission(lang, "settings");
  const settings = await getSettings(supabase);
  return (
    <main className="admin-wrap">
      <a className="auth-brand" href={`/${lang}/admin`}>
        {dictionary[lang].admin.back}
      </a>
      <h1>{t.title}</h1>
      <SettingsForm initial={settings} t={t} lang={lang} />
    </main>
  );
}
