"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="tq-lost" dir="rtl" lang="ar">
      <span aria-hidden="true">✦</span>
      <h1>صار خلل بسيط</h1>
      <p>تأكد من الإنترنت وجرّب مرة تانية.</p>
      <button type="button" className="btn btn-gold" onClick={reset}>جرّب مرة تانية</button>
    </main>
  );
}
