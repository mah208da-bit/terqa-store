"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type State = "loading" | "unsupported" | "install" | "off" | "on" | "blocked";

const toBytes = (key: string) => {
  const base64 = key.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64 + "=".repeat((4 - (base64.length % 4)) % 4)), (c) => c.charCodeAt(0));
};

export default function PushToggle({ lang }: { lang: string }) {
  const ar = lang === "ar";
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  async function save(sub: PushSubscription) {
    const { endpoint, keys } = sub.toJSON();
    const { error } = await createClient()
      .from("push_subscriptions")
      .upsert({ endpoint, p256dh: keys!.p256dh, auth: keys!.auth }, { onConflict: "endpoint" });
    if (error) throw error;
  }

  useEffect(() => {
    (async () => {
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
      const installed = window.matchMedia("(display-mode: standalone)").matches;
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        return setState(ios && !installed ? "install" : "unsupported");
      }
      if (Notification.permission === "denied") return setState("blocked");
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      if (!sub) return setState("off");
      await save(sub);
      setState("on");
    })().catch(() => setState("off"));
  }, []);

  async function enable() {
    setBusy(true);
    setNote("");
    try {
      // Must run first: iOS only allows the prompt straight from a tap.
      if ((await Notification.requestPermission()) !== "granted") {
        setState(Notification.permission === "denied" ? "blocked" : "off");
        return;
      }
      await navigator.serviceWorker.register("/sw.js");
      const reg = await navigator.serviceWorker.ready;
      const supabase = createClient();
      let { data: key } = await supabase.rpc("push_public_key");
      if (!key) {
        // First device ever: the function creates the key pair on its first call.
        await supabase.functions.invoke("order-push", { body: {} });
        ({ data: key } = await supabase.rpc("push_public_key"));
      }
      if (!key) throw new Error("no key");
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(key) }));
      await save(sub);
      setState("on");
      await test();
    } catch {
      setNote(ar ? "ما قدرنا نشغّل الإشعارات، جرّب مرة تانية." : "Could not enable notifications, try again.");
    } finally {
      setBusy(false);
    }
  }

  async function test() {
    const { data, error } = await createClient().functions.invoke("order-push", { body: {} });
    setNote(
      !error && data?.sent > 0
        ? ar ? "بعتنالك إشعار تجربة، لازم يوصل خلال ثواني." : "Test notification sent."
        : ar ? "ما انبعت إشعار التجربة، جرّب تطفي وتشغّل من جديد." : "Test failed, turn off and on again.",
    );
  }

  async function disable() {
    setBusy(true);
    const reg = await navigator.serviceWorker.getRegistration("/");
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      await createClient().from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
      await sub.unsubscribe();
    }
    setNote("");
    setState("off");
    setBusy(false);
  }

  if (state === "loading") return null;

  const text: Record<Exclude<State, "loading">, string> = {
    on: ar ? "شغّالة على هالجهاز: كل طلب جديد بيوصلك إشعار." : "On for this device.",
    off: ar ? "شغّلها ليوصلك إشعار على موبايلك مع كل طلب جديد." : "Get a phone notification for every new order.",
    blocked: ar ? "الإشعارات ممنوعة من إعدادات المتصفح. اسمح فيها لموقع المتجر وارجع حدّث الصفحة." : "Notifications are blocked in browser settings.",
    install: ar
      ? "على الآيفون: من سفاري اضغط زر المشاركة، بعدها «إضافة إلى الشاشة الرئيسية»، وافتح المتجر من الأيقونة وسجّل دخول، وشغّل الإشعارات من هون."
      : "On iPhone: Share → Add to Home Screen, then open from the icon, sign in and enable here.",
    unsupported: ar ? "هالمتصفح ما بيدعم الإشعارات. افتح المتجر من Chrome أو Safari." : "This browser does not support notifications.",
  };

  return (
    <section className="tq-push" aria-label={ar ? "إشعارات الطلبات" : "Order notifications"}>
      <span aria-hidden="true">📲</span>
      <div>
        <strong>{ar ? "إشعارات الطلبات" : "Order notifications"}</strong>
        <p>{text[state]}</p>
        {note && <p role="status">{note}</p>}
      </div>
      {state === "off" && (
        <button type="button" className="btn btn-gold" onClick={enable} disabled={busy}>{ar ? "شغّل الإشعارات" : "Enable"}</button>
      )}
      {state === "on" && (
        <div className="tq-push-actions">
          <button type="button" className="btn btn-gold" onClick={test} disabled={busy}>{ar ? "جرّب" : "Test"}</button>
          <button type="button" className="btn btn-line-dark" onClick={disable} disabled={busy}>{ar ? "وقّف" : "Turn off"}</button>
        </div>
      )}
    </section>
  );
}
