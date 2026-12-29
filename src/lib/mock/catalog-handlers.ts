import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import sharp from "sharp";
import type { ProductDetail, ProductInput, StockMovement, TaxonomyRow } from "@/lib/api/catalog-types";
import { adjustmentSchema, bilingualSchema, bulkSchema, imageMaxBytes, normalizeSearch, productSchema, taxonomySchema, validateImage, validImageSignature } from "@/lib/catalog-validation";
import { hasPermission, type StaffUser } from "@/lib/permissions";
import { db, mediaAsset, paginate, productRow, taxonomyRow, type TaxonomyKind } from "./catalog-store";
import { forbidden, notFound, problem } from "./http";
import { sales } from "./sales-store";

const noContent = () => new NextResponse(null, { status: 204 });
const validation = (fields?: Record<string, string>) => problem(422, "VALIDATION_ERROR", "Check the submitted fields", fields);
const conflict = (fields?: Record<string, string>) => problem(409, "CONFLICT", "The change conflicts with existing records", fields);

function validateProduct(input: ProductInput, current?: ProductDetail) {
  const fields: Record<string, string> = {};
  if (db.products.some((item) => item.id !== current?.id && item.slug === input.slug)) fields.slug = "duplicateValue";
  if (!db.taxonomy.categories.some((item) => item.id === input.categoryId)) fields.categoryId = "required";
  if (!db.taxonomy.brands.some((item) => item.id === input.brandId)) fields.brandId = "required";
  if (input.images.some((image) => !db.media.some((item) => item.id === image.mediaId))) fields.images = "missingMedia";
  if (current?.variants.some((variant) => !input.variants.some((value) => value.id === variant.id) &&
    (variant.onHand > 0 || sales.lots.has(variant.id) || db.movements.some((entry) => entry.variantId === variant.id)))) fields.variants = "stockVariant";
  input.variants.forEach((variant, index) => {
    for (const key of ["sku", "barcode"] as const) {
      const value = variant[key].toLowerCase();
      if (value && db.products.some((item) => item.variants.some((existing) => existing.id !== variant.id && existing[key].toLowerCase() === value))) {
        fields[`variants.${index}.${key}`] = "duplicateValue";
      }
    }
    if (variant.id && !current?.variants.some((item) => item.id === variant.id)) fields.variants = "invalidVariant";
  });
  if (new Set(input.variants.flatMap((variant) => variant.id ? [variant.id] : [])).size !== input.variants.filter((variant) => variant.id).length) {
    fields.variants = "invalidVariant";
  }
  return fields;
}

function createDetail(input: ProductInput, previous?: ProductDetail): ProductDetail {
  return {
    ...input,
    id: previous?.id ?? randomUUID(),
    archivedAt: previous?.archivedAt && !input.isActive ? previous.archivedAt : null,
    createdAt: previous?.createdAt ?? new Date().toISOString(),
    rowVersion: String(Number(previous?.rowVersion ?? 0) + 1),
    variants: input.variants.map((variant) => {
      const old = previous?.variants.find((item) => item.id === variant.id);
      return { ...variant, id: old?.id ?? randomUUID(), onHand: old?.onHand ?? 0, batches: old?.batches ?? [] };
    }),
    images: input.images.map((image, sortOrder) => {
      const asset = db.media.find((item) => item.id === image.mediaId)!;
      return { ...image, url: asset.url, thumbnailUrl: asset.thumbnailUrl, sortOrder };
    }),
  };
}

function listProductRows(params: URLSearchParams) {
  const search = normalizeSearch(params.get("q") ?? "");
  const categoryId = params.get("categoryId");
  const brandId = params.get("brandId");
  const status = params.get("status");
  const stock = params.get("stock");
  const onOffer = params.get("onOffer") === "true";
  const sort = params.get("sort");

  const rows = db.products.flatMap((product) => {
    if (categoryId && product.categoryId !== categoryId || brandId && product.brandId !== brandId) return [];
    const row = productRow(product);
    if (status && row.status !== status || stock && row.stockStatus !== stock || onOffer && !row.onOffer) return [];
    const searchable = [row.name.en, row.name.ar, row.brand.en, row.brand.ar, row.category.en, row.category.ar,
      ...product.variants.flatMap(({ sku, barcode }) => [sku, barcode])];
    return search && !searchable.some((value) => normalizeSearch(value).includes(search)) ? [] : [row];
  });

  if (sort === "name") rows.sort((a, b) => a.name.en.localeCompare(b.name.en));
  else if (sort === "price_asc") rows.sort((a, b) => a.priceFrom - b.priceFrom);
  else if (sort === "price_desc") rows.sort((a, b) => b.priceFrom - a.priceFrom);
  else if (sort === "stock_asc") rows.sort((a, b) => a.onHand - b.onHand);
  else rows.reverse();
  return paginate(rows, params);
}

function archive(product: ProductDetail) {
  product.archivedAt = new Date().toISOString();
  product.isActive = false;
  product.rowVersion = String(Number(product.rowVersion) + 1);
}

async function products(request: NextRequest, user: StaffUser, id?: string, action?: string) {
  const method = request.method;
  if (!hasPermission(user, method === "GET" ? ["catalog.write", "inventory.adjust"] : ["catalog.write"])) return forbidden();
  if (!id && method === "GET") return NextResponse.json(listProductRows(request.nextUrl.searchParams));
  if (id === "bulk" && method === "PATCH") {
    const parsed = bulkSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return validation();
    const input = parsed.data;
    if (input.action === "category" && !db.taxonomy.categories.some((item) => item.id === input.categoryId)) return validation({ categoryId: "required" });
    const targets = db.products.filter((item) => input.ids.includes(item.id));
    if (targets.length !== new Set(input.ids).size) return notFound();
    if (input.action === "discount" && targets.some((target) => target.variants.some(({ price }) => price <= 0.01))) return validation({ percent: "saleBelowPrice" });
    let alreadyArchivedCount = 0;
    for (const target of targets) {
      if (input.action === "archive") {
        if (target.archivedAt) { alreadyArchivedCount++; continue; }
        archive(target);
        continue;
      }
      if (input.action === "activate") {
        target.archivedAt = null;
        target.isActive = true;
      }
      if (input.action === "category") target.categoryId = input.categoryId;
      if (input.action === "discount") {
        target.variants.forEach((variant) => {
          const discount = Math.max(0.01, Math.min(variant.price - 0.01, variant.price * (1 - input.percent / 100)));
          Object.assign(variant, { salePrice: Number(discount.toFixed(2)), saleStartsAt: null, saleEndsAt: null });
        });
      }
      target.rowVersion = String(Number(target.rowVersion) + 1);
    }
    return input.action === "archive" ? NextResponse.json({ archivedCount: targets.length - alreadyArchivedCount, alreadyArchivedCount }) : noContent();
  }

  let current = id ? db.products.find((item) => item.id === id) : undefined;
  if (id && !current) return notFound();
  if (current && action === "archive" && method === "POST") {
    const alreadyArchived = !!current.archivedAt;
    if (!alreadyArchived) archive(current);
    return NextResponse.json({ archivedCount: alreadyArchived ? 0 : 1, alreadyArchivedCount: alreadyArchived ? 1 : 0 });
  }

  if (current && action === "duplicate" && method === "POST") {
    let number = 1;
    let slug = current.slug + "-copy";
    const originalVariants = current.variants;
    while (db.products.some((item) => item.slug === slug || item.variants.some(({ sku }) => originalVariants.some((value) => (value.sku + "-COPY" + number).toLowerCase() === sku.toLowerCase())))) {
      number += 1;
      slug = current.slug + "-copy-" + number;
    }
    const copy = createDetail({
      ...current, slug, name: { en: current.name.en + " (copy)", ar: current.name.ar + " (نسخة)" }, isActive: false,
      variants: current.variants.map((variant) => ({ ...variant, id: undefined, barcode: "", sku: variant.sku + "-COPY" + number })),
    });
    db.products.push(copy);
    return NextResponse.json(copy, { status: 201 });
  }

  if (current && method === "GET" && !action) return NextResponse.json(current);
  if (!action && ((!current && method === "POST") || (current && method === "PATCH"))) {
    const body = await request.json().catch(() => null);
    current = id ? db.products.find((item) => item.id === id) : undefined;
    const parsed = productSchema.safeParse(body);
    if (!parsed.success) return validation(Object.fromEntries(parsed.error.issues.map(({ path, message }) => [path.join("."), message])));
    if (current && body.rowVersion !== current.rowVersion) return conflict({ rowVersion: "staleProduct" });
    const fields = validateProduct(parsed.data, current);
    if (Object.keys(fields).length) return validation(fields);
    const detail = createDetail(parsed.data, current);
    if (current) db.products[db.products.indexOf(current)] = detail;
    else db.products.push(detail);
    return NextResponse.json(detail, { status: current ? 200 : 201 });
  }
  return notFound();
}

async function taxonomy(request: NextRequest, user: StaffUser, kind: TaxonomyKind, id?: string) {
  if (!hasPermission(user, request.method === "GET" ? ["catalog.write", "inventory.adjust"] : ["catalog.write"])) return forbidden();
  const rows = db.taxonomy[kind];
  if (!id && request.method === "GET") {
    const search = normalizeSearch(request.nextUrl.searchParams.get("q") ?? "");
    const filtered = rows.filter((item) => !search || [item.name.en, item.name.ar, item.slug].some((value) => normalizeSearch(value).includes(search)));
    return NextResponse.json(paginate(filtered.map((item) => taxonomyRow(item, kind)), request.nextUrl.searchParams));
  }

  if (id === "reorder" && request.method === "PATCH") {
    const input = await request.json().catch(() => null);
    if (!input || !["up", "down"].includes(input.direction)) return validation();
    const index = rows.findIndex((item) => item.id === input.id);
    if (index === -1) return notFound();
    const to = index + (input.direction === "up" ? -1 : 1);
    if (to < 0 || to >= rows.length) return noContent();
    [rows[index], rows[to]] = [rows[to], rows[index]];
    rows[index].sortOrder = index;
    rows[to].sortOrder = to;
    return noContent();
  }

  const old = id ? rows.find((item) => item.id === id) : undefined;
  if (id && !old) return notFound();
  if ((!old && request.method === "POST") || (old && request.method === "PATCH")) {
    const body = await request.json().catch(() => null);
    const parsed = taxonomySchema.safeParse(body);
    if (!parsed.success) return validation(Object.fromEntries(parsed.error.issues.map(({ path, message }) => [path.join("."), message])));
    const input = parsed.data;
    if (rows.some((item) => item.id !== id && item.slug.toLowerCase() === input.slug.toLowerCase())) return validation({ slug: "duplicateValue" });
    if (input.mediaId && !db.media.some((asset) => asset.id === input.mediaId)) return validation({ mediaId: "missingMedia" });
    const saved: TaxonomyRow = { ...input, id: old?.id ?? randomUUID(), sortOrder: old?.sortOrder ?? rows.length, productCount: 0, thumbnailUrl: "" };
    if (old) rows[rows.findIndex((item) => item.id === id)] = saved;
    else rows.push(saved);
    return NextResponse.json(taxonomyRow(saved, kind), { status: old ? 200 : 201 });
  }
  return notFound();
}

async function media(request: NextRequest, user: StaffUser, id?: string, action?: string) {
  if (!hasPermission(user, request.method === "GET" ? ["content.write", "catalog.write", "inventory.adjust"] : ["content.write"])) return forbidden();
  if (!id && request.method === "GET") {
    const q = normalizeSearch(request.nextUrl.searchParams.get("q") ?? "");
    return NextResponse.json(paginate(db.media.filter((asset) => [asset.name, asset.alt.en, asset.alt.ar]
      .some((value) => normalizeSearch(value).includes(q))).map(mediaAsset).reverse(), request.nextUrl.searchParams));
  }
  if (!id && request.method === "POST") {
    if (Number(request.headers.get("content-length")) > imageMaxBytes + 16384) return validation({ file: "imageSize" });
    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File)) return validation({ file: "imageType" });
    const invalid = validateImage(file);
    if (invalid) return validation({ file: invalid });
    const contents = new Uint8Array(await file.arrayBuffer());
    if (!validImageSignature(contents, file.type)) return validation({ file: "imageType" });
    const image = sharp(contents, { limitInputPixels: 40_000_000 }).rotate();
    const prepared = await Promise.all([
      image.clone().resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true }).webp().toBuffer(),
      image.resize({ width: 480, height: 480, fit: "inside", withoutEnlargement: true }).webp().toBuffer(),
    ]).catch(() => null);
    if (!prepared) return validation({ file: "imageType" });
    const newId = randomUUID();
    const base = "/api/admin/v1/media/" + newId;
    const asset = {
      id: newId, url: base + "/file", thumbnailUrl: base + "/thumbnail", name: file.name,
      alt: { en: "", ar: "" }, bytes: file.size, usedIn: [],
      contents: new Uint8Array(prepared[0]), thumbnail: new Uint8Array(prepared[1]),
    };
    db.media.push(asset);
    return NextResponse.json(mediaAsset(asset), { status: 201 });
  }
  const asset = db.media.find((item) => item.id === id);
  if (!asset) return notFound();
  const image = action === "file" ? asset.contents : action === "thumbnail" ? asset.thumbnail : undefined;
  if (image && request.method === "GET") {
    return new NextResponse(image, { headers: { "Content-Type": "image/webp", "Cache-Control": "private, max-age=3600" } });
  }
  if (!action && request.method === "PATCH") {
    const input = await request.json().catch(() => null);
    const parsed = bilingualSchema.safeParse(input?.alt);
    if (!parsed.success) return validation({ alt: "required" });
    asset.alt = parsed.data;
    return NextResponse.json(mediaAsset(asset));
  }
  if (!action && request.method === "DELETE") {
    if (mediaAsset(asset).usedIn.length) return conflict({ media: "mediaUsed" });
    db.media.splice(db.media.indexOf(asset), 1);
    return noContent();
  }
  return notFound();
}

async function inventory(request: NextRequest, user: StaffUser, action?: string) {
  if (!hasPermission(user, ["inventory.adjust"])) return forbidden();
  if (action === "movements" && request.method === "GET") {
    const params = request.nextUrl.searchParams;
    return NextResponse.json(paginate(db.movements.filter((movement) => movement.variantId === params.get("variantId")).reverse(), params));
  }
  if (action !== "adjustments" || request.method !== "POST") return notFound();
  const parsed = adjustmentSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return validation(Object.fromEntries(parsed.error.issues.map(({ path, message }) => [path.join("."), message])));
  const { variantId, qtyDelta, reason } = parsed.data;
  const variant = db.products.flatMap((item) => item.variants).find((item) => item.id === variantId);
  if (!variant) return notFound();
  if (variant.onHand + qtyDelta < 0) return problem(409, "OUT_OF_STOCK", "Adjustment exceeds stock", { qtyDelta: "adjustmentExceeds" });
  if (!Number.isSafeInteger(variant.onHand + qtyDelta)) return validation({ qtyDelta: "wholeNumber" });
  let remaining = -qtyDelta;
  for (const batch of [...(variant.batches ?? [])].sort((a, b) => a.expiryDate.localeCompare(b.expiryDate))) {
    if (remaining <= 0) break;
    const removed = Math.min(remaining, batch.quantityRemaining);
    batch.quantityRemaining -= removed;
    remaining -= removed;
  }
  variant.onHand += qtyDelta;
  const movement: StockMovement = { id: randomUUID(), variantId, qtyDelta, reason, location: "Main", type: "adjustment",
    onHand: variant.onHand, createdBy: user.id, occurredAt: new Date().toISOString() };
  db.movements.push(movement);
  return NextResponse.json(movement, { status: 201 });
}

export function handleCatalog(request: NextRequest, user: StaffUser, [module, id, action]: string[]) {
  switch (module) {
    case "products": return products(request, user, id, action);
    case "categories":
    case "brands": return taxonomy(request, user, module, id);
    case "media": return media(request, user, id, action);
    case "inventory": return inventory(request, user, id);
    default: return notFound();
  }
}
