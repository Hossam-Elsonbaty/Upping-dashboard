import type { OrderStatus } from "./api/dashboard";
export const statuses = [
  "placed",
  "shipped",
  "out_for_delivery",
  "delivered",
  "cancelled",
  "refunded",
] as const;
export const nextStatuses: Record<OrderStatus, readonly OrderStatus[]> = {
  placed: ["shipped", "cancelled"],
  shipped: ["out_for_delivery", "cancelled"],
  out_for_delivery: ["delivered"],
  delivered: ["refunded"],
  cancelled: [],
  refunded: [],
};
export function csv(rows: (string | number)[][]) {
  return (
    "\uFEFF" +
    rows
      .map((row) =>
        row
          .map((value) => {
            const raw = String(value);
            const safe = /^[=+@\-\t\r\n]/.test(raw) ? "'" + raw : raw;
            return '"' + safe.replaceAll('"', '""') + '"';
          })
          .join(","),
      )
      .join("\r\n")
  );
}
export function contactLinks(phone: string, order: string, locale: "en" | "ar") {
  const digits = phone.replace(/\D/g, "").replace(/^00/, "").replace(/^0/, "20");
  const message =
    locale === "ar" ? "مرحباً، نتواصل معك بخصوص طلبك " : "Hello, we are contacting you about order ";
  return {
    call: "tel:+" + digits,
    whatsapp: "https://wa.me/" + digits + "?text=" + encodeURIComponent(message + order),
  };
}
