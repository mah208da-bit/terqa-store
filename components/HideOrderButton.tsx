"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function HideOrderButton({ orderId, lang }: { orderId: string; lang: string }) {
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const ar = lang === "ar";

  async function hideOrder() {
    const confirmed = window.confirm(ar
      ? "حذف هذا الطلب من قائمة طلباتك؟ الحذف ما بيلغي الطلب، وبيضل محفوظ عند إدارة ترقا، ونقاطك ما بتتأثر."
      : "Delete this order from your list? This does not cancel the order. TERQA keeps its record and your points stay.");
    if (!confirmed) return;
    setBusy(true);
    const { data: { user } } = await createClient().auth.getUser();
    if (!user) { setBusy(false); return; }
    const { error } = await createClient().from("hidden_customer_orders").insert({ user_id: user.id, order_id: orderId });
    setBusy(false);
    if (error) {
      window.alert(ar ? "ما قدرنا نحذف الطلب، جرّب مرة ثانية." : "Could not delete the order. Try again.");
      return;
    }
    router.refresh();
  }

  return (
    <button type="button" className="tq-danger" onClick={hideOrder} disabled={busy}>
      {busy ? (ar ? "عم نحذف..." : "Deleting...") : (ar ? "🗑 حذف" : "🗑 Delete")}
    </button>
  );
}
