import HeaderCounts from "@/components/home/HeaderCounts";
import Icon from "@/components/home/Icon";

/** The store header shared by the inner pages. */
export default function SiteHeader({ lang }: { lang: "ar" | "en" }) {
  const locale: "ar" | "en" = lang === "en" ? "en" : "ar";
  const ar = locale === "ar";
  const links = [
    ["home", ar ? "الرئيسية" : "Home", `/${locale}`],
    ["tag", ar ? "العروض" : "Offers", `/${locale}/offers`],
    ["users", ar ? "من نحن" : "About", `/${locale}/about`],
    ["headset", ar ? "خدمة العملاء" : "Customer service", `/${locale}/contact`],
  ];
  return (
    <div className="tq-top">
      <div className="tq-top-row">
        <a className="tq-top-logo" href={`/${locale}`}><b>TERQA</b><i>ترقا</i></a>
        <HeaderCounts lang={locale} />
      </div>
      <form className="tq-top-search" role="search" action={`/${locale}/search`}>
        <input type="search" name="q" aria-label={ar ? "بحث" : "Search"} placeholder={ar ? "ابحث عن المنتج اللي بدك ياه..." : "Search products..."} />
        <button type="submit" aria-label={ar ? "بحث" : "Search"}><Icon name="search" /></button>
      </form>
      <nav aria-label="main">
        {links.map(([icon, label, href]) => <a key={href} href={href}><Icon name={icon} />{label}</a>)}
      </nav>
    </div>
  );
}
