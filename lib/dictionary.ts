export const locales = ["ar", "en"] as const;
export type Locale = (typeof locales)[number];

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}

export const dictionary = {
  ar: {
    brand: "ترقا",
    metaTitle: "ترقا | تسوّق كل ما تحتاجه",
    metaDescription:
      "ترقا متجر إلكتروني بهوية سورية ومستوى عالمي. أقسام متنوعة، دفع عند الاستلام، ونقاط ولاء على كل طلب.",
    switchLabel: "English",
    switchHref: "/en",
    nav: ["الأقسام", "وصل حديثاً", "نقاط ترقا", "تواصل معنا"],
    search: "ابحث عن منتج أو قسم",
    cart: "السلة",
    account: "حسابي",
    heroTitle: "من ترقا\nإلى بيتك",
    heroText:
      "منتجات مختارة من أقسام متعددة، بأسعار واضحة وتوصيل إلى باب البيت. ندفع عند الاستلام، وتجمع نقاطاً على كل طلب.",
    heroCta: "تسوّق الآن",
    heroSecondary: "شاهد الأقسام",
    categoriesTitle: "الأقسام",
    categoriesText: "اختر القسم وابدأ التصفح.",
    categories: [
      { slug: "fashion", name: "الأزياء", count: "ملابس وأحذية وحقائب" },
      { slug: "electronics", name: "الإلكترونيات", count: "هواتف وإكسسوارات وطاقة" },
      { slug: "home-kitchen", name: "البيت والمطبخ", count: "أدوات وديكور وتخزين" },
      { slug: "beauty", name: "الجمال والعناية", count: "عطور وعناية بالبشرة والشعر" },
      { slug: "kids", name: "الأطفال", count: "ألعاب وملابس ومستلزمات" },
      { slug: "gifts-food", name: "هدايا ومأكولات", count: "حلويات وتغليف وهدايا" },
    ],
    newTitle: "وصل حديثاً",
    newText: "هذه بطاقات تجريبية. المنتجات الحقيقية تدخل من لوحة الإدارة.",
    sampleName: "منتج تجريبي",
    samplePrice: "السعر",
    addToCart: "أضف إلى السلة",
    perksTitle: "ما يميّز التسوق من ترقا",
    perks: [
      {
        title: "الدفع عند الاستلام",
        text: "افحص طلبك أولاً ثم ادفع للمندوب.",
      },
      {
        title: "نقاط على كل طلب",
        text: "كل عملية شراء تضيف نقاطاً إلى رصيدك، وتستبدلها بخصم.",
      },
      {
        title: "ادعُ صديقاً",
        text: "شارك رابطك، وعندما يشتري صديقك تربحان نقاطاً معاً.",
      },
      {
        title: "مساعد تسوق",
        text: "اسأل بالعربية عن منتج أو مقاس أو هدية، ويقترح عليك ما يناسب.",
      },
    ],
    footerNote: "ترقا. تسوق بهوية سورية.",
  },
  en: {
    brand: "TERQA",
    metaTitle: "TERQA | Shop everything you need",
    metaDescription:
      "TERQA is an online store with a Syrian identity and a global standard. Many categories, cash on delivery, and loyalty points on every order.",
    switchLabel: "العربية",
    switchHref: "/ar",
    nav: ["Categories", "New in", "TERQA points", "Contact"],
    search: "Search for a product or category",
    cart: "Cart",
    account: "Account",
    heroTitle: "From TERQA\nto your door",
    heroText:
      "Curated products across many categories, clear prices, delivered to your home. Pay on delivery and earn points on every order.",
    heroCta: "Shop now",
    heroSecondary: "Browse categories",
    categoriesTitle: "Categories",
    categoriesText: "Pick a category and start browsing.",
    categories: [
      { slug: "fashion", name: "Fashion", count: "Clothing, shoes and bags" },
      { slug: "electronics", name: "Electronics", count: "Phones, accessories and power" },
      { slug: "home-kitchen", name: "Home and kitchen", count: "Tools, decor and storage" },
      { slug: "beauty", name: "Beauty and care", count: "Perfume, skin and hair care" },
      { slug: "kids", name: "Kids", count: "Toys, clothing and essentials" },
      { slug: "gifts-food", name: "Gifts and food", count: "Sweets, wrapping and gifts" },
    ],
    newTitle: "New in",
    newText: "These are sample cards. Real products come from the admin panel.",
    sampleName: "Sample product",
    samplePrice: "Price",
    addToCart: "Add to cart",
    perksTitle: "Why shop at TERQA",
    perks: [
      {
        title: "Cash on delivery",
        text: "Check your order first, then pay the courier.",
      },
      {
        title: "Points on every order",
        text: "Each purchase adds points to your balance. Redeem them for a discount.",
      },
      {
        title: "Invite a friend",
        text: "Share your link. When your friend buys, you both earn points.",
      },
      {
        title: "Shopping assistant",
        text: "Ask about a product, a size or a gift, and get suggestions that fit.",
      },
    ],
    footerNote: "TERQA. Shop with a Syrian identity.",
  },
} as const;
