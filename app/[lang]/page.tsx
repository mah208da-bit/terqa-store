import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Recommendations from "@/components/Recommendations";
import CardRating from "@/components/CardRating";
import OffersBanner from "@/components/OffersBanner";
import { dictionary, isLocale } from "@/lib/dictionary";
import CartLink from "@/components/CartLink";
import ProductCardControls from "@/components/ProductCardControls";
import { createClient } from "@/lib/supabase/server";
import { getSettings } from "@/lib/settings";
import { getCategories } from "@/lib/categories";
import {
  formatPrice,
  getEffectivePrice,
  hasActiveDiscount,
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
  const settings = await getSettings(await createClient());
  const today = new Date().toISOString().slice(0, 10);
  const rewardPoints = Number(settings.reward_announcement_points ?? 0);
  const rewardStart = settings.reward_announcement_start ?? "";
  const rewardEnd = settings.reward_announcement_end ?? "";
  const rewardCampaignVisible = settings.reward_announcement_active === "true"
    && rewardPoints > 0
    && Boolean(settings.reward_announcement_title?.trim())
    && Boolean(settings.reward_announcement_gift?.trim())
    && (!rewardStart || today >= rewardStart)
    && (!rewardEnd || today <= rewardEnd);
  const contactItems: { key: string; label: string; href: string; icon: string }[] = [];
  const addContact = (key: string, label: string, value: string, href: string, icon: string) => {
    if (value.trim() && href.trim()) contactItems.push({ key, label, href, icon });
  };
  const isUrl = (value: string) => value.startsWith("http://") || value.startsWith("https://");
  const whatsapp = settings.contact_whatsapp ?? "";
  addContact("whatsapp", "WhatsApp", whatsapp, isUrl(whatsapp) ? whatsapp : `https://wa.me/${whatsapp.replace(/[^0-9]/g, "")}`, "whatsapp");
  addContact("instagram", "Instagram", settings.contact_instagram ?? "", settings.contact_instagram ?? "", "instagram");
  addContact("facebook", "Facebook", settings.contact_facebook ?? "", settings.contact_facebook ?? "", "facebook");
  addContact("email", lang === "ar" ? "البريد الإلكتروني" : "Email", settings.contact_email ?? "", `mailto:${settings.contact_email ?? ""}`, "email");
  const service = settings.contact_customer_service ?? "";
  addContact("service", lang === "ar" ? "خدمة العملاء" : "Customer service", service, isUrl(service) ? service : `tel:${service.replace(/\s/g, "")}`, "phone");
  const mainPhone = settings.contact_main_phone ?? "";
  addContact("phone", lang === "ar" ? "اتصل بنا" : "Call us", mainPhone, `tel:${mainPhone.replace(/\s/g, "")}`, "phone");
  (settings.contact_extra_links ?? "").split("\n").map((line) => line.trim()).filter(Boolean).forEach((line, index) => {
    const [label, url] = line.split("|").map((part) => part.trim());
    if (label && url && isUrl(url)) addContact(`extra-${index}`, label, url, url, "link");
  });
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
                className={undefined}
                href={["#categories", latest.length > 0 ? "#new" : "#categories", "#perks", `/${lang}/contact`][index] ?? "#categories"}
              >
                <span>{item}</span>
              </a>
            ))}
          </nav>

          <form className="search" role="search" action={`/${lang}/search`}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 5 5" /></svg>
            <input type="search" name="q" placeholder={t.search} aria-label={t.search} />
          </form>

          <div className="actions">
            <a href={t.switchHref} className="lang-switch" lang={lang === "ar" ? "en" : "ar"}>
              {t.switchLabel}
            </a>
            <a href={`/${lang}/account`} className="account-link" aria-label={t.account}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.6" /><path d="M4.8 20a7.2 7.2 0 0 1 14.4 0" /></svg>
              <span>{t.account}</span>
            </a>
            <a href={`/${lang}/points`}>{t.auth.points}</a>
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
            <OffersBanner lang={lang} />
            <p className="browse-links">
              <a className="btn btn-line-dark" href={`/${lang}/search`}>{lang === "ar" ? "كل المنتجات والفلترة" : "All products and filters"}</a>
              <a className="btn btn-line-dark" href={`/${lang}/favorites`}>{lang === "ar" ? "المفضلة ♥" : "Favorites ♥"}</a>
            </p>
            <div className="section-head">
              <h2>{t.newTitle}</h2>
              <p>{t.newText}</p>
            </div>
            <ul className="product-grid">
              {latest.map((p, i) => (
                <li key={p.id} className="product">
                  <div className="product-media">
                    <a className="product-image-link" href={`/${lang}/product/${p.slug}`}>
                      {p.image_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img className="product-img" src={p.image_url} alt={productName(p, lang)} />
                      ) : (
                        <div className={`product-img img-${(i % 4) + 1}`} aria-hidden="true" />
                      )}
                    </a>
                    {hasActiveDiscount(p) && p.price > 0 && (
                      <span className="product-discount-badge">
                        {lang === "ar" ? "وفر" : "SAVE"} {Math.round(((p.price - getEffectivePrice(p)) / p.price) * 100)}%
                      </span>
                    )}
                    <ProductCardControls
                      item={{
                        id: p.id,
                        slug: p.slug,
                        name_ar: p.name_ar,
                        name_en: p.name_en,
                        price: getEffectivePrice(p),
                        currency: p.currency,
                        image_url: p.image_url,
                        free_shipping: p.free_shipping,
                      }}
                      disabled={p.stock <= 0}
                      addLabel={t.cartPage.add}
                      addedLabel={t.cartPage.added}
                      favoriteLabel={lang === "ar" ? "إضافة إلى المفضلة" : "Add to favorites"}
                    />
                  </div>
                  <div className="product-body">
                    <a className="product-title-link" href={`/${lang}/product/${p.slug}`}>
                      <h3>{productName(p, lang)}</h3>
                      <CardRating productId={p.id} />
                    </a>
                    <p className="price">
                      {hasActiveDiscount(p) && <del className="product-old-price">{formatPrice(p.price, p.currency, lang)}</del>}
                      <strong>{formatPrice(getEffectivePrice(p), p.currency, lang)}</strong>
                    </p>
                    {p.free_shipping && <span className="product-free-shipping">{lang === "ar" ? "توصيل مجاني" : "Free delivery"}</span>}
                    <a className="product-details-link" href={`/${lang}/product/${p.slug}`}>
                      {t.shop.view} <span aria-hidden="true">←</span>
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        <Recommendations lang={lang} />

        {contactItems.length > 0 && (
          <section className="home-contact" id="contact">
            <div className="home-contact-inner">
              <div className="home-contact-heading">
                <span className="home-contact-kicker">TERQA · CONNECT</span>
                <h2>{lang === "ar" ? "تواصل معنا" : "Get in touch"}</h2>
                <p>{lang === "ar" ? "نحن هنا لمساعدتك. اختر الطريقة التي تناسبك." : "We are here to help. Choose the way that works best for you."}</p>
              </div>
              <div className="home-contact-links">
                {contactItems.map((item) => (
                  <a key={item.key} className={`home-contact-link contact-${item.icon}`} href={item.href} target={item.href.startsWith("http") ? "_blank" : undefined} rel={item.href.startsWith("http") ? "noreferrer" : undefined}>
                    <span className="home-contact-icon" aria-hidden="true">
                      {item.icon === "whatsapp" ? "◉" : item.icon === "instagram" ? "◎" : item.icon === "facebook" ? "f" : item.icon === "email" ? "✉" : item.icon === "phone" ? "⌕" : "↗"}
                    </span>
                    <span>{item.label}</span>
                    <span className="home-contact-arrow" aria-hidden="true">↗</span>
                  </a>
                ))}
              </div>
              <a className="home-contact-more" href={`/${lang}/contact`}>
                {lang === "ar" ? "كل وسائل التواصل" : "All contact options"} <span aria-hidden="true">←</span>
              </a>
            </div>
          </section>
        )}

        {rewardCampaignVisible && (
          <section className="reward-campaign" aria-labelledby="reward-campaign-title">
            <div className="reward-campaign-inner">
              <span className="reward-campaign-kicker">TERQA · SPECIAL REWARD</span>
              <h2 id="reward-campaign-title">{settings.reward_announcement_title}</h2>
              <p className="reward-campaign-intro">{lang === "ar" ? "مكافأة خاصة من ترقا لأصحاب النقاط" : "A special TERQA reward for our points members"}</p>
              <div className="reward-campaign-prize">
                <span>{lang === "ar" ? "هدية الحملة" : "CAMPAIGN GIFT"}</span>
                <strong>{settings.reward_announcement_gift}</strong>
              </div>
              <p className="reward-campaign-threshold">{lang === "ar" ? "اجمع" : "Collect"} <strong>{new Intl.NumberFormat(lang === "ar" ? "ar-SY" : "en-US").format(rewardPoints)}</strong> {lang === "ar" ? "نقطة لتحصل على الهدية" : "points to receive this gift"}</p>
              {settings.reward_announcement_text?.trim() && <p className="reward-campaign-details">{settings.reward_announcement_text}</p>}
              {(rewardStart || rewardEnd) && <p className="reward-campaign-dates">{lang === "ar" ? "مدة الحملة" : "Campaign period"}: {rewardStart || (lang === "ar" ? "مفتوحة" : "Open")} — {rewardEnd || (lang === "ar" ? "مفتوحة" : "Open")}</p>}
            </div>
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
        </div>
      </footer>
    </>
  );
}
