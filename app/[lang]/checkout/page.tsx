import { notFound, redirect } from "next/navigation";
import CheckoutForm from "@/components/CheckoutForm";
import { dictionary, isLocale } from "@/lib/dictionary";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function CheckoutPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/${lang}/login`);

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", user.id)
    .maybeSingle();

  return (
    <main className="admin-wrap">
      <a className="auth-brand" href={`/${lang}`}>
        {dictionary[lang].brand}
      </a>
      <h1>{dictionary[lang].checkout.title}</h1>
      <CheckoutForm
        lang={lang}
        t={dictionary[lang].checkout}
        cartT={dictionary[lang].cartPage}
        defaultName={profile?.full_name ?? ""}
      />
    </main>
  );
}
