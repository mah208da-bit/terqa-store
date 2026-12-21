import type { Locale } from "@/lib/dictionary";

export function formatPrice(price: number, currency: string, lang: Locale) {
  try {
    return new Intl.NumberFormat(lang === "ar" ? "ar-SY-u-nu-latn" : "en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(price);
  } catch {
    return `${price} ${currency}`;
  }
}
