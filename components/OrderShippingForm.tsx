"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Company = { id: string; name: string; phone: string | null; tracking_url: string | null };
type Shipping = {
  shipping_company_id: string | null;
  shipping_company_name: string | null;
  shipping_company_phone: string | null;
  shipping_tracking_url: string | null;
  shipping_tracking_number: string | null;
  shipping_expected_date: string | null;
  shipping_note: string | null;
};

export default function OrderShippingForm({
  orderId,
  initial,
  companies,
  lang,
}: {
  orderId: string;
  initial: Shipping;
  companies: Company[];
  lang: string;
}) {
  const router = useRouter();
  const ar = lang === "ar";
  const [companyId, setCompanyId] = useState(initial.shipping_company_id ?? "");
  const [companyName, setCompanyName] = useState(initial.shipping_company_name ?? "");
  const [phone, setPhone] = useState(initial.shipping_company_phone ?? "");
  const [trackingUrl, setTrackingUrl] = useState(initial.shipping_tracking_url ?? "");
  const [trackingNumber, setTrackingNumber] = useState(initial.shipping_tracking_number ?? "");
  const [expectedDate, setExpectedDate] = useState(initial.shipping_expected_date ?? "");
  const [note, setNote] = useState(initial.shipping_note ?? "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const labels = ar
    ? { title: "بيانات الشحن لهذا الطلب", company: "شركة الشحن", choose: "اختر شركة الشحن", phone: "رقم الشركة", url: "رابط تتبع الشحنة", number: "رقم البوليصة / التتبع", date: "موعد الوصول المتوقع (اختياري)", note: "ملاحظة تظهر للزبون (اختياري)", save: "حفظ بيانات الشحن", saving: "عم يحفظ...", saved: "تم حفظ بيانات الشحن.", error: "تعذر حفظ بيانات الشحن." }
    : { title: "Shipping details for this order", company: "Shipping company", choose: "Choose a shipping company", phone: "Company phone", url: "Shipment tracking page URL", number: "Waybill / tracking number", date: "Expected delivery date (optional)", note: "Note shown to customer (optional)", save: "Save shipping details", saving: "Saving...", saved: "Shipping details saved.", error: "Could not save shipping details." };

  function selectCompany(id: string) {
    setCompanyId(id);
    const company = companies.find((item) => item.id === id);
    if (!company) return;
    setCompanyName(company.name);
    setPhone(company.phone ?? "");
    setTrackingUrl(company.tracking_url ?? "");
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true); setMessage("");
    const company = companies.find((item) => item.id === companyId);
    const payload = {
      shipping_company_id: companyId || null,
      shipping_company_name: company?.name ?? (companyName.trim() || null),
      shipping_company_phone: phone.trim() || null,
      shipping_tracking_url: trackingUrl.trim() || null,
      shipping_tracking_number: trackingNumber.trim() || null,
      shipping_expected_date: expectedDate || null,
      shipping_note: note.trim() || null,
    };
    const { error } = await createClient().from("orders").update(payload).eq("id", orderId);
    setBusy(false);
    setMessage(error ? labels.error : labels.saved);
    if (!error) router.refresh();
  }

  return (
    <form className="auth-form order-shipping-form" onSubmit={onSubmit}>
      <h3>{labels.title}</h3>
      <label><span>{labels.company}</span>
        <select value={companyId} onChange={(e) => selectCompany(e.target.value)}>
          <option value="">{labels.choose}</option>
          {companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
        </select>
      </label>
      <label><span>{labels.phone}</span><input dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
      <label><span>{labels.url}</span><input type="url" dir="ltr" placeholder="https://" value={trackingUrl} onChange={(e) => setTrackingUrl(e.target.value)} /></label>
      <label><span>{labels.number}</span><input dir="ltr" value={trackingNumber} onChange={(e) => setTrackingNumber(e.target.value)} /></label>
      <label><span>{labels.date}</span><input type="date" value={expectedDate} onChange={(e) => setExpectedDate(e.target.value)} /></label>
      <label><span>{labels.note}</span><textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></label>
      {message && <p className="auth-msg auth-info" role="status">{message}</p>}
      {message === labels.saved && <a className="tq-label-link" href={`/${lang}/admin/orders/${orderId}/label`}>{ar ? "🖨 اطبع ملصق الطرد" : "🖨 Print parcel label"}</a>}
      <button type="submit" className="btn btn-gold" disabled={busy}>{busy ? labels.saving : labels.save}</button>
    </form>
  );
}
