"use client";

import { useState } from "react";

export default function ProductGallery({ images, video, alt, ar }: { images: string[]; video: string | null; alt: string; ar: boolean }) {
  const [at, setAt] = useState(0);
  const showVideo = video !== null && at === images.length;
  const total = images.length + (video ? 1 : 0);

  return (
    <div className="product-gallery">
      {showVideo ? (
        <video className="product-photo" src={video} controls playsInline preload="metadata" aria-label={alt} />
      ) : images[at] ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="product-photo" src={images[at]} alt={alt} />
      ) : (
        <div className="product-photo img-1" aria-hidden="true" />
      )}
      {total > 1 && (
        <div className="gallery-thumbs">
          {images.map((src, i) => (
            <button type="button" key={src} className={i === at ? "on" : ""} aria-pressed={i === at} aria-label={ar ? `صورة ${i + 1}` : `Image ${i + 1}`} onClick={() => setAt(i)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" loading="lazy" />
            </button>
          ))}
          {video && (
            <button type="button" className={showVideo ? "on gallery-play" : "gallery-play"} aria-pressed={showVideo} aria-label={ar ? "الفيديو" : "Video"} onClick={() => setAt(images.length)}>
              ▶
            </button>
          )}
        </div>
      )}
    </div>
  );
}
