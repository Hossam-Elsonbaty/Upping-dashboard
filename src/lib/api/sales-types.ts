import type { OrderStatus } from "./dashboard";
import type { Bilingual } from "./client";
import type { Locale } from "../i18n";
export interface Order {
  orderNumber: string;
  placedAt: string;
  status: OrderStatus;
  locale: Locale;
  channel: "online" | "pos";
  customerId: string;
  contactName: string;
  contactPhone?: string;
  shippingAddress?: string;
  notes: string;
  internalNote: string;
  items: {
    productId: string;
    variantId: string;
    name: Bilingual;
    label: Bilingual;
    image: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }[];
  paymentMethod: "cod" | "cash";
  paymentStatus: "pending" | "collected" | "refunded";
  subtotal: number;
  discount: number;
  shipping: number;
  vatAmount: number;
  total: number;
  promoCode: string;
  history: { status: OrderStatus; at: string; by: string; note: string }[];
  carrier: string;
  trackingNumber: string;
  trackingUrl: string;
}
export type OrderRow = Pick<Order, "orderNumber" | "placedAt" | "contactName" | "total" | "status">;
export interface Customer {
  id: string;
  name: string;
  email: string;
  phone?: string;
  address?: string;
  ordersCount: number;
  totalSpent: number;
  lastOrder: string;
}
export interface Review {
  id: string;
  product: Bilingual;
  rating: number;
  body: Bilingual;
  authorName: string;
  verifiedBuyer: boolean;
  status: "pending" | "published" | "hidden";
}
export interface Subscriber {
  id: string;
  email: string;
  locale: Locale;
  subscribedAt: string;
  unsubscribedAt: string | null;
}
export type Filters = {
  q?: string;
  page?: number;
  limit?: number;
  status?: string;
  channel?: string;
  paymentStatus?: string;
  from?: string;
  to?: string;
};
export interface StatusChange {
  status: OrderStatus;
  restock?: boolean;
  note?: string;
  carrier?: string;
  trackingNumber?: string;
  trackingUrl?: string;
}
