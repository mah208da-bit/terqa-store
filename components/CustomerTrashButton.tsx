"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function CustomerTrashButton({ userId, lang, restore }: { userId: string; lang: string; restore?: boolean }) {
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const ar = lang === "ar";

  async function run() {
    if (!restore && !window.confirm(ar
      ? "نقل هالعميل لسلة المحذوفات؟ حسابه وطلباته بيضلوا محفوظين، وفيك ترجّعه."
      : "Move this customer to the trash? Their account and orders are kept.")) return;
    setBusy(true);
    const table = createClient().from("hidden_customers");
    const { error } = restore ? await table.delete().eq("user_id", userId) : await table.insert({ user_id: userId });
    setBusy(false);
    if (error) {
      window.alert(ar ? "ما زبطت، جرّب مرة تانية." : "Something went wrong, try again.");
      return;
    }
    router.refresh();
  }

  return (
    <button type="button" className={restore ? "btn btn-line-dark" : "tq-danger"} onClick={run} disabled={busy}>
      {restore ? (ar ? "↩ استرجاع" : "↩ Restore") : ar ? "🗑 حذف" : "🗑 Delete"}
    </button>
  );
}
