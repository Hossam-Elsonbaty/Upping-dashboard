import type { AnnouncementInput, BannerInput, Offer, OfferInput, PromoInput, PromoRedemption } from "@/lib/api/marketing-types";

const text = (en: string, ar: string) => ({ en, ar });
const day = (offset: number) => new Date(Date.now() + offset * 86400000).toISOString();

type BannerRecord = BannerInput & { id: string; sortOrder: number };
type AnnouncementRecord = AnnouncementInput & { id: string };
type OfferRecord = Omit<Offer, "status">;
type PromoRecord = PromoInput & { id: string; redemptions: PromoRedemption[] };

function seed() {
  const banners: BannerRecord[] = [
    { title: text("A little care goes a long way", "لمسة عناية تصنع الفرق"), subtitle: text("Discover daily essentials for skin and hair.", "اكتشفي أساسيات العناية اليومية بالبشرة والشعر."), desktopMediaId: "5", mobileMediaId: "3", linkType: "category", linkTarget: "Skincare" },
    { title: text("Meet your daily glow", "تألقي بإشراقتك اليومية"), subtitle: text("A fresh edit of our favorite skincare.", "مجموعة مختارة من منتجات العناية المفضلة لدينا."), desktopMediaId: "3", mobileMediaId: "2", linkType: "product", linkTarget: "4" },
    { title: text("Makeup worth keeping", "مكياج يستحق الاقتناء"), subtitle: text("Find the shades you will reach for every day.", "اختاري الدرجات التي تناسب إطلالتك اليومية."), desktopMediaId: "2", mobileMediaId: "1", linkType: "best-sellers", linkTarget: "" },
    { title: text("Weekend beauty offers", "عروض الجمال في عطلة الأسبوع"), subtitle: text("Save on a selection of store favorites.", "وفّري على مجموعة مختارة من المنتجات المفضلة."), desktopMediaId: "4", mobileMediaId: "3", linkType: "offers", linkTarget: "" },
    { title: text("Lip care essentials", "أساسيات العناية بالشفاه"), subtitle: text("A soft finish for every day.", "لمسة ناعمة لكل يوم."), desktopMediaId: "1", mobileMediaId: "2", linkType: "category", linkTarget: "Lips" },
    { title: text("Find your next favorite", "اكتشفي منتجك المفضل القادم"), subtitle: text("Browse the complete Upping collection.", "تصفحي مجموعة أبينغ الكاملة."), desktopMediaId: "2", mobileMediaId: "4", linkType: "custom", linkTarget: "/shop" },
  ].map((banner, index) => ({
    ...(banner as Omit<BannerInput, "ctaLabel" | "alt" | "startsAt" | "endsAt" | "isActive">),
    id: "banner-" + (index + 1), sortOrder: index, alt: banner.title, ctaLabel: text("Shop now", "تسوّقي الآن"),
    startsAt: day(index === 3 || index === 4 ? index : -10),
    endsAt: index === 5 ? day(-2) : day(index + 10), isActive: index !== 4,
  }));

  const announcements: AnnouncementRecord[] = [
    { id: "announcement-1", text: text("Free shipping on orders over EGP 600", "شحن مجاني للطلبات التي تزيد عن 600 ج.م"), link: "/shop", startsAt: null, endsAt: null, isActive: true },
    { id: "announcement-2", text: text("Discover this weekend’s skincare offers", "اكتشفي عروض العناية بالبشرة لهذا الأسبوع"), link: "/offers", startsAt: day(3), endsAt: day(6), isActive: true },
    { id: "announcement-3", text: text("New products have arrived", "وصلت منتجات جديدة"), link: "/shop", startsAt: null, endsAt: null, isActive: false },
  ];

  const offers: OfferRecord[] = [
    { id: "offer-1", name: text("Skincare essentials", "أساسيات العناية بالبشرة"), type: "percent", value: 15, targets: [{ kind: "categories", id: "Skincare" }], startsAt: day(-2), endsAt: day(6), endedAt: null },
    { id: "offer-2", name: text("Weekend lip care", "عروض العناية بالشفاه"), type: "fixed", value: 50, targets: [{ kind: "categories", id: "Lips" }], startsAt: day(4), endsAt: day(7), endedAt: null },
    { id: "offer-3", name: text("Upping Studio edit", "مختارات أبينغ ستوديو"), type: "percent", value: 10, targets: [{ kind: "brands", id: "upping-studio" }], startsAt: day(-15), endsAt: day(-5), endedAt: null },
  ];

  const promos: PromoRecord[] = [
    { id: "promo-1", code: "UPPING10", description: text("10% off with Upping10", "خصم 10٪ مع Upping10"), type: "percent", value: 10, minSubtotal: null, maxDiscount: null, usageLimit: 100, perUserLimit: 1, startsAt: null, endsAt: null, isActive: true,
      redemptions: [{ orderNumber: "UP-48219", placedAt: day(-1), discount: 74 }, { orderNumber: "UP-48214", placedAt: day(-3), discount: 89 }] },
    { id: "promo-2", code: "WEEKEND50", description: text("EGP 50 off weekend orders", "خصم 50 ج.م على طلبات عطلة الأسبوع"), type: "fixed", value: 50, minSubtotal: 600, maxDiscount: null, usageLimit: 30, perUserLimit: 1, startsAt: day(4), endsAt: day(7), isActive: true, redemptions: [] },
  ];

  return { banners, announcements, offers, promos };
}

const memory = globalThis as typeof globalThis & { uppingMockMarketing?: ReturnType<typeof seed> };
export const marketing = memory.uppingMockMarketing ??= seed();

export function matchTargets(product: { id: string; categoryId: string; brandId: string }, targets: OfferInput["targets"]) {
  return targets.some(({ kind, id }) => (kind === "products" ? product.id : kind === "categories" ? product.categoryId : product.brandId) === id);
}

export function discountedPrice(price: number, offer: Pick<OfferInput, "type" | "value">) {
  const cents = Math.round(price * 100);
  const hundredths = Math.round(offer.value * 100);
  const discount = offer.type === "fixed" ? hundredths : Math.round(cents * hundredths / 10000);
  return Math.max(0, cents - discount) / 100;
}

export function previewVariantPrice(regularPrice: number, currentPrice: number, offer: Pick<OfferInput, "type" | "value">) {
  return { oldPrice: currentPrice, newPrice: Math.min(currentPrice, discountedPrice(regularPrice, offer)) };
}

export function offerStatus(offer: Pick<OfferRecord, "startsAt" | "endsAt" | "endedAt">, now = Date.now()): Offer["status"] {
  if (offer.endedAt || Date.parse(offer.endsAt) <= now) return "ended";
  return Date.parse(offer.startsAt) > now ? "scheduled" : "active";
}

export function priceWithScheduledOffers(price: number, product: Parameters<typeof matchTargets>[0], now: number) {
  return marketing.offers.reduce((best, offer) => offerStatus(offer, now) === "active" && matchTargets(product, offer.targets)
    ? Math.min(best, discountedPrice(price, offer)) : best, price);
}
