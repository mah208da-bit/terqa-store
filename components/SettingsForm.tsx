"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function SettingsForm({
  initial,
  t,
}: {
  initial: Record<string, string>;
  t: Record<string, string>;
}) {
  const [account, setAccount] = useState(initial.sham_cash_account ?? "");
  const [holder, setHolder] = useState(initial.sham_cash_name ?? "");
  const [note, setNote] = useState(initial.sham_cash_note ?? "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [bad, setBad] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    const { error } = await createClient()
      .from("store_settings")
      .upsert([
        { key: "sham_cash_account", value: account.trim() },
        { key: "sham_cash_name", value: holder.trim() },
        { key: "sham_cash_note", value: note.trim() },
      ]);
    setBusy(false);
    setBad(!!error);
    setMsg(error ? t.error : t.saved);
  }

  return (
    <form className="auth-form" onSubmit={onSubmit}>
      <p className="pay-note">{t.help}</p>
      <label>
        <span>{t.shamAccount}</span>
        <input dir="ltr" value={account} onChange={(e) => setAccount(e.target.value)} />
      </label>
      <label>
        <span>{t.shamName}</span>
        <input value={holder} onChange={(e) => setHolder(e.target.value)} />
      </label>
      <label>
        <span>{t.shamNote}</span>
        <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      {msg && (
        <p className={bad ? "auth-msg auth-error" : "auth-msg auth-info"} role="status">
          {msg}
        </p>
      )}
      <button type="submit" className="btn btn-gold" disabled={busy}>
        {busy ? t.saving : t.save}
      </button>
    </form>
  );
}
