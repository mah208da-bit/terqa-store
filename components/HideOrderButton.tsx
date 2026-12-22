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
      ? "هل تريد إخفاء هذا الطلب من قائمة طلباتك؟ سيبقى محفوظاً لدى إدارة ترقا ولن تُحذف تفاصيله أو نقاطه."
      : "Hide this order from your list? TERQA admin records and order details will remain saved, and your points will not be affected.");
    if (!confirmed) return;
    setBusy(true);
    const { data: { user } } = await createClient().auth.getUser();
    if (!user) { setBusy(false); return; }
    const { error } = await createClient().from("hidden_customer_orders").upsert(
      { user_id: user.id, order_id: orderId },
      { onConflict: "user_id,order_id" },
    );
    setBusy(false);
    if (error) {
      window.alert(ar ? "تعذر إخفاء الطلب. تأكد من تحديث قاعدة البيانات ثم حاول مجدداً." : "Could not hide the order. Check the database setup and try again.");
      return;
    }
    router.refresh();
  }

  return (
    <button type="button" className="account-hide-order" onClick={hideOrder} disabled={busy}>
      {busy ? (ar ? "جارٍ الإخفاء..." : "Hiding...") : (ar ? "إخفاء من القائمة" : "Hide from list")}
    </button>
  );
}
