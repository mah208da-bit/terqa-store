"use client";

import { useEffect, useRef, useState } from "react";

export const MAX_IMAGES = 8;
export const MAX_VIDEO_MB = 50;

export type ImageItem = { key: string; url: string; file?: File };
export type VideoItem = { url: string; file?: File } | null;

/** تصغير صور الموبايل قبل الرفع حتى تحمّل الصفحة بسرعة */
export async function shrinkImage(file: File): Promise<File> {
  if (file.type === "image/gif") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size < 600_000) return file;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.85));
    return blob ? new File([blob], "photo.jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}

export default function ProductMediaInput({
  ar,
  images,
  setImages,
  video,
  setVideo,
}: {
  ar: boolean;
  images: ImageItem[];
  setImages: (next: ImageItem[]) => void;
  video: VideoItem;
  setVideo: (next: VideoItem) => void;
}) {
  const [note, setNote] = useState("");
  const previews = useRef<string[]>([]);
  useEffect(() => () => previews.current.forEach((u) => URL.revokeObjectURL(u)), []);

  function preview(file: File) {
    const url = URL.createObjectURL(file);
    previews.current.push(url);
    return url;
  }

  function addImages(list: FileList | null) {
    const picked = Array.from(list ?? []);
    const room = MAX_IMAGES - images.length;
    setNote(picked.length > room ? (ar ? `أقصى عدد ${MAX_IMAGES} صور.` : `Up to ${MAX_IMAGES} images.`) : "");
    setImages([...images, ...picked.slice(0, room).map((file) => ({ key: crypto.randomUUID(), url: preview(file), file }))]);
  }

  function addVideo(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_VIDEO_MB * 1024 * 1024) {
      setNote(ar ? `الفيديو أكبر من ${MAX_VIDEO_MB} ميغا. قصّره شوي وجرّب.` : `Video is over ${MAX_VIDEO_MB} MB.`);
      return;
    }
    setNote("");
    setVideo({ url: preview(file), file });
  }

  return (
    <section className="media-input">
      <h2>{ar ? "صور وفيديو المنتج" : "Product photos & video"}</h2>
      {images.length > 0 && (
        <ul className="media-grid">
          {images.map((img, i) => (
            <li key={img.key}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.url} alt="" />
              {i === 0 ? (
                <b>{ar ? "الرئيسية" : "Main"}</b>
              ) : (
                <button type="button" onClick={() => setImages([img, ...images.filter((x) => x.key !== img.key)])}>
                  {ar ? "خليها الرئيسية" : "Make main"}
                </button>
              )}
              <button type="button" className="media-remove" aria-label={ar ? "حذف الصورة" : "Remove image"} onClick={() => setImages(images.filter((x) => x.key !== img.key))}>
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
      {images.length < MAX_IMAGES && (
        <label>
          <span>{ar ? "أضف صور (فيك تختار أكتر من وحدة)" : "Add photos (you can pick several)"}</span>
          <input type="file" accept="image/*" multiple onChange={(e) => { addImages(e.target.files); e.target.value = ""; }} />
        </label>
      )}
      {video ? (
        <div className="media-video">
          <video src={video.url} controls playsInline preload="metadata" />
          <button type="button" className="btn btn-line-dark" onClick={() => setVideo(null)}>
            {ar ? "حذف الفيديو" : "Remove video"}
          </button>
        </div>
      ) : (
        <label>
          <span>{ar ? `فيديو (اختياري، لحد ${MAX_VIDEO_MB} ميغا)` : `Video (optional, up to ${MAX_VIDEO_MB} MB)`}</span>
          <input type="file" accept="video/mp4,video/quicktime,video/webm" onChange={(e) => { addVideo(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
      )}
      {note && <p className="auth-msg auth-error" role="alert">{note}</p>}
    </section>
  );
}
