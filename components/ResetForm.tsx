"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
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
    const supabase = createClient();
    const fromLink = new URLSearchParams(location.search).has("code") || location.hash.includes("type=recovery");
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") { setValue(""); setRecovering(true); }
    });
    if (fromLink) {
      supabase.auth.getSession().then(({ data }) => {
        if (data.session) setRecovering(true);
        else setError(ar ? "الرابط منتهي أو انفتح بمتصفح تاني. اطلب رابط جديد من هالمتصفح." : "This link expired or opened in another browser. Request a new one.");
      });
    }
    return () => data.subscription.unsubscribe();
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
      const { error } = await supabase.auth.resetPasswordForEmail(value, { redirectTo: `${location.origin}/${lang}/reset` });
      if (error?.status === 429) setInfo(ar ? "طلبت الرابط قبل شوي. شوف بريدك (والمزعج)، وإذا ما وصل استنى دقيقة وجرّب." : "You just asked for a link. Check your inbox, or wait a minute.");
      else if (error) setError(ar ? "ما انبعت الإيميل. جرّب بعدين، أو تواصل معنا من صفحة «خدمة العملاء»." : "Email not sent. Try again later or contact us.");
      else setInfo(ar ? "إذا الإيميل مسجّل عنا، رح يوصلك رابط. افتحه من نفس المتصفح، وشوف مجلد الرسائل المزعجة كمان." : "If this email is registered you will get a link. Open it in this browser.");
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
