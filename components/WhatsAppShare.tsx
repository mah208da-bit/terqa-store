export default function WhatsAppShare({ lang, link }: { lang: string; link: string }) {
  const message =
    lang === "ar"
      ? `سجّل بمتجر ترقا من رابطي، ومنربح نقاط أنا وياك بعد أول طلب بتستلمه: ${link}`
      : `Join TERQA with my link. We both earn points after your first delivered order: ${link}`;
  return (
    <a
      className="btn btn-gold"
      href={`https://wa.me/?text=${encodeURIComponent(message)}`}
      target="_blank"
      rel="noopener noreferrer"
    >
      {lang === "ar" ? "شارك على واتساب" : "Share on WhatsApp"}
    </a>
  );
}
