"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Review = {
  id: string; name: string | null; rating: number; comment: string | null;
  image_path: string | null; hidden: boolean; mine: boolean; created_at: string;
};
type Data = { can_review: boolean; is_admin: boolean; reviews: Review[] };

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
  const [file, setFile] = useState<File | null>(null);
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
    setBusy(true);
    setMessage("");
    try {
      const supabase = createClient();
      let path: string | null = null;
      if (file) {
        const { data: auth } = await supabase.auth.getUser();
        path = `${auth.user!.id}/${crypto.randomUUID()}.jpg`;
        const { error } = await supabase.storage
          .from("reviews")
          .upload(path, await toJpeg(file), { contentType: "image/jpeg" });
        if (error) throw error;
      }
      const { error } = await supabase.rpc("submit_review", {
        p_product: productId, p_rating: rating, p_comment: comment, p_image_path: path,
      });
      if (error) throw error;
      setFile(null);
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

  if (!data) return null;
  const visible = data.reviews.filter((r) => !r.hidden);
  const average = visible.length ? visible.reduce((sum, r) => sum + r.rating, 0) / visible.length : 0;

  return (
    <section className="reviews">
      <h2>{ar ? "تقييمات الزباين" : "Customer reviews"}</h2>
      <p>
        {visible.length
          ? `${stars(Math.round(average))} ${average.toFixed(1)} (${visible.length})`
          : ar ? "لسا ما في تقييمات لهالمنتج." : "No reviews yet."}
      </p>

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
            <span>{ar ? "صورة للمنتج (اختياري)" : "Photo (optional)"}</span>
            <input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
          {message && <p className="auth-msg" role="status">{message}</p>}
          <button type="submit" className="btn btn-gold" disabled={busy}>
            {busy ? (ar ? "لحظة..." : "Saving...") : ar ? "انشر التقييم" : "Publish review"}
          </button>
        </form>
      ) : (
        <p><small>{ar ? "التقييم متاح بعد ما تستلم طلبك لهالمنتج." : "You can review this product after your order is delivered."}</small></p>
      )}

      <ul>
        {data.reviews.map((r) => (
          <li key={r.id} className={r.hidden ? "review-hidden" : undefined}>
            <strong>{r.name ?? (ar ? "زبون" : "Customer")}</strong>{" "}
            <span className="review-rating">{stars(r.rating)}</span>
            <small>{new Date(r.created_at).toLocaleDateString(ar ? "ar-SY-u-nu-latn" : "en-US")}</small>
            {r.comment && <p>{r.comment}</p>}
            {r.image_path && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={createClient().storage.from("reviews").getPublicUrl(r.image_path).data.publicUrl} alt="" loading="lazy" />
            )}
            {data.is_admin && (
              <button type="button" className="btn btn-line-dark" onClick={() => setHidden(r.id, !r.hidden)}>
                {r.hidden ? (ar ? "إظهار" : "Show") : ar ? "إخفاء" : "Hide"}
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
