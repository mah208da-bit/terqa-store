import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

async function secret(key: string) {
  const { data } = await db.from("app_secrets").select("value").eq("key", key).maybeSingle();
  return data?.value as string | undefined;
}

/** The key pair is created here on first use, so the private half never leaves the database. */
async function vapid() {
  if (!(await secret("vapid_private"))) {
    const keys = webpush.generateVAPIDKeys();
    await db.from("app_secrets").upsert(
      [{ key: "vapid_public", value: keys.publicKey }, { key: "vapid_private", value: keys.privateKey }],
      { onConflict: "key", ignoreDuplicates: true },
    );
  }
  webpush.setVapidDetails("https://terqa-store.vercel.app", (await secret("vapid_public"))!, (await secret("vapid_private"))!);
}

type Sub = { endpoint: string; p256dh: string; auth: string; user_id: string };

async function send(subs: Sub[], message: { title: string; body: string; url: string }) {
  let sent = 0;
  for (const s of subs) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(message), { TTL: 86400, urgency: "high" });
      sent++;
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) await db.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
      else console.error("push failed", status);
    }
  }
  return sent;
}

/** Only people who can still manage orders get notified. */
async function isStaff(userId: string) {
  const [{ data: p }, { data: s }] = await Promise.all([
    db.from("profiles").select("is_admin").eq("id", userId).maybeSingle(),
    db.from("staff_members").select("*").eq("user_id", userId).maybeSingle(),
  ]);
  return Boolean(p?.is_admin || (s?.is_active && s?.can_manage_orders));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    await vapid();
    const body = await req.json().catch(() => ({}));
    const hook = req.headers.get("x-hook-secret");
    const { data: all } = await db.from("push_subscriptions").select("endpoint, p256dh, auth, user_id");
    const subs = (all ?? []) as Sub[];

    if (hook) {
      if (hook !== (await secret("push_hook"))) return reply({ error: "forbidden" }, 403);
      if (!body.order_id) return reply({ ready: true, devices: subs.length });
      const { data: o } = await db.from("orders").select("id, shipping_name, shipping_city, total, currency").eq("id", body.order_id).maybeSingle();
      if (!o) return reply({ error: "no_order" }, 404);
      const allowed = new Set<string>();
      for (const id of new Set(subs.map((s) => s.user_id))) if (await isStaff(id)) allowed.add(id);
      const sent = await send(subs.filter((s) => allowed.has(s.user_id)), {
        title: "🛍 طلب جديد بترقا",
        body: `${o.shipping_name} · ${o.shipping_city} · ${o.total} ${o.currency}`,
        url: `/ar/admin/orders/${o.id}`,
      });
      return reply({ sent });
    }

    // Test button: a signed-in staff member notifies their own devices.
    const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
    const { data: { user } } = await db.auth.getUser(token);
    if (!user || !(await isStaff(user.id))) return reply({ error: "forbidden" }, 403);
    const sent = await send(subs.filter((s) => s.user_id === user.id), { title: "ترقا", body: "الإشعارات شغّالة ✓", url: "/ar/admin" });
    return reply({ sent });
  } catch (e) {
    console.error(e);
    return reply({ error: "failed" }, 500);
  }
});
