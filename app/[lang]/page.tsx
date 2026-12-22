import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { dictionary, isLocale } from "@/lib/dictionary";
import CartLink from "@/components/CartLink";
import { getCategories } from "@/lib/categories";
import {
  formatPrice,
  getLatestProducts,
  productName,
} from "@/lib/products";

export const revalidate = 60;

/* قوس دمشقي بحجارة أبلق: أشرطة متناوبة من الزمرد والعاجي داخل قوس مدبّب */
function AblaqArch() {
  const bands = Array.from({ length: 16 }, (_, i) => i);
  return (
    <svg
      className="arch"
      viewBox="0 0 400 520"
      role="img"
      aria-label=""
      aria-hidden="true"
    >
      <defs>
        <clipPath id="archClip">
          <path d="M20 520 V220 C20 120 110 60 200 8 C290 60 380 120 380 220 V520 Z" />
        </clipPath>
      </defs>
      <g clipPath="url(#archClip)">
        {bands.map((i) => (
          <rect
            key={i}
            x="0"
            y={i * 34}
            width="400"
            height="34"
            fill={i % 2 === 0 ? "#0E4A3A" : "#F7F3E8"}
          />
        ))}
        <rect x="0" y="0" width="400" height="520" fill="none" />
      </g>
      <path
        d="M20 520 V220 C20 120 110 60 200 8 C290 60 380 120 380 220 V520"
        fill="none"
        stroke="#B08D4A"
        strokeWidth="6"
      />
      <path
        d="M52 520 V228 C52 142 128 90 200 46 C272 90 348 142 348 228 V520"
        fill="none"
        stroke="#B08D4A"
        strokeWidth="2"
      />
      {/* نجمة ثمانية */}
      <g transform="translate(200 250)">
        <rect x="-62" y="-62" width="124" height="124" fill="#141414" />
        <rect
          x="-62"
          y="-62"
          width="124"
          height="124"
          fill="#B08D4A"
          transform="rotate(45)"
        />
        <rect x="-44" y="-44" width="88" height="88" fill="#141414" />
        <rect
          x="-44"
          y="-44"
          width="88"
          height="88"
          fill="#F7F3E8"
          transform="rotate(45)"
        />
        <circle r="22" fill="#0E4A3A" />
      </g>
    </svg>
  );
}

function StarMark() {
  return (
    <svg viewBox="-50 -50 100 100" className="star-mark" aria-hidden="true">
      <rect x="-30" y="-30" width="60" height="60" fill="currentColor" />
      <rect
        x="-30"
        y="-30"
        width="60"
        height="60"
        fill="currentColor"
        transform="rotate(45)"
      />
      <circle r="11" fill="var(--ivory)" />
    </svg>
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  return { alternates: { canonical: `/${lang}`, languages: { ar: "/ar", en: "/en" } } };
}

export default async function Home({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = dictionary[lang];
  const categories = await getCategories(lang);
  const latest = await getLatestProducts(8);
  const [heroLine1, heroLine2] = t.heroTitle.split("\n");
  const tones = ["emerald", "ink", "gold", "sand", "emerald", "ink"] as const;

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <a className="wordmark" href={`/${lang}`} aria-label={t.brand}>
            <StarMark />
            <span>{t.brand}</span>
          </a>

          <nav className="nav" aria-label="main">
            {t.nav.map((item, index) => (
              <a
                key={item}
                className={index === 3 ? "nav-contact" : undefined}
                href={["#categories", latest.length > 0 ? "#new" : "#categories", "#perks", `/${lang}/contact`][index] ?? "#categories"}
              >
                {index === 3 && (
                  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                    <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5 7.7 7.7 0 0 1-3.5-.85L4 20l1.85-4.35A7.5 7.5 0 1 1 20 11.5Z" />
                    <path d="M8.5 11.5h.01M12.5 11.5h.01M16.5 11.5h.01" />
                  </svg>
                )}
                <span>{item}</span>
              </a>
            ))}
          </nav>

          <form className="search" role="search" action={`/${lang}/search`}>
            <input type="search" name="q" placeholder={t.search} aria-label={t.search} />
          </form>

          <div className="actions">
            <a href={t.switchHref} className="lang-switch" lang={lang === "ar" ? "en" : "ar"}>
              {t.switchLabel}
            </a>
            <a href={`/${lang}/account`}>{t.account}</a>
            <a href={`/${lang}/account#points`}>{t.auth.points}</a>
            <CartLink lang={lang} label={t.cart} />
          </div>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="hero-text">
            <h1>
              <span>{heroLine1}</span>
              <span>{heroLine2}</span>
            </h1>
            <p>{t.heroText}</p>
            <div className="hero-buttons">
              <a className="btn btn-gold" href="#categories">
                {t.heroCta}
              </a>
              <a className="btn btn-line" href="#categories">
                {t.heroSecondary}
              </a>
            </div>
          </div>
          <div className="hero-art">
            <AblaqArch />
          </div>
        </section>

        {categories.length > 0 && (
          <section className="section" id="categories">
            <div className="section-head">
              <h2>{t.categoriesTitle}</h2>
              <p>{t.categoriesText}</p>
            </div>
            <ul className="cat-grid">
              {categories.map((c, i) => (
                <li key={c.slug} className={`cat cat-${tones[i % tones.length]}`}>
                  <a href={`/${lang}/category/${c.slug}`}>
                    <span className="cat-name">{c.name}</span>
                    {c.count && <span className="cat-sub">{c.count}</span>}
                  </a>
                </li>
              ))}
            </ul>
          </section>
  
          )}

        {latest.length > 0 && (
          <section className="section" id="new">
            <div className="section-head">
              <h2>{t.newTitle}</h2>
              <p>{t.newText}</p>
            </div>
            <ul className="product-grid">
              {latest.map((p, i) => (
                <li key={p.id} className="product">
                  <a href={`/${lang}/product/${p.slug}`}>
                    {p.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        className="product-img"
                        src={p.image_url}
                        alt={productName(p, lang)}
                      />
                    ) : (
                      <div className={`product-img img-${(i % 4) + 1}`} aria-hidden="true" />
                    )}
                  </a>
                  <div className="product-body">
                    <h3>{productName(p, lang)}</h3>
                    <p className="price">{formatPrice(p.price, p.currency, lang)}</p>
                    <a className="btn btn-ink" href={`/${lang}/product/${p.slug}`}>
                      {t.shop.view}
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="perks" id="perks">
          <div className="perks-inner">
            <h2>{t.perksTitle}</h2>
            <ul>
              {t.perks.map((p) => (
                <li key={p.title}>
                  <h3>{p.title}</h3>
                  <p>{p.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <footer className="footer" id="footer">
        <div className="footer-inner">
          <span className="wordmark small">
            <StarMark />
            <span>{t.brand}</span>
          </span>
          <p>{t.footerNote}</p>
          <a href={`/${lang}/policies`}>{t.policies.link}</a>
          <a href={`/${lang}/contact`}>{lang === "ar" ? "تواصل معنا" : "Contact us"}</a>
        </div>
      </footer>
    </>
  );
}
