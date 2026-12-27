"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { Product } from "@/lib/products";
import ProductMediaInput, { shrinkImage, type ImageItem, type VideoItem } from "@/components/ProductMediaInput";

type Strings = Record<string, string>;
type Category = { id: string; name: string };

function makeSlug(name: string) {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${base || "product"}-${Math.random().toString(36).slice(2, 6)}`;
}

export default function ProductForm({
  lang,
  t,
  categories,
  product,
}: {
  lang: string;
  t: Strings;
  categories: Category[];
  product?: Product;
}) {
  const router = useRouter();
  const [nameAr, setNameAr] = useState(product?.name_ar ?? "");
  const [nameEn, setNameEn] = useState(product?.name_en ?? "");
  const [descAr, setDescAr] = useState(product?.description_ar ?? "");
  const [descEn, setDescEn] = useState(product?.description_en ?? "");
  const [price, setPrice] = useState(product ? String(product.price) : "");
  const [currency, setCurrency] = useState(product?.currency ?? "USD");
  const [stock, setStock] = useState(product ? String(product.stock) : "0");
  const [minStock, setMinStock] = useState(product ? String(product.min_stock ?? 3) : "3");
  const [discountType, setDiscountType] = useState(product?.discount_type ?? "");
  const [discountValue, setDiscountValue] = useState(product?.discount_value ? String(product.discount_value) : "");
  const [discountStart, setDiscountStart] = useState(product?.discount_starts_on ?? "");
  const [discountEnd, setDiscountEnd] = useState(product?.discount_ends_on ?? "");
  const [categoryId, setCategoryId] = useState(product?.category_id ?? "");
  const [freeShip, setFreeShip] = useState(product?.free_shipping ?? false);
  const [active, setActive] = useState(product?.is_active ?? true);
  const [images, setImages] = useState<ImageItem[]>(
    [product?.image_url, ...(product?.extra_images ?? [])]
      .filter((u): u is string => !!u)
      .map((url) => ({ key: url, url })),
  );
  const [video, setVideo] = useState<VideoItem>(product?.video_url ? { url: product.video_url } : null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const supabase = createClient();
      // الملفات الجديدة بترتفع، والمرفوعة من قبل بتضل متل ما هي
      const upload = async (file: File, ext: string) => {
        const path = `${crypto.randomUUID()}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from("products")
          .upload(path, file, { contentType: file.type });
        if (upErr) throw upErr;
        return supabase.storage.from("products").getPublicUrl(path).data.publicUrl;
      };
      const extOf = (file: File, fallback: string) =>
        (file.name.split(".").pop() || fallback).toLowerCase();

      const imageUrls: string[] = [];
      const savedImages = [...images];
      for (let n = 0; n < savedImages.length; n++) {
        const item = savedImages[n];
        if (!item.file) {
          imageUrls.push(item.url);
          continue;
        }
        const small = await shrinkImage(item.file);
        const url = await upload(small, extOf(small, "jpg"));
        imageUrls.push(url);
        // إذا فشل شي بعدين، ما منرجع نرفع اللي انرفع
        savedImages[n] = { key: item.key, url };
        setImages([...savedImages]);
      }
      let videoUrl = video?.url ?? null;
      if (video?.file) {
        videoUrl = await upload(video.file, extOf(video.file, "mp4"));
        setVideo({ url: videoUrl });
      }

      const row = {
        name_ar: nameAr.trim(),
        name_en: nameEn.trim(),
        description_ar: descAr.trim() || null,
        description_en: descEn.trim() || null,
        price: Number(price),
        currency,
        stock: Math.max(0, parseInt(stock, 10) || 0),
        min_stock: Math.max(0, parseInt(minStock, 10) || 0),
        discount_type: discountType || null,
        discount_value: discountType && discountValue ? Number(discountValue) : null,
        discount_starts_on: discountType ? discountStart || null : null,
        discount_ends_on: discountType ? discountEnd || null : null,
        category_id: categoryId || null,
        is_active: active,
        free_shipping: freeShip,
        image_url: imageUrls[0] ?? null,
        extra_images: imageUrls.slice(1),
        video_url: videoUrl,
      };

      const { error: dbErr } = product
        ? await supabase.from("products").update(row).eq("id", product.id)
        : await supabase
            .from("products")
            .insert({ ...row, slug: makeSlug(nameEn || nameAr) });
      if (dbErr) throw dbErr;

      router.push(`/${lang}/admin`);
      router.refresh();
    } catch {
      setError(t.error);
      setBusy(false);
    }
  }

  async function onDelete() {
    if (!product || !window.confirm(t.confirmDelete)) return;
    setBusy(true);
    const { error: dbErr } = await createClient()
      .from("products")
      .delete()
      .eq("id", product.id);
    if (dbErr) {
      setError(t.error);
      setBusy(false);
      return;
    }
    router.push(`/${lang}/admin`);
    router.refresh();
  }

  return (
    <form className="auth-form admin-form" onSubmit={onSubmit}>
      <label>
        <span>{t.nameAr}</span>
        <input required value={nameAr} onChange={(e) => setNameAr(e.target.value)} />
      </label>
      <label>
        <span>{t.nameEn}</span>
        <input required dir="ltr" value={nameEn} onChange={(e) => setNameEn(e.target.value)} />
      </label>
      <label>
        <span>{t.descAr}</span>
        <textarea rows={3} value={descAr} onChange={(e) => setDescAr(e.target.value)} />
      </label>
      <label>
        <span>{t.descEn}</span>
        <textarea rows={3} dir="ltr" value={descEn} onChange={(e) => setDescEn(e.target.value)} />
      </label>
      <div className="admin-row">
        <label>
          <span>{t.price}</span>
          <input required type="number" min="0" step="0.01" dir="ltr" value={price} onChange={(e) => setPrice(e.target.value)} />
        </label>
        <label>
          <span>{t.currency}</span>
          <select value={currency} onChange={(e) => setCurrency(e.target.value)}>
            <option value="USD">USD</option>
            <option value="SYP">SYP</option>
          </select>
        </label>
        <label>
          <span>{t.stock}</span>
          <input required type="number" min="0" step="1" dir="ltr" value={stock} onChange={(e) => setStock(e.target.value)} />
        </label>
      </div>

      <section className="admin-product-controls">
        <h2>{lang === "ar" ? "العروض وتنبيهات المخزون" : "Promotions & stock alerts"}</h2>
        <div className="admin-row">
          <label>
            <span>{lang === "ar" ? "حد التنبيه للمخزون" : "Low-stock alert threshold"}</span>
            <input type="number" min="0" step="1" dir="ltr" value={minStock} onChange={(e) => setMinStock(e.target.value)} />
          </label>
          <label>
            <span>{lang === "ar" ? "نوع الخصم" : "Discount type"}</span>
            <select value={discountType} onChange={(e) => setDiscountType(e.target.value)}>
              <option value="">{lang === "ar" ? "بدون خصم" : "No discount"}</option>
              <option value="percentage">{lang === "ar" ? "نسبة مئوية" : "Percentage"}</option>
              <option value="fixed">{lang === "ar" ? "قيمة ثابتة" : "Fixed amount"}</option>
            </select>
          </label>
          {discountType && (
            <label>
              <span>{discountType === "percentage" ? (lang === "ar" ? "نسبة الخصم %" : "Discount %") : (lang === "ar" ? "قيمة الخصم" : "Discount amount")}</span>
              <input required type="number" min="0.01" max={discountType === "percentage" ? 100 : undefined} step="0.01" dir="ltr" value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} />
            </label>
          )}
        </div>
        {discountType && (
          <div className="admin-row">
            <label>
              <span>{lang === "ar" ? "بداية الخصم (اختياري)" : "Discount starts (optional)"}</span>
              <input type="date" value={discountStart} onChange={(e) => setDiscountStart(e.target.value)} />
            </label>
            <label>
              <span>{lang === "ar" ? "نهاية الخصم (اختياري)" : "Discount ends (optional)"}</span>
              <input type="date" min={discountStart || undefined} value={discountEnd} onChange={(e) => setDiscountEnd(e.target.value)} />
            </label>
          </div>
        )}
        <small>{lang === "ar" ? "يُطبّق الخصم تلقائياً في الطلب وفق السعر المحفوظ في قاعدة البيانات، ولا يتأثر بتعديل السلة." : "Checkout applies the discount from the database; cart edits cannot change the price."}</small>
      </section>
      <label>
        <span>{t.category}</span>
        <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
          <option value="">{t.noCategory}</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <ProductMediaInput ar={lang === "ar"} images={images} setImages={setImages} video={video} setVideo={setVideo} />
      <label className="admin-check">
        <input type="checkbox" checked={freeShip} onChange={(e) => setFreeShip(e.target.checked)} />
        <span>{t.freeShipping}</span>
      </label>
      <label className="admin-check">
        <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
        <span>{t.active}</span>
      </label>

      {error && (
        <p className="auth-msg auth-error" role="alert">
          {error}
        </p>
      )}
      <div className="account-actions">
        <button type="submit" className="btn btn-gold" disabled={busy}>
          {busy ? t.saving : t.save}
        </button>
        <a className="btn btn-line-dark" href={`/${lang}/admin`}>
          {t.cancel}
        </a>
        {product && (
          <button type="button" className="btn btn-danger" disabled={busy} onClick={onDelete}>
            {t.delete}
          </button>
        )}
      </div>
    </form>
  );
}
