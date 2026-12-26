"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient as createMailer } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

/** Asks for the email first; when opened from the emailed link, asks for the new password. */
export default function ResetForm({ lang }: { lang: string }) {
  const ar = lang === "ar";
  const router = useRouter();
  const [recovering, setRecovering] = useState(false);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  useEffect(() => {
    // Read the link before the client is created, so nothing can rewrite the address first.
    const link = new URLSearchParams(location.hash.slice(1));
    const access_token = link.get("access_token");
    const refresh_token = link.get("refresh_token");
    const expired = () => setError(ar ? "الرابط منتهي أو مستعمل. اطلب رابط جديد." : "This link expired or was already used. Request a new one.");
    if (link.get("error")) return expired();
    if (!access_token || !refresh_token) return;
    createClient()
      .auth.setSession({ access_token, refresh_token })
      .then(({ error }) => {
        if (error) return expired();
        history.replaceState(null, "", location.pathname);
        setValue("");
        setRecovering(true);
      });
  }, [ar]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setInfo("");
    const supabase = createClient();
    if (recovering) {
      const { error } = await supabase.auth.updateUser({ password: value });
      if (error) setError(ar ? "ما انحفظت. جرّب كلمة سر غيرها." : "Not saved. Try a different password.");
      else {
        router.push(`/${lang}/account`);
        router.refresh();
      }
    } else {
      // Implicit flow: the emailed link then works in any browser (mail apps often open their own).
      const mailer = createMailer(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
        auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      });
      const { error } = await mailer.auth.resetPasswordForEmail(value, { redirectTo: `${location.origin}/${lang}/reset` });
      if (error?.status === 429) setInfo(ar ? "طلبت الرابط قبل شوي. شوف بريدك (والمزعج)، وإذا ما وصل استنى دقيقة وجرّب." : "You just asked for a link. Check your inbox, or wait a minute.");
      else if (error) setError(ar ? "ما انبعت الإيميل. جرّب بعدين، أو تواصل معنا من صفحة «خدمة العملاء»." : "Email not sent. Try again later or contact us.");
      else setInfo(ar ? "إذا الإيميل مسجّل عنا، رح يوصلك رابط. شوف مجلد الرسائل المزعجة كمان." : "If this email is registered you will get a link. Check your spam folder too.");
    }
    setBusy(false);
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      <label>
        <span>{recovering ? (ar ? "كلمة السر الجديدة" : "New password") : ar ? "البريد الإلكتروني" : "Email"}</span>
        <input
          key={recovering ? "password" : "email"}
          type={recovering ? "password" : "email"}
          autoComplete={recovering ? "new-password" : "email"}
          minLength={recovering ? 8 : undefined}
          required
          dir="ltr"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
      </label>
      {error && <p className="auth-msg auth-error" role="alert">{error}</p>}
      {info && <p className="auth-msg auth-info" role="status">{info}</p>}
      <button type="submit" className="btn btn-gold" disabled={busy}>
        {recovering ? (ar ? "احفظ كلمة السر" : "Save password") : ar ? "ابعتلي الرابط" : "Send link"}
      </button>
    </form>
  );
}
