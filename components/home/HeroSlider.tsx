"use client";

import { useRef, useState } from "react";
import Icon from "@/components/home/Icon";

export type Slide = { kicker: string; title: string; text: string; cta: string; href: string };

export default function HeroSlider({ slides, images, ar }: { slides: Slide[]; images: string[]; ar: boolean }) {
  const [index, setIndex] = useState(0);
  const start = useRef(0);
  const go = (n: number) => setIndex((n + slides.length) % slides.length);
  const s = slides[index];
  return (
    <section
      className="lx-hero"
      onTouchStart={(e) => (start.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        const d = e.changedTouches[0].clientX - start.current;
        if (Math.abs(d) > 50) go(index + (d < 0 ? -1 : 1) * (ar ? -1 : 1));
      }}
    >
      <div className="lx-hero-text" aria-live="polite">
        <p className="lx-hero-kicker">{s.kicker}</p>
        <h1>{s.title}</h1>
        <p>{s.text}</p>
        <a className="lx-gold" href={s.href}><Icon name="cart" /> {s.cta}</a>
      </div>
      <div className="lx-stage" aria-hidden="true">
        {images.length ? (
          images.map((src) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={src} src={src} alt="" />
          ))
        ) : (
          // ما في صور منتجات لسا: منعرض رموز الأقسام على قواعد ذهبية
          ["headphones", "beauty", "gift"].map((n) => (
            <span key={n} className="lx-pedestal">
              <Icon name={n === "headphones" ? "electronics" : n === "gift" ? "gifts-food" : n} />
            </span>
          ))
        )}
      </div>
      <button type="button" className="lx-arrow lx-prev" aria-label={ar ? "السابق" : "Previous"} onClick={() => go(index - 1)}>{ar ? "›" : "‹"}</button>
      <button type="button" className="lx-arrow lx-next" aria-label={ar ? "التالي" : "Next"} onClick={() => go(index + 1)}>{ar ? "‹" : "›"}</button>
      <div className="lx-dots">
        {slides.map((x, i) => (
          <button key={x.title} type="button" aria-label={String(i + 1)} aria-pressed={i === index} onClick={() => go(i)} />
        ))}
      </div>
    </section>
  );
}
