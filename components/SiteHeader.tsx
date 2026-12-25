import HeaderCounts from "@/components/home/HeaderCounts";
import Icon from "@/components/home/Icon";

/** The store header shared by the inner pages. */
export default function SiteHeader({ lang }: { lang: "ar" | "en" }) {
  const ar = lang === "ar";
  const links = [
    ["home", ar ? "الرئيسية" : "Home", `/${lang}`],
    ["tag", ar ? "العروض" : "Offers", `/${lang}/offers`],
    ["users", ar ? "من نحن" : "About", `/${lang}/about`],
    ["headset", ar ? "خدمة العملاء" : "Customer service", `/${lang}/contact`],
  ];
  return (
    <div className="tq-top">
      <div className="tq-top-row">
        <a className="tq-top-logo" href={`/${lang}`}><b>TERQA</b><i>ترقا</i></a>
        <HeaderCounts lang={lang} />
      </div>
      <form className="tq-top-search" role="search" action={`/${lang}/search`}>
        <input type="search" name="q" aria-label={ar ? "بحث" : "Search"} placeholder={ar ? "ابحث عن المنتج اللي بدك ياه..." : "Search products..."} />
        <button type="submit" aria-label={ar ? "بحث" : "Search"}><Icon name="search" /></button>
      </form>
      <nav aria-label="main">
        {links.map(([icon, label, href]) => <a key={href} href={href}><Icon name={icon} />{label}</a>)}
      </nav>
    </div>
  );
}
