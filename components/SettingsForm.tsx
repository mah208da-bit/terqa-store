"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Locale } from "@/lib/dictionary";

export default function SettingsForm({
  initial,
  t,
  lang,
}: {
  initial: Record<string, string>;
  t: Record<string, string>;
  lang: Locale;
}) {
  const [values, setValues] = useState<Record<string, string>>({
    sham_cash_account: initial.sham_cash_account ?? "",
    sham_cash_name: initial.sham_cash_name ?? "",
    sham_cash_note: initial.sham_cash_note ?? "",
    contact_whatsapp: initial.contact_whatsapp ?? "",
    contact_facebook: initial.contact_facebook ?? "",
    contact_instagram: initial.contact_instagram ?? "",
    contact_email: initial.contact_email ?? "",
    contact_customer_service: initial.contact_customer_service ?? "",
    contact_main_phone: initial.contact_main_phone ?? "",
    contact_extra_links: initial.contact_extra_links ?? "",
    reward_announcement_title: initial.reward_announcement_title ?? "",
    reward_announcement_points: initial.reward_announcement_points ?? "",
    reward_announcement_gift: initial.reward_announcement_gift ?? "",
    reward_announcement_text: initial.reward_announcement_text ?? "",
    reward_announcement_start: initial.reward_announcement_start ?? "",
    reward_announcement_end: initial.reward_announcement_end ?? "",
    reward_announcement_active: initial.reward_announcement_active ?? "false",
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [bad, setBad] = useState(false);
  const ar = lang === "ar";
  const labels = ar
    ? { contactTitle: "بيانات التواصل", help: "كل الحقول اختيارية. اترك الحقل فارغاً إذا ما بدك يظهر للزبائن.", whatsapp: "رابط واتساب أو رقم مع رمز الدولة", facebook: "رابط فيسبوك", instagram: "رابط إنستغرام", email: "البريد الإلكتروني", service: "خدمة العملاء", phone: "رقم التواصل الرئيسي", extra: "روابط إضافية (كل رابط بسطر، بالصيغة: الاسم | الرابط)" }
    : { contactTitle: "Contact details", help: "All fields are optional. Leave a field empty to keep it hidden from customers.", whatsapp: "WhatsApp link or phone with country code", facebook: "Facebook URL", instagram: "Instagram URL", email: "Email address", service: "Customer service", phone: "Main contact phone", extra: "Additional links (one per line: label | URL)" };
  const rewardLabels = ar
    ? { title: "إعلان الحملة", points: "عدد النقاط المطلوبة", gift: "الهدية", text: "تفاصيل الإعلان", start: "تاريخ البداية", end: "تاريخ النهاية", active: "نشر الإعلان وتفعيله", note: "حدد النقاط والهدية يدوياً. هذا الإعلان مستقل تماماً عن المبيعات ولا يغيّر نظام جمع النقاط الحالي." }
    : { title: "Gift campaign announcement", points: "Required points", gift: "Gift", text: "Announcement details", start: "Start date", end: "End date", active: "Publish and activate announcement", note: "Set the points and gift manually. This campaign is independent of sales and does not change the current points system." };

  function set(key: string, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    const rows = Object.entries(values).map(([key, value]) => ({ key, value: value.trim() }));
    const { error } = await createClient().from("store_settings").upsert(rows);
    setBusy(false);
    setBad(!!error);
    setMsg(error ? t.error : t.saved);
  }

  return (
    <form className="auth-form" onSubmit={onSubmit}>
      <p className="pay-note">{t.help}</p>
      <label><span>{t.shamAccount}</span><input dir="ltr" value={values.sham_cash_account} onChange={(e) => set("sham_cash_account", e.target.value)} /></label>
      <label><span>{t.shamName}</span><input value={values.sham_cash_name} onChange={(e) => set("sham_cash_name", e.target.value)} /></label>
      <label><span>{t.shamNote}</span><textarea rows={2} value={values.sham_cash_note} onChange={(e) => set("sham_cash_note", e.target.value)} /></label>
      <h2>{labels.contactTitle}</h2>
      <p className="pay-note">{labels.help}</p>
      <label><span>{labels.whatsapp}</span><input dir="ltr" type="text" value={values.contact_whatsapp} onChange={(e) => set("contact_whatsapp", e.target.value)} /></label>
      <label><span>{labels.facebook}</span><input dir="ltr" type="url" value={values.contact_facebook} onChange={(e) => set("contact_facebook", e.target.value)} /></label>
      <label><span>{labels.instagram}</span><input dir="ltr" type="url" value={values.contact_instagram} onChange={(e) => set("contact_instagram", e.target.value)} /></label>
      <label><span>{labels.email}</span><input dir="ltr" type="email" value={values.contact_email} onChange={(e) => set("contact_email", e.target.value)} /></label>
      <label><span>{labels.service}</span><input dir="ltr" value={values.contact_customer_service} onChange={(e) => set("contact_customer_service", e.target.value)} /></label>
      <label><span>{labels.phone}</span><input dir="ltr" value={values.contact_main_phone} onChange={(e) => set("contact_main_phone", e.target.value)} /></label>
      <label><span>{labels.extra}</span><textarea dir="ltr" rows={4} value={values.contact_extra_links} onChange={(e) => set("contact_extra_links", e.target.value)} /></label>
      <section id="reward-campaign-settings" className="admin-campaign-settings">
      <h2>{ar ? "إدارة إعلانات الهدايا" : "Gift campaign management"}</h2>
      <p className="pay-note">{rewardLabels.note}</p>
      <label><span>{rewardLabels.title}</span><input value={values.reward_announcement_title} onChange={(e) => set("reward_announcement_title", e.target.value)} placeholder={ar ? "مثلاً: هدية ترقا لك" : "e.g. A gift from TERQA"} /></label>
      <label><span>{rewardLabels.points}</span><input type="number" min="1" step="1" value={values.reward_announcement_points} onChange={(e) => set("reward_announcement_points", e.target.value)} /></label>
      <label><span>{rewardLabels.gift}</span><input value={values.reward_announcement_gift} onChange={(e) => set("reward_announcement_gift", e.target.value)} /></label>
      <label><span>{rewardLabels.text}</span><textarea rows={3} value={values.reward_announcement_text} onChange={(e) => set("reward_announcement_text", e.target.value)} /></label>
      <label><span>{rewardLabels.start}</span><input type="date" value={values.reward_announcement_start} onChange={(e) => set("reward_announcement_start", e.target.value)} /></label>
      <label><span>{rewardLabels.end}</span><input type="date" value={values.reward_announcement_end} onChange={(e) => set("reward_announcement_end", e.target.value)} /></label>
      <label className="admin-checkbox-label"><input type="checkbox" checked={values.reward_announcement_active === "true"} onChange={(e) => set("reward_announcement_active", e.target.checked ? "true" : "false")} /><span>{rewardLabels.active}</span></label>
      </section>
      {msg && <p className={bad ? "auth-msg auth-error" : "auth-msg auth-info"} role="status">{msg}</p>}
      <button type="submit" className="btn btn-gold" disabled={busy}>{busy ? t.saving : t.save}</button>
    </form>
  );
}
