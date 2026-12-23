"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Review = {
  id: string; name: string | null; rating: number; comment: string | null;
  images: string[]; reply: string | null; helpful: number; voted: boolean;
  hidden: boolean; mine: boolean; created_at: string;
};
type Data = { can_review: boolean; is_admin: boolean; signed_in: boolean; reviews: Review[] };
type Sort = "new" | "helpful" | "high" | "low";

const stars = (n: number) => "★".repeat(n) + "☆".repeat(5 - n);

/** Shrinks phone photos before upload so they stay small and become JPEG. */
async function toJpeg(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("image"))), "image/jpeg", 0.82),
  );
}

export default function ProductReviews({ productId, lang }: { productId: string; lang: string }) {
  const ar = lang === "ar";
  const [data, setData] = useState<Data | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [filter, setFilter] = useState(0); // 0 = all, 1-5 = stars, 6 = with photos
  const [sort, setSort] = useState<Sort>("new");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    const { data: result, error } = await createClient().rpc("product_reviews", { p_product: productId });
    if (error || !result) return;
    const next = result as Data;
    setData(next);
    const own = next.reviews.find((r) => r.mine);
    if (own) {
      setRating(own.rating);
      setComment(own.comment ?? "");
    }
  }, [productId]);

  useEffect(() => {
    load();
  }, [load]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    setBusy(true);
    setMessage("");
    try {
      const supabase = createClient();
      const paths: string[] = [];
      if (files.length) {
        const { data: auth } = await supabase.auth.getUser();
        for (const file of files.slice(0, 3)) {
          const path = `${auth.user!.id}/${crypto.randomUUID()}.jpg`;
          const { error } = await supabase.storage
            .from("reviews")
            .upload(path, await toJpeg(file), { contentType: "image/jpeg" });
          if (error) throw error;
          paths.push(path);
        }
      }
      const { error } = await supabase.rpc("submit_review", {
        p_product: productId, p_rating: rating, p_comment: comment, p_image_paths: paths,
      });
      if (error) throw error;
      setFiles([]);
      form.reset();
      setMessage(ar ? "تم نشر تقييمك، شكراً إلك." : "Your review is published. Thank you.");
      await load();
    } catch {
      setMessage(ar ? "ما قدرنا نحفظ التقييم. جرّب مرة تانية." : "We couldn't save your review. Please try again.");
    }
    setBusy(false);
  }

  async function setHidden(id: string, hidden: boolean) {
    const { error } = await createClient().rpc("set_review_hidden", { p_review: id, p_hidden: hidden });
    if (!error) await load();
  }

  async function vote(id: string) {
    const { error } = await createClient().rpc("toggle_review_helpful", { p_review: id });
    if (!error) await load();
  }

  async function reply(r: Review) {
    const text = window.prompt(ar ? "رد المتجر (اتركه فاضي للحذف)" : "Store reply (leave empty to remove)", r.reply ?? "");
    if (text === null) return;
    const { error } = await createClient().rpc("reply_review", { p_review: r.id, p_reply: text });
    if (!error) await load();
  }

  if (!data) return null;
  const visible = data.reviews.filter((r) => !r.hidden);
  const average = visible.length ? visible.reduce((sum, r) => sum + r.rating, 0) / visible.length : 0;

  const photoUrl = (path: string) => createClient().storage.from("reviews").getPublicUrl(path).data.publicUrl;
  const gallery = visible.flatMap((r) => r.images);
  const shown = data.reviews
    .filter((r) => filter === 0 || (filter === 6 ? r.images.length > 0 : r.rating === filter))
    .sort((a, b) =>
      sort === "helpful" ? b.helpful - a.helpful
      : sort === "high" ? b.rating - a.rating
      : sort === "low" ? a.rating - b.rating
      : b.created_at.localeCompare(a.created_at));

  return (
    <section className="reviews">
      <h2>{ar ? "تقييمات الزباين" : "Customer reviews"}</h2>
      {visible.length ? (
        <div className="review-summary">
          <div>
            <strong>{average.toFixed(1)}</strong>
            <span className="review-rating">{stars(Math.round(average))}</span>
            <small>{ar ? `عدد التقييمات: ${visible.length}` : `${visible.length} reviews`}</small>
          </div>
          <div>
            {[5, 4, 3, 2, 1].map((n) => {
              const count = visible.filter((r) => r.rating === n).length;
              return (
                <button key={n} type="button" className="review-bar" aria-pressed={filter === n} onClick={() => setFilter(filter === n ? 0 : n)}>
                  <span>{n} ★</span>
                  <progress max={visible.length} value={count} />
                  <span>{count}</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <p>{ar ? "لسا ما في تقييمات لهالمنتج." : "No reviews yet."}</p>
      )}

      {gallery.length > 0 && (
        <div className="review-gallery">
          {gallery.slice(0, 12).map((path) => (
            <a key={path} href={photoUrl(path)} target="_blank" rel="noopener noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photoUrl(path)} alt={ar ? "صورة من زبون" : "Customer photo"} loading="lazy" />
            </a>
          ))}
        </div>
      )}

      {data.can_review ? (
        <form className="auth-form" onSubmit={submit}>
          <div className="review-stars" role="group" aria-label={ar ? "عدد النجوم" : "Rating"}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" aria-label={String(n)} aria-pressed={n === rating} onClick={() => setRating(n)}>
                {n <= rating ? "★" : "☆"}
              </button>
            ))}
          </div>
          <label>
            <span>{ar ? "تعليقك (اختياري)" : "Comment (optional)"}</span>
            <textarea rows={3} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} />
          </label>
          <label>
            <span>{ar ? "صور للمنتج (اختياري، حتى 3)" : "Photos (optional, up to 3)"}</span>
            <input type="file" accept="image/*" multiple onChange={(e) => setFiles(Array.from(e.target.files ?? []).slice(0, 3))} />
          </label>
          {message && <p className="auth-msg" role="status">{message}</p>}
          <button type="submit" className="btn btn-gold" disabled={busy}>
            {busy ? (ar ? "لحظة..." : "Saving...") : ar ? "انشر التقييم" : "Publish review"}
          </button>
        </form>
      ) : (
        <p><small>{ar ? "التقييم متاح بعد ما تستلم طلبك لهالمنتج." : "You can review this product after your order is delivered."}</small></p>
      )}

      {visible.length > 0 && (
        <div className="review-tools">
          <select aria-label={ar ? "الترتيب" : "Sort"} value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="new">{ar ? "الأحدث" : "Newest"}</option>
            <option value="helpful">{ar ? "الأكثر فائدة" : "Most helpful"}</option>
            <option value="high">{ar ? "الأعلى تقييماً" : "Highest rated"}</option>
            <option value="low">{ar ? "الأقل تقييماً" : "Lowest rated"}</option>
          </select>
          <button type="button" aria-pressed={filter === 6} onClick={() => setFilter(filter === 6 ? 0 : 6)}>{ar ? "مع صور" : "With photos"}</button>
          {filter !== 0 && <button type="button" onClick={() => setFilter(0)}>{ar ? "عرض الكل" : "Show all"}</button>}
        </div>
      )}

      <ul>
        {shown.map((r) => (
          <li key={r.id} className={r.hidden ? "review-hidden" : undefined}>
            <strong>{r.name ?? (ar ? "زبون" : "Customer")}</strong>{" "}
            <span className="review-rating">{stars(r.rating)}</span>
            <small>
              <b className="review-verified">✓ {ar ? "شراء موثّق" : "Verified purchase"}</b>{" · "}
              {new Date(r.created_at).toLocaleDateString(ar ? "ar-SY-u-nu-latn" : "en-US")}
            </small>
            {r.comment && <p>{r.comment}</p>}
            <div className="review-gallery">
              {r.images.map((path) => (
                <a key={path} href={photoUrl(path)} target="_blank" rel="noopener noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photoUrl(path)} alt="" loading="lazy" />
                </a>
              ))}
            </div>
            {r.reply && <p className="review-reply"><b>{ar ? "رد المتجر: " : "Store reply: "}</b>{r.reply}</p>}
            <div className="review-tools">
              {data.signed_in && !r.mine && !r.hidden ? (
                <button type="button" aria-pressed={r.voted} onClick={() => vote(r.id)}>
                  {ar ? "مفيد" : "Helpful"} ({r.helpful})
                </button>
              ) : (
                r.helpful > 0 && <span>{ar ? `مفيد: ${r.helpful}` : `Helpful: ${r.helpful}`}</span>
              )}
              {data.is_admin && (
                <>
                  <button type="button" onClick={() => reply(r)}>{ar ? "رد" : "Reply"}</button>
                  <button type="button" onClick={() => setHidden(r.id, !r.hidden)}>
                    {r.hidden ? (ar ? "إظهار" : "Show") : ar ? "إخفاء" : "Hide"}
                  </button>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
