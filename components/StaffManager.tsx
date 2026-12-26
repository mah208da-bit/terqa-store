"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const MODULES = [
  ["orders", "الطلبات", "Orders"],
  ["order_archive", "أرشيف الطلبات", "Order archive"],
  ["order_trash", "سلة مهملات الطلبات", "Order trash"],
  ["products", "المنتجات والتصنيفات", "Products and categories"],
  ["customers", "العملاء", "Customers"],
  ["inventory", "المخزون", "Inventory"],
  ["coupons", "الكوبونات", "Coupons"],
  ["offers", "العروض والخصومات", "Offers and discounts"],
  ["shipping", "شركات الشحن", "Shipping companies"],
  ["stats", "الإحصائيات", "Statistics"],
  ["carts", "السلات المتروكة", "Abandoned carts"],
  ["subscribers", "مشتركو النشرة", "Newsletter subscribers"],
  ["settings", "إعدادات المتجر", "Store settings"],
] as const;

type PermissionKey = typeof MODULES[number][0];
type Permissions = Partial<Record<PermissionKey, boolean>>;
type StaffMember = {
  id: string;
  email: string;
  display_name: string | null;
  user_id: string | null;
  can_manage_orders: boolean;
  full_access: boolean;
  permissions: Permissions | null;
  is_active: boolean;
  created_at: string;
};

function PermissionPicker({
  value, onChange, lang, disabled = false,
}: {
  value: Permissions;
  onChange: (next: Permissions) => void;
  lang: string;
  disabled?: boolean;
}) {
  const ar = lang === "ar";
  return (
    <div className="staff-permission-grid">
      {MODULES.map(([key, arLabel, enLabel]) => (
        <label className="staff-permission-option" key={key}>
          <input
            type="checkbox"
            checked={value[key] === true}
            disabled={disabled}
            onChange={(e) => onChange({ ...value, [key]: e.target.checked })}
          />
          <span>{ar ? arLabel : enLabel}</span>
        </label>
      ))}
    </div>
  );
}

export default function StaffManager({ staff, lang }: { staff: StaffMember[]; lang: string }) {
  const ar = lang === "ar";
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [fullAccess, setFullAccess] = useState(false);
  const [permissions, setPermissions] = useState<Permissions>({});
  const [drafts, setDrafts] = useState<Record<string, { fullAccess: boolean; permissions: Permissions }>>({});
  const [busy, setBusy] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  const labels = ar
    ? {
        title: "إضافة موظف جديد", name: "اسم الموظف (اختياري)", email: "البريد الإلكتروني",
        add: "إضافة الموظف", adding: "جارٍ الإضافة...", active: "نشط", paused: "موقوف",
        linked: "حسابه مربوط", pending: "بانتظار إنشاء الحساب", full: "صلاحية كاملة لأقسام المتجر",
        custom: "صلاحيات مخصصة", choose: "حدد الأقسام التي تسمح لهذا الموظف بإدارتها:",
        save: "حفظ الصلاحيات", saved: "تم حفظ صلاحيات الموظف.", pause: "إيقاف الوصول",
        enable: "إعادة التفعيل", remove: "حذف نهائياً", removing: "جارٍ الحذف...",
        confirmRemove: "هل تريد حذف هذا الموظف نهائياً من الفريق؟ لن يتم حذف حسابه الشخصي أو طلباته.",
        empty: "ما أضفت أي موظف حتى الآن.", success: "تمت إضافة الموظف وحفظ صلاحياته.",
        invalid: "تحقق من البريد الإلكتروني.", failed: "تعذرت العملية. تأكد أن تحديث صلاحيات الموظفين مطبق في قاعدة البيانات.",
        team: "فريق ترقا", members: "الموظفون", access: "إعداد صلاحيات الوصول",
      }
    : {
        title: "Add a team member", name: "Employee name (optional)", email: "Email address",
        add: "Add employee", adding: "Adding...", active: "Active", paused: "Paused",
        linked: "Account linked", pending: "Waiting for account signup", full: "Full access to store modules",
        custom: "Custom permissions", choose: "Choose the modules this employee may manage:",
        save: "Save permissions", saved: "Employee permissions saved.", pause: "Suspend access",
        enable: "Reactivate", remove: "Delete permanently", removing: "Deleting...",
        confirmRemove: "Permanently remove this team member? Their personal account and orders will not be deleted.",
        empty: "No team members yet.", success: "Employee added and permissions saved.",
        invalid: "Check the email address.", failed: "Could not complete the action. Ensure the staff permissions SQL migration is applied.",
        team: "TERQA Team", members: "Team members", access: "Access permissions",
      };

  function draftFor(member: StaffMember) {
    return drafts[member.id] ?? {
      fullAccess: member.full_access === true,
      permissions: member.permissions ?? (member.can_manage_orders ? { orders: true } : {}),
    };
  }

  async function addStaff(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true); setMessage(""); setError(false);
    const { error: rpcError } = await createClient().rpc("admin_add_staff", {
      p_email: email.trim(),
      p_display_name: name.trim() || null,
      p_full_access: fullAccess,
      p_permissions: fullAccess ? {} : permissions,
    });
    setBusy(false);
    if (rpcError) {
      setError(true);
      setMessage(rpcError.message.includes("invalid_email") ? labels.invalid : labels.failed);
      return;
    }
    setEmail(""); setName(""); setFullAccess(false); setPermissions({});
    setMessage(labels.success); router.refresh();
  }

  async function savePermissions(member: StaffMember) {
    const draft = draftFor(member);
    setSavingId(member.id); setMessage(""); setError(false);
    const { error: saveError } = await createClient().rpc("admin_update_staff_permissions", {
      p_staff_id: member.id,
      p_full_access: draft.fullAccess,
      p_permissions: draft.fullAccess ? {} : draft.permissions,
    });
    setSavingId(null);
    if (saveError) { setError(true); setMessage(labels.failed); return; }
    setMessage(labels.saved);
    setDrafts((old) => { const next = { ...old }; delete next[member.id]; return next; });
    router.refresh();
  }

  async function setActive(member: StaffMember, active: boolean) {
    setMessage(""); setError(false);
    const { error: updateError } = await createClient().from("staff_members").update({ is_active: active }).eq("id", member.id);
    if (updateError) { setError(true); setMessage(labels.failed); return; }
    router.refresh();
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
        <h2>{labels.team}</h2>
        <p>{ar ? "أنت وحدك تحدد صلاحية كل موظف، ويمكنك تغييرها أو إيقافها بأي وقت. إدارة الفريق تبقى للمالك فقط." : "You control each employee's access and can change or revoke it. Team management remains owner-only."}</p>
      </header>

      <form className="staff-add-form" onSubmit={addStaff}>
        <div className="staff-form-heading">
          <span className="staff-form-icon">＋</span>
          <div><h3>{labels.title}</h3><p>{ar ? "أدخل البريد الإلكتروني الذي سيستخدمه الموظف لتسجيل الدخول." : "Enter the email address the employee will use to sign in."}</p></div>
        </div>
        <label><span>{labels.name}</span><input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label>
        <label><span>{labels.email}</span><input type="email" required dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
        <div className="staff-access-choice">
          <label><input type="radio" name="new-staff-access" checked={fullAccess} onChange={() => setFullAccess(true)} /><strong>{labels.full}</strong></label>
          <label><input type="radio" name="new-staff-access" checked={!fullAccess} onChange={() => setFullAccess(false)} /><strong>{labels.custom}</strong></label>
        </div>
        {!fullAccess && <><p className="staff-security-note">{labels.choose}</p><PermissionPicker value={permissions} onChange={setPermissions} lang={lang} /></>}
        {message && <p className={error ? "auth-msg auth-error" : "auth-msg auth-info"} role="status">{message}</p>}
        <button className="btn btn-gold" type="submit" disabled={busy}>{busy ? labels.adding : labels.add}</button>
      </form>

      <div className="staff-list-heading"><div><span className="admin-eyebrow">{labels.access}</span><h3>{labels.members}</h3></div><span className="staff-count">{staff.length}</span></div>
      {staff.length === 0 ? <p className="admin-empty">{labels.empty}</p> : (
        <div className="staff-list">
          {staff.map((member) => {
            const draft = draftFor(member);
            return (
              <article className="staff-card" key={member.id}>
                <div className="staff-avatar" aria-hidden="true">{(member.display_name || member.email).slice(0, 1).toUpperCase()}</div>
                <div className="staff-card-main">
                  <strong>{member.display_name || member.email}</strong>
                  {member.display_name && <span dir="ltr">{member.email}</span>}
                  <small>{member.user_id ? labels.linked : labels.pending}</small>
                  <div className="staff-access-choice">
                    <label><input type="radio" name={`access-${member.id}`} checked={draft.fullAccess} onChange={() => setDrafts((old) => ({ ...old, [member.id]: { ...draft, fullAccess: true } }))} /><strong>{labels.full}</strong></label>
                    <label><input type="radio" name={`access-${member.id}`} checked={!draft.fullAccess} onChange={() => setDrafts((old) => ({ ...old, [member.id]: { ...draft, fullAccess: false } }))} /><strong>{labels.custom}</strong></label>
                  </div>
                  {!draft.fullAccess && <PermissionPicker value={draft.permissions} onChange={(next) => setDrafts((old) => ({ ...old, [member.id]: { ...draft, permissions: next } }))} lang={lang} />}
                  <button type="button" className="btn btn-gold" disabled={savingId === member.id} onClick={() => savePermissions(member)}>{savingId === member.id ? (ar ? "جارٍ الحفظ..." : "Saving...") : labels.save}</button>
                </div>
                <div className="staff-card-actions">
                  <span className={member.is_active ? "staff-status is-active" : "staff-status is-paused"}>{member.is_active ? labels.active : labels.paused}</span>
                  <button type="button" className="staff-toggle" onClick={() => setActive(member, !member.is_active)}>{member.is_active ? labels.pause : labels.enable}</button>
                  <button type="button" className="staff-delete" disabled={deletingId === member.id} onClick={() => removeStaff(member)}>{deletingId === member.id ? labels.removing : labels.remove}</button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
