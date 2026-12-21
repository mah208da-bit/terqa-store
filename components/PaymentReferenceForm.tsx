"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function PaymentReferenceForm({
  orderId,
  initial,
  t,
}: {
  orderId: string;
  initial: string;
  t: Record<string, string>;
}) {
  const router = useRouter();
  const [ref, setRef] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [bad, setBad] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    const { error } = await createClient().rpc("submit_payment_reference", {
      p_order: orderId,
      p_reference: ref,
    });
    setBusy(false);
    if (error) {
      setBad(true);
      setMsg(t.refError);
      return;
    }
    setBad(false);
    setMsg(t.refSent);
    router.refresh();
  }

  return (
    <form className="auth-form" onSubmit={onSubmit}>
      <label>
        <span>{t.reference}</span>
        <input required dir="ltr" minLength={3} maxLength={100} value={ref} onChange={(e) => setRef(e.target.value)} />
      </label>
      {msg && (
        <p className={bad ? "auth-msg auth-error" : "auth-msg auth-info"} role="status">
          {msg}
        </p>
      )}
      <button type="submit" className="btn btn-gold" disabled={busy}>
        {t.sendRef}
      </button>
    </form>
  );
}
