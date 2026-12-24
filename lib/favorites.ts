import { createClient } from "@/lib/supabase/client";

// Guests keep favorites on the device; signed-in customers keep them in their account.
const KEY = "terqa-favorites-v1";

function readLocal(): string[] {
  try {
    const ids = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(ids) ? ids : [];
  } catch {
    return [];
  }
}
function writeLocal(ids: string[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    /* storage blocked */
  }
}

async function userId() {
  const { data } = await createClient().auth.getSession();
  return data.session?.user.id ?? null;
}

let cache: { user: string; ids: Promise<string[]> } | null = null;

async function loadAccount(): Promise<string[]> {
  const supabase = createClient();
  const local = readLocal();
  if (local.length) {
    // Move what the guest saved into the account, skipping products that no longer exist.
    const { data: existing } = await supabase.from("products").select("id").in("id", local);
    if (existing) {
      const { error } = await supabase
        .from("favorites")
        .upsert(existing.map((p) => ({ product_id: p.id })), { onConflict: "user_id,product_id", ignoreDuplicates: true });
      if (!error) writeLocal([]);
    }
  }
  const { data, error } = await supabase.from("favorites").select("product_id").order("created_at", { ascending: false });
  if (error || !data) return readLocal();
  return data.map((row) => row.product_id as string);
}

export async function getFavorites(): Promise<string[]> {
  const user = await userId();
  if (!user) return readLocal();
  if (cache?.user !== user) cache = { user, ids: loadAccount() };
  return cache.ids;
}

/** Returns false when the change could not be saved. */
export async function setFavorite(productId: string, on: boolean): Promise<boolean> {
  const user = await userId();
  const current = await getFavorites();
  const next = on ? [productId, ...current.filter((id) => id !== productId)] : current.filter((id) => id !== productId);
  if (!user) {
    writeLocal(next);
    window.dispatchEvent(new Event("terqa-favorites"));
    return true;
  }
  const table = createClient().from("favorites");
  const { error } = on
    ? await table.upsert({ product_id: productId }, { onConflict: "user_id,product_id", ignoreDuplicates: true })
    : await table.delete().eq("product_id", productId);
  if (error) return false;
  cache = { user, ids: Promise.resolve(next) };
  window.dispatchEvent(new Event("terqa-favorites"));
  return true;
}
