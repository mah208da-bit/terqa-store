"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useCart, type CartItem } from "@/components/CartProvider";
import { createClient } from "@/lib/supabase/client";

const OWNER = "terqa-cart-owner";
const CHANGED = "terqa-cart-changed";
const DISMISSED = "terqa-cart-reminder-off";
const IDLE_MS = 30 * 60 * 1000;

const signature = (items: { id: string; quantity: number }[]) =>
  items.map((i) => `${i.id}:${i.quantity}`).sort().join(",");

const read = (key: string) => {
  try { return localStorage.getItem(key); } catch { return null; }
};
const write = (key: string, value: string) => {
  try { localStorage.setItem(key, value); } catch { /* storage blocked */ }
};

/** Saves the cart to the account, restores it, and reminds visitors about it. */
export default function CartSync() {
  const { items, ready, add, clear, count } = useCart();
  const pathname = usePathname();
  const [user, setUser] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<string | null>(null);
  const [remind, setRemind] = useState(false);
  const saved = useRef("");
  const latest = useRef<CartItem[]>(items);
  latest.current = items;

  useEffect(() => {
    const { data } = createClient().auth.onAuthStateChange((_event, session) => setUser(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  // Once per login: restore the saved cart if this device has none of its own.
  useEffect(() => {
    if (!ready || !user) return setLoaded(null);
    let cancelled = false;
    (async () => {
      const { data, error } = await createClient().from("carts").select("items").eq("user_id", user).maybeSingle();
      if (cancelled || error) return;
      const stored = (Array.isArray(data?.items) ? data.items : []) as CartItem[];
      saved.current = signature(stored);
      const owner = read(OWNER);
      const otherAccount = !!owner && owner !== user;
      if (otherAccount) clear();
      if ((otherAccount || latest.current.length === 0) && stored.length) {
        stored.forEach(({ quantity, ...item }) => add(item, quantity));
        // Wait for the restored items before the save effect runs.
        latest.current = stored;
      }
      write(OWNER, user);
      setLoaded(user);
    })();
    return () => { cancelled = true; };
  }, [ready, user, add, clear]);

  useEffect(() => {
    if (!user || loaded !== user) return;
    const timer = window.setTimeout(async () => {
      const current = latest.current;
      const next = signature(current);
      if (next === saved.current) return;
      const table = createClient().from("carts");
      const { error } = current.length
        ? await table.upsert({ user_id: user, items: current.slice(0, 50) })
        : await table.delete().eq("user_id", user);
      if (!error) saved.current = next;
    }, 800);
    return () => window.clearTimeout(timer);
  }, [items, user, loaded]);

  // Remember when the cart last changed.
  useEffect(() => {
    if (!ready) return;
    const next = signature(items);
    const [previous] = (read(CHANGED) ?? "").split("|");
    if (next !== previous) write(CHANGED, `${next}|${Date.now()}`);
  }, [items, ready]);

  useEffect(() => {
    if (!ready) return;
    const at = Number((read(CHANGED) ?? "").split("|")[1]);
    let off = false;
    try { off = sessionStorage.getItem(DISMISSED) === "1"; } catch { /* storage blocked */ }
    setRemind(!off && count > 0 && at > 0 && Date.now() - at > IDLE_MS);
  }, [ready, count, pathname]);

  if (!remind || /\/(cart|checkout|admin)(\/|$)/.test(pathname)) return null;
  const lang = pathname.startsWith("/en") ? "en" : "ar";
  const ar = lang === "ar";
  return (
    <div className="cart-reminder" role="status">
      <a href={`/${lang}/cart`}>
        {ar ? `🛒 لسا في بسلتك ${count} قطعة، كمّل طلبك` : `🛒 ${count} item(s) are waiting in your cart`}
      </a>
      <button
        type="button"
        aria-label={ar ? "إغلاق" : "Close"}
        onClick={() => {
          try { sessionStorage.setItem(DISMISSED, "1"); } catch { /* storage blocked */ }
          setRemind(false);
        }}
      >
        ✕
      </button>
    </div>
  );
}
