export function couponError(message: string, ar: boolean) {
  const map: Record<string, [string, string]> = {
    coupon_expired: ["انتهت مدة هالكود.", "This code has expired."],
    coupon_currency: ["هالكود للطلبات بالدولار بس.", "This code is for USD orders only."],
    coupon_min_total: ["قيمة الطلب أقل من الحد المطلوب للكود.", "Order total is below this code's minimum."],
    coupon_first_order: ["هالكود لأول طلب بس.", "This code is for your first order only."],
    coupon_used: ["هالكود مستعمل أو خلصت مرات استخدامه.", "This code has already been used."],
    coupon_invalid: ["الكود مو صحيح.", "Invalid code."],
  };
  const hit = Object.keys(map).find((k) => message.includes(k));
  return hit ? map[hit][ar ? 0 : 1] : null;
}
