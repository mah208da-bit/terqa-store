"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function AccountProfileForm({
  lang,
  userId,
  initialName,
  initialPhone,
  initialCity,
  initialAddress,
}: {
  lang: "ar" | "en";
  userId: string;
  initialName: string;
  initialPhone: string;
  initialCity: string;
  initialAddress: string;
}) {
  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [city, setCity] = useState(initialCity);
  const [address, setAddress] = useState(initialAddress);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const ar = lang === "ar";

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    const { error } = await createClient()
      .from("profiles")
      .update({
        full_name: name.trim(),
        phone: phone.trim(),
        city: city.trim(),
        address: address.trim(),
      })
      .eq("id", userId);
    setBusy(false);
    setMessage(error ? (ar ? "تعذر حفظ البيانات. حاول مرة ثانية." : "Could not save. Please try again.") : (ar ? "تم حفظ بياناتك بنجاح." : "Your details have been saved."));
  }

  return (
    <form className="auth-form" onSubmit={save}>
      <h2>{ar ? "بياناتي الشخصية" : "Personal details"}</h2>
      <label><span>{ar ? "الاسم الكامل" : "Full name"}</span><input required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} /></label>
      <label><span>{ar ? "رقم الهاتف" : "Phone number"}</span><input required type="tel" dir="ltr" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
      <label><span>{ar ? "المدينة" : "City"}</span><input required autoComplete="address-level2" value={city} onChange={(e) => setCity(e.target.value)} /></label>
      <label><span>{ar ? "العنوان بالتفصيل" : "Full address"}</span><textarea required rows={3} autoComplete="street-address" value={address} onChange={(e) => setAddress(e.target.value)} /></label>
      {message && <p className="auth-msg" role="status">{message}</p>}
      <button type="submit" className="btn btn-gold" disabled={busy}>{busy ? (ar ? "عم يحفظ..." : "Saving...") : (ar ? "حفظ التعديلات" : "Save changes")}</button>
    </form>
  );
}
