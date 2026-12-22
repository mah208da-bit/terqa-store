"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type StaffMember = {
  id: string;
  email: string;
  display_name: string | null;
  user_id: string | null;
  can_manage_orders: boolean;
  is_active: boolean;
  created_at: string;
};

export default function StaffManager({ staff, lang }: { staff: StaffMember[]; lang: string }) {
  const ar = lang === "ar";
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  const labels = ar
    ? { title: "إضافة موظف جديد", name: "اسم الموظف (اختياري)", email: "البريد الإلكتروني", add: "إضافة الموظف", adding: "جارٍ الإضافة...", active: "نشط", paused: "موقوف", linked: "حسابه مربوط", pending: "بانتظار إنشاء الحساب", permission: "إدارة الطلبات وخدمة العملاء", pause: "إيقاف الوصول", enable: "إعادة التفعيل", remove: "حذف نهائياً", removing: "جارٍ الحذف...", confirmRemove: "هل تريد حذف هذا الموظف نهائياً من الفريق؟ لن يتم حذف حسابه الشخصي أو طلباته.", empty: "ما أضفت أي موظف حتى الآن.", success: "تمت إضافة الموظف أو تحديث بياناته.", invalid: "تحقق من البريد الإلكتروني.", failed: "تعذرت العملية. تأكد أن قاعدة البيانات محدّثة وأنك بصلاحية المدير." }
    : { title: "Add a team member", name: "Employee name (optional)", email: "Email address", add: "Add employee", adding: "Adding...", active: "Active", paused: "Paused", linked: "Account linked", pending: "Waiting for account signup", permission: "Orders and customer service", pause: "Suspend access", enable: "Reactivate", remove: "Delete permanently", removing: "Deleting...", confirmRemove: "Permanently remove this team member? Their personal account and orders will not be deleted.", empty: "No team members yet.", success: "Employee added or updated.", invalid: "Check the email address.", failed: "Could not complete the action. Check the database setup and admin access." };

  async function addStaff(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true); setMessage(""); setError(false);
    const { error: rpcError } = await createClient().rpc("admin_add_staff", {
      p_email: email.trim(),
      p_display_name: name.trim() || null,
    });
    setBusy(false);
    if (rpcError) {
      setError(true);
      setMessage(rpcError.message.includes("invalid_email") ? labels.invalid : labels.failed);
      return;
    }
    setEmail(""); setName(""); setMessage(labels.success); router.refresh();
  }

  async function setActive(member: StaffMember, active: boolean) {
    setMessage(""); setError(false);
    const { error: updateError } = await createClient().from("staff_members").update({ is_active: active }).eq("id", member.id);
    if (updateError) { setError(true); setMessage(labels.failed); return; }
    setMessage(""); router.refresh();
  }

  async function removeStaff(member: StaffMember) {
    if (!window.confirm(labels.confirmRemove)) return;
    setDeletingId(member.id); setMessage(""); setError(false);
    const { error: deleteError } = await createClient().from("staff_members").delete().eq("id", member.id);
    setDeletingId(null);
    if (deleteError) { setError(true); setMessage(labels.failed); return; }
    setMessage(ar ? "تم حذف الموظف من الفريق نهائياً." : "Team member permanently removed.");
    router.refresh();
  }

  return (
    <section className="staff-manager">
      <header className="staff-manager-hero">
        <span className="admin-eyebrow">TERQA · TEAM ACCESS</span>
        <h2>{ar ? "فريق ترقا" : "TERQA Team"}</h2>
        <p>{ar ? "أنت تتحكم بمن ينضم إلى الفريق وما الذي يمكنه الوصول إليه." : "You control who joins the team and what they can access."}</p>
      </header>

      <form className="staff-add-form" onSubmit={addStaff}>
        <div className="staff-form-heading">
          <span className="staff-form-icon">＋</span>
          <div><h3>{labels.title}</h3><p>{ar ? "أدخل البريد الإلكتروني الذي سيستخدمه الموظف لتسجيل الدخول." : "Enter the email address the employee will use to sign in."}</p></div>
        </div>
        <label><span>{labels.name}</span><input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label>
        <label><span>{labels.email}</span><input type="email" required dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
        <div className="staff-permission-preview"><span>✓</span><div><strong>{labels.permission}</strong><small>{ar ? "عرض الطلبات، تحديث حالتها، ومتابعة بيانات الشحن فقط." : "View orders, update order status, and manage shipment details only."}</small></div></div>
        <p className="staff-security-note">{ar ? "لا يمكن للموظف تعديل المنتجات أو الأسعار أو إعدادات المتجر أو النقاط أو إدارة الفريق." : "Employees cannot edit products, prices, store settings, points, or team access."}</p>
        {message && <p className={error ? "auth-msg auth-error" : "auth-msg auth-info"} role="status">{message}</p>}
        <button className="btn btn-gold" type="submit" disabled={busy}>{busy ? labels.adding : labels.add}</button>
      </form>

      <div className="staff-list-heading"><div><span className="admin-eyebrow">{ar ? "صلاحيات الوصول" : "ACCESS CONTROL"}</span><h3>{ar ? "الموظفون" : "Team members"}</h3></div><span className="staff-count">{staff.length}</span></div>
      {staff.length === 0 ? <p className="admin-empty">{labels.empty}</p> : (
        <div className="staff-list">
          {staff.map((member) => (
            <article className="staff-card" key={member.id}>
              <div className="staff-avatar" aria-hidden="true">{(member.display_name || member.email).slice(0, 1).toUpperCase()}</div>
              <div className="staff-card-main">
                <strong>{member.display_name || member.email}</strong>
                {member.display_name && <span dir="ltr">{member.email}</span>}
                <small>{labels.permission} · {member.user_id ? labels.linked : labels.pending}</small>
              </div>
              <div className="staff-card-actions">
                <span className={member.is_active ? "staff-status is-active" : "staff-status is-paused"}>{member.is_active ? labels.active : labels.paused}</span>
                <button type="button" className="staff-toggle" onClick={() => setActive(member, !member.is_active)}>{member.is_active ? labels.pause : labels.enable}</button>
                <button type="button" className="staff-delete" disabled={deletingId === member.id} onClick={() => removeStaff(member)}>{deletingId === member.id ? labels.removing : labels.remove}</button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
