import type { Bilingual } from "./client";

export type DiscountKind = "percent" | "fixed";
export type ScheduleStatus = "active" | "scheduled" | "ended" | "inactive";
export type OfferStatus = Exclude<ScheduleStatus, "inactive">;
export type MarketingFilters = { page: number; limit: number; q?: string; status?: ScheduleStatus };

export interface Schedule {
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
}

export type BannerLinkType = "product" | "category" | "offers" | "best-sellers" | "custom";
export interface BannerInput extends Schedule {
  title: Bilingual;
  subtitle: Bilingual;
  ctaLabel: Bilingual;
  alt: Bilingual;
  linkType: BannerLinkType;
  linkTarget: string;
  desktopMediaId: string;
  mobileMediaId: string;
}

export interface Banner extends BannerInput {
  id: string;
  sortOrder: number;
  imageDesktopUrl: string;
  imageMobileUrl: string;
  thumbnailUrl: string;
  status: ScheduleStatus;
}

export interface AnnouncementInput extends Schedule {
  text: Bilingual;
  link: string;
}

export interface Announcement extends AnnouncementInput {
  id: string;
  status: ScheduleStatus;
}

export type TargetKind = "products" | "categories" | "brands";
export type OfferTarget = { kind: TargetKind; id: string };
export interface TargetOption extends OfferTarget {
  name: Bilingual;
  slug: string;
}
export interface OfferInput {
  name: Bilingual;
  type: DiscountKind;
  value: number;
  targets: OfferTarget[];
  startsAt: string;
  endsAt: string;
}

export interface Offer extends OfferInput {
  id: string;
  endedAt: string | null;
  status: OfferStatus;
}

export interface OfferPreviewRow {
  variantId: string;
  productId: string;
  name: Bilingual;
  label: Bilingual;
  oldPrice: number;
  newPrice: number;
}

export interface PromoInput extends Schedule {
  code: string;
  description: Bilingual;
  type: DiscountKind;
  value: number;
  minSubtotal: number | null;
  maxDiscount: number | null;
  usageLimit: number | null;
  perUserLimit: number | null;
}

export interface Promo extends PromoInput {
  id: string;
  usedCount: number;
  status: ScheduleStatus;
}

export interface PromoRedemption {
  orderNumber: string;
  placedAt: string;
  discount: number;
}
