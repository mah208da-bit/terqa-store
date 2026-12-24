"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function Newsletter({ ar }: { ar: boolean }) {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await createClient().rpc("subscribe", { p_email: email });
    setMessage(error ? (ar ? "ما انحفظ. تأكد من الإيميل." : "Not saved. Check the email.") : ar ? "تم الاشتراك، شكراً إلك." : "Subscribed. Thank you.");
    if (!error) setEmail("");
  }
  return (
    <form className="lx-news" onSubmit={submit}>
      <strong>{ar ? "اشترك بنشرتنا البريدية" : "Join our newsletter"}</strong>
      <small>{ar ? "ليوصلك جديد عروضنا" : "Get our new offers"}</small>
      <span>
        <input type="email" required dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@example.com" aria-label={ar ? "بريدك الإلكتروني" : "Your email"} />
        <button type="submit" className="lx-gold">{ar ? "اشترك" : "Subscribe"}</button>
      </span>
      {message && <small role="status">{message}</small>}
    </form>
  );
}
