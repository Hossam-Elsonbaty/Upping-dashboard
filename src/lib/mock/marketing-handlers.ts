import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import type { Bilingual } from "@/lib/api/client";
import type { OfferInput, OfferPreviewRow, TargetKind, TargetOption } from "@/lib/api/marketing-types";
import { normalizeSearch } from "@/lib/catalog-validation";
import { announcementSchema, bannerSchema, offerSchema, promoSchema, scheduleStatus } from "@/lib/marketing-validation";
import { hasPermission, type StaffUser } from "@/lib/permissions";
import type { z } from "zod";
import { db, isOnSale, paginate } from "./catalog-store";
import { forbidden, notFound, problem } from "./http";
import { marketing, matchTargets, offerStatus, previewVariantPrice } from "./marketing-store";

type Area = "banners" | "announcements" | "offers" | "promo-codes";
type BannerRecord = typeof marketing.banners[number];
type PromoRecord = typeof marketing.promos[number];

const ok = <T>(data: T, created = false) => NextResponse.json(data, { status: created ? 201 : 200 });
const empty = () => new NextResponse(null, { status: 204 });
const invalid = (fields: Record<string, string>) => problem(422, "VALIDATION_ERROR", "Check the submitted fields", fields);
const invalidSchema = (error: z.ZodError) => invalid(Object.fromEntries(error.issues.map(({ path, message }) => [path.join("."), message])));

function bannerRow(banner: BannerRecord) {
  const desktop = db.media.find((asset) => asset.id === banner.desktopMediaId);
  const mobile = db.media.find((asset) => asset.id === banner.mobileMediaId);
  return {
    ...banner,
    imageDesktopUrl: desktop?.url ?? "", imageMobileUrl: mobile?.url ?? "", thumbnailUrl: desktop?.thumbnailUrl ?? "",
    status: scheduleStatus(banner),
  };
}

function promoRow({ redemptions, ...promo }: PromoRecord) {
  return { ...promo, usedCount: redemptions.length, status: scheduleStatus(promo) };
}

function filter<T extends { status: string }>(items: T[], params: URLSearchParams, labels: (row: T) => (Bilingual | string)[]) {
  const status = params.get("status");
  const q = normalizeSearch(params.get("q") ?? "");
  return ok(paginate(items.filter((row) => (!status || row.status === status) && (!q || labels(row)
    .flatMap((label) => typeof label === "string" ? [label] : [label.en, label.ar])
    .some((label) => normalizeSearch(label).includes(q)))), params));
}

function remove<T extends { id: string }>(records: T[], id: string) {
  const index = records.findIndex((item) => item.id === id);
  if (index === -1) return false;
  records.splice(index, 1);
  return true;
}

function store<T extends { id: string }>(records: T[], record: T) {
  const index = records.findIndex((item) => item.id === record.id);
  if (index < 0) records.unshift(record);
  else records[index] = record;
}

async function read(request: NextRequest) {
  return request.json().catch(() => null);
}

async function banners(request: NextRequest, id?: string) {
  const rows = marketing.banners;
  const { method } = request;
  const ordered = () => [...rows].sort((a, b) => a.sortOrder - b.sortOrder);
  if (method === "GET" && !id) return filter(ordered().map(bannerRow), request.nextUrl.searchParams, (item) => [item.title]);
  if (method === "PATCH" && id === "reorder") {
    const input = await read(request);
    const sorted = ordered();
    const index = sorted.findIndex((item) => item.id === input?.id);
    if (index < 0) return notFound();
    if (input.direction !== "up" && input.direction !== "down") return invalid({ direction: "required" });
    const neighbor = sorted[index + (input.direction === "up" ? -1 : 1)];
    if (neighbor) [sorted[index].sortOrder, neighbor.sortOrder] = [neighbor.sortOrder, sorted[index].sortOrder];
    return empty();
  }

  if (method === "DELETE" && id) {
    if (!remove(rows, id)) return notFound();
    ordered().forEach((row, index) => { row.sortOrder = index; });
    return empty();
  }
  if (method === "GET") {
    const row = rows.find((item) => item.id === id);
    return row ? ok(bannerRow(row)) : notFound();
  }
  if ((id && method === "PATCH") || (!id && method === "POST")) {
    const parsed = bannerSchema.safeParse(await read(request));
    if (!parsed.success) return invalidSchema(parsed.error);
    const input = parsed.data;
    const previous = rows.find((item) => item.id === id);
    if (id && !previous) return notFound();
    for (const field of ["desktopMediaId", "mobileMediaId"] as const) {
      if (!db.media.some((asset) => asset.id === input[field])) return invalid({ [field]: "missingMedia" });
    }
    if (input.linkType === "product" && !db.products.some((item) => item.id === input.linkTarget)) return invalid({ linkTarget: "targetRequired" });
    if (input.linkType === "category" && !db.taxonomy.categories.some((item) => item.id === input.linkTarget)) return invalid({ linkTarget: "targetRequired" });
    const saved = { ...input, id: id ?? randomUUID(), sortOrder: previous?.sortOrder ?? rows.length };
    store(rows, saved);
    return ok(bannerRow(saved), !id);
  }
  return notFound();
}

async function announcements(request: NextRequest, id?: string) {
  const rows = marketing.announcements;
  const { method } = request;
  if (method === "GET" && !id) return filter(rows.map((item) => ({ ...item, status: scheduleStatus(item) })), request.nextUrl.searchParams, (item) => [item.text]);
  if (method === "DELETE" && id) return remove(rows, id) ? empty() : notFound();
  if ((id && method === "PATCH") || (!id && method === "POST")) {
    const parsed = announcementSchema.safeParse(await read(request));
    if (!parsed.success) return invalidSchema(parsed.error);
    if (id && !rows.some((item) => item.id === id)) return notFound();
    const saved = { ...parsed.data, id: id ?? randomUUID() };
    store(rows, saved);
    return ok({ ...saved, status: scheduleStatus(saved) }, !id);
  }
  return notFound();
}

function targetOptions(kind: TargetKind, includeInactive = false): TargetOption[] {
  const rows = kind === "products" ? db.products.filter((item) => !item.archivedAt || includeInactive) : db.taxonomy[kind];
  return rows.filter((item) => includeInactive || item.isActive).map(({ id, name, slug }) => ({ kind, id, name, slug }));
}

function calculateOfferPreview(input: OfferInput): OfferPreviewRow[] {
  const start = Date.parse(input.startsAt);
  return db.products.filter((product) => product.isActive && !product.archivedAt && matchTargets(product, input.targets)).flatMap((product) =>
    product.variants.filter((variant) => variant.isActive).flatMap((variant) => {
      const baseline = isOnSale(variant, start) ? variant.salePrice! : variant.price;
      const { oldPrice, newPrice } = previewVariantPrice(variant.price, baseline, input);
      return oldPrice === newPrice ? [] : [{ variantId: variant.id, productId: product.id, name: product.name, label: variant.label, oldPrice, newPrice }];
    }));
}

async function offers(request: NextRequest, id?: string, action?: string) {
  const rows = marketing.offers;
  const params = request.nextUrl.searchParams;
  const { method } = request;
  if (method === "GET" && !id) return filter(rows.map((item) => ({ ...item, status: offerStatus(item) })), params, (item) => [item.name]);
  if (method === "GET" && id === "targets") {
    const kind = params.get("kind");
    if (kind !== "products" && kind !== "categories" && kind !== "brands") return invalid({ kind: "required" });
    const search = normalizeSearch(params.get("q") ?? "");
    const ids = params.get("ids")?.split(",") ?? [];
    const results = targetOptions(kind, ids.length > 0).filter((item) => (ids.length ? ids.includes(item.id) : true) &&
      [item.name.en, item.name.ar, item.slug].some((name) => normalizeSearch(name).includes(search)));
    return ok(paginate(results, params));
  }

  if (method === "POST" && id && action === "end") {
    const record = rows.find((offer) => offer.id === id);
    if (!record) return notFound();
    if (offerStatus(record) !== "ended") record.endedAt = new Date().toISOString();
    return ok({ ...record, status: offerStatus(record) });
  }
  if (method === "GET" && id) {
    const record = rows.find((offer) => offer.id === id);
    return record ? ok({ ...record, status: offerStatus(record) }) : notFound();
  }
  if ((method === "POST" && (!id || id === "preview")) || (method === "PATCH" && id)) {
    const parsed = offerSchema.safeParse(await read(request));
    if (!parsed.success) return invalidSchema(parsed.error);
    const input = parsed.data;
    if (input.targets.some(({ kind, id }) => !targetOptions(kind, true).some((option) => option.id === id))) return invalid({ targets: "targetRequired" });
    if (id === "preview") return ok(paginate(calculateOfferPreview(input), params));
    const previous = rows.find((offer) => offer.id === id);
    if (id && !previous) return notFound();
    if (previous && offerStatus(previous) === "ended") return problem(409, "CONFLICT", "Ended offers cannot be edited", { endsAt: "endedOffer" });
    const saved = { ...input, id: id ?? randomUUID(), endedAt: null };
    store(rows, saved);
    return ok({ ...saved, status: offerStatus(saved) }, !id);
  }
  return notFound();
}

async function promoCodes(request: NextRequest, id?: string, action?: string) {
  const rows = marketing.promos;
  const { method } = request;
  const params = request.nextUrl.searchParams;
  if (method === "GET" && !id) return filter(rows.map(promoRow), params, (item) => [item.code, item.description]);
  if (method === "GET" && action === "usage") {
    const record = rows.find((promo) => promo.id === id);
    return record ? ok(paginate(record.redemptions, params)) : notFound();
  }
  if ((id && method === "PATCH") || (!id && method === "POST")) {
    const parsed = promoSchema.safeParse(await read(request));
    if (!parsed.success) return invalidSchema(parsed.error);
    const input = parsed.data;
    const previous = rows.find((promo) => promo.id === id);
    if (id && !previous) return notFound();
    if (rows.some((item) => item.id !== id && item.code === input.code)) return invalid({ code: "duplicateValue" });
    if (input.usageLimit !== null && input.usageLimit < (previous?.redemptions.length ?? 0)) return invalid({ usageLimit: "belowUsage" });
    const saved = { ...input, id: id ?? randomUUID(), redemptions: previous?.redemptions ?? [] };
    store(rows, saved);
    return ok(promoRow(saved), !id);
  }
  return notFound();
}

export function handleMarketing(request: NextRequest, user: StaffUser, module: Area, id?: string, action?: string) {
  const permission = module === "offers" || module === "promo-codes" ? "offers.manage" : "content.write";
  if (!hasPermission(user, [permission])) return forbidden();
  switch (module) {
    case "banners": return banners(request, id);
    case "announcements": return announcements(request, id);
    case "offers": return offers(request, id, action);
    case "promo-codes": return promoCodes(request, id, action);
  }
}
