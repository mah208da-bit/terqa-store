"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function OrderTrashActions({ orderId, lang, admin }: { orderId: string; lang: string; admin: boolean }) {
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const ar = lang === "ar";

  async function run(action: "restore_order_from_trash" | "permanently_delete_order") {
    const permanent = action === "permanently_delete_order";
    const prompt = permanent
      ? (ar ? "تنبيه: حذف نهائي لا يمكن التراجع عنه. هل أنت متأكد؟" : "Permanent deletion cannot be undone. Continue?")
      : (ar ? "استعادة هذا الطلب إلى قائمة الطلبات؟" : "Restore this order to the orders list?");
    if (!window.confirm(prompt)) return;
    setBusy(true);
    const { error } = await createClient().rpc(action, { p_order_id: orderId });
    setBusy(false);
    if (error) {
      window.alert(ar ? "تعذر تنفيذ العملية. تحقق من صلاحياتك وتحديث قاعدة البيانات." : "Action failed. Check permissions and database setup.");
      return;
    }
    router.refresh();
  }

  return <div className="order-trash-actions">
    <button type="button" className="btn btn-gold" disabled={busy} onClick={() => run("restore_order_from_trash")}>{ar ? "استعادة الطلب" : "Restore"}</button>
    {admin && <button type="button" className="btn btn-line-dark" disabled={busy} onClick={() => run("permanently_delete_order")}>{ar ? "حذف نهائي" : "Delete permanently"}</button>}
  </div>;
}
