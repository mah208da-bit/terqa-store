"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Company = {
  id: string;
  name: string;
  phone: string | null;
  tracking_url: string | null;
  notes: string | null;
  is_active: boolean;
};

export default function ShippingCompaniesManager({
  companies,
  lang,
}: {
  companies: Company[];
  lang: string;
}) {
  const router = useRouter();
  const ar = lang === "ar";
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [trackingUrl, setTrackingUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [active, setActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const labels = ar
    ? { title: "إضافة شركة شحن", name: "اسم الشركة", phone: "رقم التواصل", url: "رابط صفحة تتبع الشحنات", notes: "ملاحظات داخلية (اختياري)", active: "الشركة مفعّلة", save: "حفظ الشركة", saving: "عم يحفظ...", cancel: "إلغاء التعديل", edit: "تعديل", enabled: "مفعّلة", disabled: "متوقفة", empty: "ما أضفت شركات شحن بعد.", saved: "تم حفظ شركة الشحن.", error: "تعذر الحفظ. تأكد من اسم الشركة والرابط.", required: "اسم الشركة مطلوب." }
    : { title: "Add shipping company", name: "Company name", phone: "Contact phone", url: "Shipment tracking page URL", notes: "Internal notes (optional)", active: "Company is active", save: "Save company", saving: "Saving...", cancel: "Cancel edit", edit: "Edit", enabled: "Active", disabled: "Inactive", empty: "No shipping companies added yet.", saved: "Shipping company saved.", error: "Could not save. Check the company name and URL.", required: "Company name is required." };

  function reset() {
    setEditing(null); setName(""); setPhone(""); setTrackingUrl(""); setNotes(""); setActive(true); setMessage("");
  }

  function startEdit(company: Company) {
    setEditing(company.id); setName(company.name); setPhone(company.phone ?? "");
    setTrackingUrl(company.tracking_url ?? ""); setNotes(company.notes ?? "");
    setActive(company.is_active); setMessage("");
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!name.trim()) { setMessage(labels.required); return; }
    setBusy(true); setMessage("");
    const payload = { name: name.trim(), phone: phone.trim() || null, tracking_url: trackingUrl.trim() || null, notes: notes.trim() || null, is_active: active };
    const client = createClient();
    const result = editing
      ? await client.from("shipping_companies").update(payload).eq("id", editing)
      : await client.from("shipping_companies").insert(payload);
    setBusy(false);
    if (result.error) { setMessage(labels.error); return; }
    reset(); setMessage(labels.saved); router.refresh();
  }

  async function toggle(company: Company) {
    const { error } = await createClient().from("shipping_companies").update({ is_active: !company.is_active }).eq("id", company.id);
    setMessage(error ? labels.error : labels.saved);
    if (!error) router.refresh();
  }

  return (
    <div className="shipping-manager">
      <form className="auth-form" onSubmit={onSubmit}>
        <h2>{labels.title}</h2>
        <label><span>{labels.name}</span><input required value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label><span>{labels.phone}</span><input dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
        <label><span>{labels.url}</span><input dir="ltr" type="url" placeholder="https://" value={trackingUrl} onChange={(e) => setTrackingUrl(e.target.value)} /></label>
        <label><span>{labels.notes}</span><textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
        <label className="check-row"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> <span>{labels.active}</span></label>
        {message && <p className="auth-msg auth-info" role="status">{message}</p>}
        <div className="account-actions">
          <button type="submit" className="btn btn-gold" disabled={busy}>{busy ? labels.saving : labels.save}</button>
          {editing && <button type="button" className="btn btn-line-dark" onClick={reset}>{labels.cancel}</button>}
        </div>
      </form>
      <h2>{ar ? "شركات الشحن المسجلة" : "Saved shipping companies"}</h2>
      {companies.length === 0 ? <p className="admin-empty">{labels.empty}</p> : (
        <ul className="admin-list">
          {companies.map((company) => (
            <li key={company.id}>
              <div className="admin-item">
                <strong>{company.name}</strong>
                <span dir="ltr">{company.phone || "—"}</span>
                {company.tracking_url && <span dir="ltr">{company.tracking_url}</span>}
                <small>{company.is_active ? labels.enabled : labels.disabled}</small>
              </div>
              <div className="account-actions">
                <button type="button" className="btn btn-line-dark" onClick={() => startEdit(company)}>{labels.edit}</button>
                <button type="button" className="btn btn-line-dark" onClick={() => toggle(company)}>{company.is_active ? labels.disabled : labels.enabled}</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
