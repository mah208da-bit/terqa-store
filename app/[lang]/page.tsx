import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CardRating from "@/components/CardRating";
import FavoriteButton from "@/components/FavoriteButton";
import Recommendations from "@/components/Recommendations";
import AddButton from "@/components/home/AddButton";
import HeaderCounts from "@/components/home/HeaderCounts";
import HeroSlider from "@/components/home/HeroSlider";
import Icon from "@/components/home/Icon";
import Newsletter from "@/components/home/Newsletter";
import { dictionary, isLocale } from "@/lib/dictionary";
import { getHomeData } from "@/lib/home";
import { getActiveOffers } from "@/lib/offers";
import { createClient } from "@/lib/supabase/server";
import { getSettings } from "@/lib/settings";
import { formatPrice, getEffectivePrice, hasActiveDiscount, getActiveProducts, productName, type Product } from "@/lib/products";

export const revalidate = 60;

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
  const ar = lang === "ar";
  const [{ categories, bestIds }, products, offers] = await Promise.all([getHomeData(), getActiveProducts(), getActiveOffers()]);
  const byId = new Map(products.map((p) => [p.id, p]));
  const ranked = bestIds.map((id) => byId.get(id)).filter((p) => p !== undefined);
  // الأكثر مبيعاً أولاً، ومنكمل الصف بالأحدث إذا المبيعات لسا قليلة
  const best = [...ranked, ...products.filter((p) => !ranked.includes(p))].slice(0, Math.max(5, Math.min(ranked.length, 10)));
  // مربع القسم بيظهر بس إذا فيه منتج
  const filled = categories.filter((c) => products.some((p) => p.category_id === c.id));
  const maxOff = Math.max(0, ...offers.map((p) => (p.price > 0 ? Math.round(((p.price - getEffectivePrice(p)) / p.price) * 100) : 0)));
  const newSince = Date.now() - 14 * 86400000;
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
  // wa.me needs the international form: 09xxxxxxxx becomes 9639xxxxxxxx.
  addContact("whatsapp", "WhatsApp", whatsapp, isUrl(whatsapp) ? whatsapp : `https://wa.me/${whatsapp.replace(/[^0-9]/g, "").replace(/^00/, "").replace(/^09/, "9639")}`, "whatsapp");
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
  const slides = [
    { kicker: "TERQA · ترقا", title: ar ? "تسوّق بذكاء.. وعِش تجربة فريدة" : "Shop smart, enjoy more", text: ar ? "مع ترقا، الجودة دايماً باختيارك." : "With TERQA, quality is your choice.", cta: ar ? "تسوّق الآن" : "Shop now", href: `/${lang}/search` },
    { kicker: ar ? "لفترة محدودة" : "Limited time", title: ar ? "عروض ترقا" : "TERQA offers", text: maxOff > 0 ? (ar ? `خصم حتى ${maxOff}% على منتجات مختارة.` : `Up to ${maxOff}% off selected items.`) : ar ? "تابع صفحة العروض لتشوف الجديد." : "Watch the offers page.", cta: ar ? "شوف العروض" : "See offers", href: `/${lang}/offers` },
    { kicker: ar ? "نادي ترقا" : "TERQA rewards", title: ar ? "نقاط على كل طلب" : "Points on every order", text: ar ? "وادعُ صديقك لتربحوا سوا." : "Invite a friend and you both earn.", cta: ar ? "نقاطي" : "My points", href: `/${lang}/points` },
  ];
  const nav = [
    ["home", ar ? "الرئيسية" : "Home", `/${lang}`],
    ["grid", ar ? "التصنيفات" : "Categories", filled.length ? "#categories" : `/${lang}/search`],
    ["tag", ar ? "العروض" : "Offers", `/${lang}/offers`],
    ["star", ar ? "الأكثر مبيعاً" : "Best sellers", best.length ? "#best" : `/${lang}/search`],
    ["spark", ar ? "وصل حديثاً" : "New in", `/${lang}/search?sort=new`],
    ["users", ar ? "من نحن" : "About", `/${lang}/about`],
    ["headset", ar ? "خدمة العملاء" : "Customer service", `/${lang}/contact`],
  ];
  const trust = [
    ["gift", ar ? "استبدال سهل" : "Easy exchange", ar ? "للقطعة غير المستعملة بتغليفها" : "Unused items in original packaging"],
    ["truck", ar ? "توصيل لكل سوريا" : "All of Syria", ar ? "عن طريق شركات الشحن" : "Through shipping companies"],
    ["shield", ar ? "دفع مريح" : "Easy payment", ar ? "عند الاستلام أو شام كاش" : "Cash on delivery or Sham Cash"],
    ["headset", ar ? "منساعدك" : "We help", ar ? "تواصل معنا بأي سؤال" : "Contact us any time"],
  ];

  const card = (p: Product) => {
    const price = getEffectivePrice(p);
      const off = hasActiveDiscount(p) && p.price > 0 ? Math.round(((p.price - price) / p.price) * 100) : 0;
      const fresh = Date.parse(p.created_at ?? "") > newSince;
      return (
        <li key={p.id} className="lx-product-card">
          <div className="lx-media">
            <a href={`/${lang}/product/${p.slug}`} aria-label={productName(p, lang)}>
              {p.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.image_url} alt={productName(p, lang)} loading="lazy" />
              ) : (
                <span className="lx-noimg">✦</span>
              )}
            </a>
            {off > 0 ? <b className="lx-badge sale">{ar ? "خصم" : "-"} {off}%</b> : fresh ? <b className="lx-badge new">{ar ? "جديد" : "New"}</b> : null}
            <FavoriteButton productId={p.id} label={ar ? "المفضلة" : "Favorite"} />
          </div>
          <a href={`/${lang}/product/${p.slug}`}><h3>{productName(p, lang)}</h3></a>
          <CardRating productId={p.id} />
          <p className="lx-price">
            <strong>{formatPrice(price, p.currency, lang)}</strong>
            {off > 0 && <del>{formatPrice(p.price, p.currency, lang)}</del>}
          </p>
          <AddButton ar={ar} disabled={p.stock <= 0} item={{ id: p.id, slug: p.slug, name_ar: p.name_ar, name_en: p.name_en, price, currency: p.currency, image_url: p.image_url, free_shipping: p.free_shipping }} />
        </li>
      );
  };

  return (
    <div className="lx">
      <div className="lx-strip">
        <a href={`/${lang}/offers`} className="lx-strip-offer"><Icon name="gift" />{maxOff > 0 ? (ar ? `خصم حتى ${maxOff}%` : `Up to ${maxOff}% off`) : ar ? "عروض ترقا" : "TERQA offers"}</a>
        <span><Icon name="truck" />{ar ? "توصيل لكل المحافظات" : "Delivery across Syria"}</span>
        <span><Icon name="shield" />{ar ? "الدفع عند الاستلام" : "Cash on delivery"}</span>
        <a href={t.switchHref} lang={ar ? "en" : "ar"}>{t.switchLabel}</a>
      </div>

      <header className="lx-header">
        <a className="lx-logo" href={`/${lang}`} aria-label={t.brand}>
          <StarMark />
          <span><b>TERQA</b><i>ترقا</i></span>
        </a>
        <form className="lx-search" role="search" action={`/${lang}/search`}>
          <input type="search" name="q" placeholder={ar ? "ابحث عن المنتج اللي بدك ياه..." : "Search products..."} aria-label={t.search} />
          <button type="submit" className="lx-gold" aria-label={t.search}><Icon name="search" /></button>
        </form>
        <HeaderCounts lang={lang} />
      </header>

      <nav className="lx-nav" aria-label="main">
        {nav.map(([icon, label, href], i) => (
          <a key={label} href={href} className={i === 0 ? "on" : undefined}><Icon name={icon} />{label}</a>
        ))}
      </nav>

      <main>
        <HeroSlider ar={ar} slides={slides} images={best.map((p) => p.image_url).filter((x): x is string => !!x).slice(0, 3)} />

        {filled.length > 0 && (
          <ul className="lx-cats" id="categories">
            {filled.map((c) => (
              <li key={c.slug}>
                <a href={`/${lang}/category/${c.slug}`}><Icon name={c.slug} /><span>{ar ? c.name_ar : c.name_en}</span></a>
              </li>
            ))}
          </ul>
        )}

        <div className="lx-banners">
          <a className="lx-banner dark" href={`/${lang}/offers`}>
            <strong>{ar ? "عروض حصرية" : "Exclusive offers"}</strong>
            <span>{ar ? "لفترة محدودة" : "For a limited time"}</span>
            {maxOff > 0 && <em>{ar ? `حتى ${maxOff}%` : `${maxOff}%`}</em>}
            <span className="lx-gold">{ar ? "استفد الآن" : "Shop offers"}</span>
          </a>
          <a className="lx-banner light" href={`/${lang}/about`}>
            <strong>{ar ? "هوية سورية" : "Syrian identity"}</strong>
            <span>{ar ? "بمستوى عالمي" : "Global standard"}</span>
            <span className="lx-pill">{ar ? "تعرّف علينا" : "Learn more"}</span>
          </a>
        </div>

        {best.length > 0 && (
          <section className="lx-best" id="best">
            <div className="lx-best-head">
              <h2>{!ranked.length ? (ar ? "وصل حديثاً" : "New in") : ranked.length >= 5 ? (ar ? "🔥 الأكثر مبيعاً" : "🔥 Best sellers") : ar ? "🔥 الأكثر مبيعاً والأحدث" : "🔥 Best sellers & new"}</h2>
              <a className="lx-pill" href={`/${lang}/search`}>{ar ? "مشاهدة الكل ←" : "View all →"}</a>
            </div>
            <ul>
              {best.map(card)}
            </ul>
          </section>
        )}

        {!products.length && <p className="lx-empty">{ar ? "المنتجات قريباً.. تابعونا" : "Products coming soon"}</p>}


        <section className="lx-contact-panel" aria-labelledby="lx-contact-title">
          <div className="lx-contact-copy">
            <span>TERQA · CUSTOMER CARE</span>
            <h2 id="lx-contact-title">{ar ? "نحن هنا لمساعدتك" : "Here whenever you need us"}</h2>
            <p>{ar ? "عندك سؤال عن منتج أو طلب؟ فريق ترقا جاهز لمساعدتك." : "Have a question about a product or an order? TERQA is here to help."}</p>
          </div>
          <div className="lx-contact-actions">
            <a className="lx-gold" href={`/${lang}/contact`}>{ar ? "تواصل مع خدمة العملاء" : "Contact customer service"}</a>
            {contactItems.slice(0, 3).map((item) => (
              <a key={item.key} className="lx-contact-link" href={item.href} target={item.href.startsWith("http") ? "_blank" : undefined} rel={item.href.startsWith("http") ? "noreferrer" : undefined}>{item.label}</a>
            ))}
          </div>
        </section>

        <ul className="lx-trust">
          {trust.map(([icon, title, text]) => (
            <li key={title}><span className="tq-medal"><Icon name={icon} /></span><span><strong>{title}</strong><small>{text}</small></span></li>
          ))}
        </ul>

        <Recommendations lang={lang} />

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

      </main>

      <footer className="lx-footer" id="footer">
        <div className="lx-foot-brand">
          <b>TERQA</b><i>ترقا</i>
          <span className="tq-divider" aria-hidden="true">✦</span>
          <small>{t.footerNote}</small>
        </div>
        <div>
          <strong>{ar ? "روابط سريعة" : "Quick links"}</strong>
          <a href={`/${lang}`}>{ar ? "الرئيسية" : "Home"}</a>
          <a href={filled.length ? "#categories" : `/${lang}/search`}>{ar ? "التصنيفات" : "Categories"}</a>
          <a href={`/${lang}/offers`}>{ar ? "العروض" : "Offers"}</a>
          <a href={`/${lang}/about`}>{ar ? "من نحن" : "About"}</a>
        </div>
        <div>
          <strong>{ar ? "المساعدة" : "Help"}</strong>
          <a href={`/${lang}/contact`}>{ar ? "خدمة العملاء" : "Customer service"}</a>
          <a href={`/${lang}/policies`}>{t.policies.link}</a>
          <a href={`/${lang}/account`}>{ar ? "تتبع طلبي" : "Track my order"}</a>
          <a href={`/${lang}/points`}>{ar ? "نقاطي ودعوة الأصدقاء" : "Points and invites"}</a>
        </div>
        {contactItems.length > 0 && (
          <div>
            <strong>{ar ? "تابعنا" : "Follow us"}</strong>
            {contactItems.map((item) => (
              <a key={item.key} href={item.href} target={item.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer">{item.label}</a>
            ))}
          </div>
        )}
        <Newsletter ar={ar} />
        <p className="lx-copy">© 2026 {t.brand}</p>
      </footer>
    </div>
  );
}
