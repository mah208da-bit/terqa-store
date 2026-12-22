"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function OrderStatusSelect({
  orderId,
  value,
  labels,
  savedLabel,
  errorLabel,
  field = "status",
  options = ["pending", "confirmed", "shipped", "in_transit", "delivered", "cancelled"],
}: {
  orderId: string;
  value: string;
  labels: Record<string, string>;
  savedLabel: string;
  errorLabel: string;
  field?: "status" | "payment_status";
  options?: string[];
}) {
  const router = useRouter();
  const [status, setStatus] = useState(value);
  const [msg, setMsg] = useState("");

  async function onChange(next: string) {
    const previous = status;
    setStatus(next);
    setMsg("");
    const { error } = await createClient()
      .from("orders")
      .update({ [field]: next })
      .eq("id", orderId);
    if (error) {
      setStatus(previous);
      setMsg(errorLabel);
    } else {
      setMsg(savedLabel);
      router.refresh();
    }
  }

  return (
    <span className="status-select">
      <select value={status} onChange={(e) => onChange(e.target.value)}>
        {options.map((s) => (
          <option key={s} value={s}>
            {labels[s]}
          </option>
        ))}
      </select>
      {msg && <small role="status">{msg}</small>}
    </span>
  );
}
