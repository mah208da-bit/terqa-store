"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function MoveOrderToTrashButton({ orderId, lang }: { orderId: string; lang: string }) {
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const ar = lang === "ar";

  async function move() {
    if (!window.confirm(ar ? "نقل هذا الطلب إلى سلة المهملات؟ يمكنك استعادته لاحقاً." : "Move this order to the trash? You can restore it later.")) return;
    setBusy(true);
    const { error } = await createClient().rpc("move_order_to_trash", { p_order_id: orderId });
    setBusy(false);
    if (error) {
      window.alert(ar ? "تعذر نقل الطلب. تأكد من تطبيق تحديث سلة المهملات في قاعدة البيانات." : "Could not move the order. Check that the trash database update has been applied.");
      return;
    }
    router.refresh();
  }

  return <button type="button" className="btn btn-line-dark" onClick={move} disabled={busy}>{busy ? (ar ? "جارٍ النقل..." : "Moving...") : (ar ? "نقل إلى سلة المهملات" : "Move to trash")}</button>;
}
