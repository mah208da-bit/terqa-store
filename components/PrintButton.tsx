"use client";

export default function PrintButton({ label }: { label: string }) {
  return <button type="button" className="tq-gold tq-print" onClick={() => window.print()}>{label}</button>;
}
