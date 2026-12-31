# Upping admin HTTP contract

Paths are relative to `/api/admin/v1` unless an absolute path is shown. The dashboard uses same-origin HTTPS, JSON bodies (except multipart uploads), and JSON responses except for CSV, binary resources and 204. Phase 2 added storefront transactions and retained the Phase 1b admin operations.

## Phase 3 changes

All admin groups are live by default. The generated schemas in src/lib/admin.generated.ts come from openapi/admin.json. Local TypeScript declarations below narrow string enums and describe client projections. Login sends the optional challenge in X-Turnstile-Token. Next overwrites X-Upping-Proxy-Secret server-side. Staff credentials stay in the HttpOnly session cookie.

1. POST /orders/{orderNumber}/status handles all transitions. Repeated or illegal transitions return 422 INVALID_ACTION. Refund restock defaults to false. Cancellation restores stock and releases promo usage, retaining the snapshot. Early collection survives delivery.
2. GET /orders/{orderNumber}/invoice returns {store, order} for both client print layouts. No PDF response.
3. Owner, Admin, SalesManager and Warehouse see full order contact. Warehouse can ship and deliver only. Warehouse and ContentEditor receive 403 on the directory and customer export. Directory contact columns and phone search require customers.contact. Order CSV never includes contact columns.
4. lastOrder is an empty string for customers with no orders. Directory address is default or most recent. Guest orders stay separate. Spending sums collected payments. Exports ignore pagination and protect formula prefixes including CR and LF.
5. PATCH /reviews/status always takes an IDs array. Approval means published. The body uses its original language. Newsletter unsubscribe is a POST.
6. Staff creation sends name, email and role. The backend emails a setup code to the new staff member. Owner sends a bodyless reset request, invalidating sessions immediately. Only an active recipient can complete it. Codes last five minutes, allow five attempts and have a minute resend cooldown. A new code replaces the old one. Wrong, expired and consumed codes share 422 VALIDATION_ERROR. Completion is public with Origin or Referer, limited to ten requests per IP per 15 minutes (429). Success returns 204 and requires sign-in. Reactivation is supported.
7. DashboardSummary adds salesByChannel and ordersByStatus. Channel totals are for today. Role-filtered sales span 14 Cairo placement dates, excluding cancelled orders and counting collected payments. Status counts cover all orders. Top products use delivered units and low stock uses the active catalog.
8. Audit list rows carry JSON snapshots directly, with inclusive Cairo dates and no credentials or note contents. Settings include bilingual identity, address, social links and tax-inclusive VAT. Quotes use current values. Historical orders retain totals.
9. Inventory uses product filters, detail batches and movements. No separate stock or expiring-batch list.

## Catalog and shared conventions

1. **Routing.** NEXT_PUBLIC_MOCK_AREAS selects optional local groups. Mock and live writes do not synchronize.
2. **Auth.** Login returns `StaffUser` and sets the eight-hour `__Host-upping-staff` cookie with Secure, HttpOnly, Path=/ and SameSite=Lax. No bearer token is returned. GET /auth/me supplies authoritative permissions, including for mock requests. Login is limited to ten requests per IP per 15 minutes. Logout clears the cookie. Changing password refreshes this session and revokes others. Unsafe requests must preserve the dashboard Origin or Referer. The backend trusts the forwarded host and protocol from a trusted proxy or an exact allowed development origin.
3. **Permissions.** Live ContentEditor receives catalog.write and content.write only. SalesManager also receives orders.ship and customers.contact compared with the demo. Warehouse can read products and adjust inventory. Taxonomy requires catalog.write. Media reads require catalog.write or content.write and writes require content.write.
4. **Paging.** The default admin limit is 24, capped at 100, with page clamping and at least one page. Movements, preview and promo usage default to 10.
5. **Products.** IDs and row versions are opaque GUID strings. PATCH sends the complete editable form with the last rowVersion, bilingual SEO fields and variant IDs. New variants omit id. Removed variants retire. Images use mediaId and explicit zero-based sortOrder. The server resolves URLs. Archive and bulk return 204. Duplicate returns an inactive product with unique SKUs and slug, cleared barcodes and zero stock.
6. **Inventory.** An adjustment returns a movement with the resulting onHand. It changes the product rowVersion, as do stock-changing orders. The adjustment request itself takes no version. Ledger reads show adjustments and returns. A stale edit can return 409 without fields. Stock underflow identifies the variant in fields.variantId.
7. **Categories and brands.** Both return bilingual names, slug, optional image (empty mediaId and thumbnailUrl when absent), productCount, sortOrder and isActive. POST creates, PATCH replaces the form and PATCH /reorder accepts id and direction.
8. **Media.** POST one multipart file named file. JPEG, PNG or WebP must match the extension, be at most 5 MiB and at most 25 million pixels. Uploaded files and thumbnails are WebP. Admin URLs are private. Store media requires a visible reference. Seed paths can be /api/store/v1/assets/{name}.webp. A deletion conflict may include fields.usedIn as a JSON-encoded string of MediaAsset references.
9. **Banners and announcements.** Send desktopMediaId and mobileMediaId. Responses resolve both URLs. Product and category linkTarget values are slugs (the standalone mock uses IDs). Use best-sellers on the wire. Reorder returns 204. Scheduled content uses inclusive starts and exclusive ends.
10. **Prices and offers.** Product detail preserves base and configured sale amounts. GET /api/store/v1/products/{slug} returns effective prices by variant ID. Admin lists use effective ranges. Pricing uses the lowest of base, eligible sale and independent offer candidates, rounded to two decimals with midpoints away from zero. Preview is a read-only paged POST at the later of now and the proposed start. It includes existing campaigns. Targets use products, categories or brands and GUID IDs. Ending returns the updated offer and editing an ended offer yields 409.
11. **Promo codes.** Full PATCH includes isActive. Codes are uppercase, up to 64 characters. Redemptions come from placed orders and usage is paged. Promo discounts apply at checkout after variant pricing.
12. **Cache.** The dashboard settings button is live by default. The backend separately queues automatic invalidations and implements POST /cache/revalidate with refreshedAt on success or 503 for an unavailable receiver.
13. **Errors.** Live validation values are English strings and may use parent or dotted paths. Mock values can be translation keys. See the mappings and additional statuses below.

## Operations (68 typed client functions)

| Client function | Method and path | Query | Request body | Success status and response |
|---|---|---|---|---|
| `getStaffProfile` | `GET /auth/profile` | — | — | `200 StaffProfile` |
| `updateStaffProfile` | `PATCH /auth/profile` | — | `StaffProfileInput` | `200 StaffProfile` |
| `login` | `POST /auth/login` | — | `LoginInput` | `200 StaffUser` |
| `getMe` | `GET /auth/me` | — | — | `200 StaffUser` |
| `logout` | `POST /auth/logout` | — | `{}` | `204` |
| `changePassword` | `POST /auth/change-password` | — | `PasswordInput` | `204` |
| `getDashboardSummary` | `GET /dashboard/summary` | — | — | `200 DashboardSummary` |
| `listProducts` | `GET /products` | `ProductFilters` | — | `200 Page<ProductRow>` |
| `getStoreProduct` | `GET /api/store/v1/products/{slug}` | — | — | `200 StoreProductPrices` (subset of storefront product) |
| `getProduct` | `GET /products/{id}` | — | — | `200 ProductDetail` |
| `createProduct` | `POST /products` | — | `ProductInput` | `201 ProductDetail` |
| `updateProduct` | `PATCH /products/{id}` | — | `ProductInput & {rowVersion:string}` | `200 ProductDetail` |
| `duplicateProduct` | `POST /products/{id}/duplicate` | — | `{}` | `201 ProductDetail` |
| `archiveProduct` | `POST /products/{id}/archive` | — | `{}` | `ArchiveResult` |
| `bulkUpdateProducts` | `PATCH /products/bulk` | — | `BulkProductAction` | `ArchiveResult` or `204` |
| `listCategories` | `GET /categories` | `PageSearch` | — | `200 Page<TaxonomyRow>` |
| `saveCategory` | `POST /categories, PATCH /categories/{id}` | — | `TaxonomyInput` | `201 / 200 TaxonomyRow` |
| `reorderCategory` | `PATCH /categories/reorder` | — | `Reorder` | `204` |
| `listBrands` | `GET /brands` | `PageSearch` | — | `200 Page<TaxonomyRow>` |
| `saveBrand` | `POST /brands, PATCH /brands/{id}` | — | `TaxonomyInput` | `201 / 200 TaxonomyRow` |
| `reorderBrand` | `PATCH /brands/reorder` | — | `Reorder` | `204` |
| `listMedia` | `GET /media` | `PageSearch` | — | `200 Page<MediaAsset>` |
| `uploadMedia` | `POST /media` | — | `multipart/form-data with one file field named file` | `201 MediaAsset` |
| `updateMediaAlt` | `PATCH /media/{id}` | — | `{alt:Bilingual}` | `200 MediaAsset` |
| `deleteMedia` | `DELETE /media/{id}` | — | — | `204` |
| `adjustStock` | `POST /inventory/adjustments` | — | `StockAdjustment` | `201 StockMovement` |
| `listStockMovements` | `GET /inventory/movements` | `variantId, page, limit=10` | — | `200 Page<StockMovement>` |
| `listBanners` | `GET /banners` | `MarketingFilters` | — | `200 Page<Banner>` |
| `getBanner` | `GET /banners/{id}` | — | — | `200 Banner` |
| `saveBanner` | `POST /banners, PATCH /banners/{id}` | — | `BannerInput` | `201 / 200 Banner` |
| `reorderBanner` | `PATCH /banners/reorder` | — | `Reorder` | `204` |
| `deleteBanner` | `DELETE /banners/{id}` | — | — | `204` |
| `listAnnouncements` | `GET /announcements` | `MarketingFilters` | — | `200 Page<Announcement>` |
| `saveAnnouncement` | `POST /announcements, PATCH /announcements/{id}` | — | `AnnouncementInput` | `201 / 200 Announcement` |
| `deleteAnnouncement` | `DELETE /announcements/{id}` | — | — | `204` |
| `listOffers` | `GET /offers` | `MarketingFilters` | — | `200 Page<Offer>` |
| `getOffer` | `GET /offers/{id}` | — | — | `200 Offer` |
| `saveOffer` | `POST /offers, PATCH /offers/{id}` | — | `OfferInput` | `201 / 200 Offer` |
| `endOffer` | `POST /offers/{id}/end` | — | `{}` | `200 Offer` |
| `previewOffer` | `POST /offers/preview` | `page, limit=10` | `OfferInput` | `200 Page<OfferPreviewRow>` |
| `listOfferTargets` | `GET /offers/targets` | `kind:TargetKind, page, limit, q?, ids? (comma-separated)` | — | `200 Page<TargetOption>` |
| `listPromos` | `GET /promo-codes` | `MarketingFilters` | — | `200 Page<Promo>` |
| `savePromo` | `POST /promo-codes, PATCH /promo-codes/{id}` | — | `PromoInput` | `201 / 200 Promo` |
| `listPromoRedemptions` | `GET /promo-codes/{id}/usage` | `page, limit=10` | — | `200 Page<PromoRedemption>` |
| `listOrders` | `GET /orders` | `Filters` | — | `200 Page<OrderRow> & {counts:Record<OrderStatus,number>}` |
| `getInvoice` | `GET /orders/{orderNumber}/invoice` | — | — | `200 {store:StoreIdentity,order:Order}` |
| `getOrder` | `GET /orders/{orderNumber}` | — | — | `200 Order` |
| `getNewOrderCount` | `GET /orders/new-count` | — | — | `200 {count:number}` |
| `changeOrderStatus` | `POST /orders/{orderNumber}/status` | — | `StatusChange` | `200 Order` |
| `saveOrderNote` | `PATCH /orders/{orderNumber}/note` | — | `{note:string}` | `200 Order` |
| `collectOrderPayment` | `POST /orders/{orderNumber}/collect` | — | `{}` | `200 Order` |
| `exportOrders` | `GET /orders/export` | `Filters except page and limit` | — | `200 CSV` |
| `listCustomers` | `GET /customers` | `PageSearch` | — | `200 Page<Customer>` |
| `getCustomer` | `GET /customers/{id}` | — | — | `200 Customer & {orders:Pick<Order,"orderNumber" \| "status" \| "total">[]}` |
| `exportCustomers` | `GET /customers/export` | `q?` | — | `200 CSV` |
| `listReviews` | `GET /reviews` | `page, limit, status?:Review["status"]` | — | `200 Page<Review>` |
| `moderateReviews` | `PATCH /reviews/status` | — | `{ids:string[],status:"published" \| "hidden"}` | `204` |
| `listSubscribers` | `GET /newsletter` | `PageSearch` | — | `200 Page<Subscriber>` |
| `unsubscribe` | `POST /newsletter/{id}/unsubscribe` | — | `{}` | `204` |
| `exportSubscribers` | `GET /newsletter/export` | `q?` | — | `200 CSV` |
| `getSettings` | `GET /settings` | — | — | `200 StoreSettings` |
| `getStoreIdentity` | `GET /settings/identity` | — | — | `200 StoreIdentity` |
| `saveSettings` | `PATCH /settings` | — | `StoreSettings` | `200 StoreSettings` |
| `refreshStorefront` | `POST /cache/revalidate` | — | `{}` | `200 {refreshedAt:string}` |
| `listStaff` | `GET /staff` | `PageSearch` | — | `200 Page<StaffRecord>` |
| `createStaff` | `POST /staff` | — | `StaffInput` | `201 StaffRecord` |
| `changeStaffRole` | `PATCH /staff/{id}/role` | — | `{role:Role}` | `200 StaffRecord` |
| `deactivateStaff` | `POST /staff/{id}/deactivate` | — | `{}` | `200 StaffRecord` |
| `reactivateStaff` | `POST /staff/{id}/reactivate` | — | `{}` | `200 StaffRecord` |
| `resetStaffPassword` | `POST /staff/{id}/reset-password` | — | — | `204` |
| `completeStaffReset` | `POST /auth/reset-password` | — | `{email:string,code:string,newPassword:string}` | `204` |
| `getPermissionMatrix` | `GET /staff/permissions` | — | — | `200 Record<Role,Permission[]>` |
| `listAudit` | `GET /audit` | `AuditFilters` | — | `200 Page<AuditEntry>` |

The two additional binary resources returned through uploaded asset URLs are `GET /media/{id}/file` and `GET /media/{id}/thumbnail`. They require media read access and return WebP bytes with private caching. Seed assets may use static URLs.

## Product tools

The bulk PATCH accepts the public BulkChange shape. Its OpenAPI response describes an internal GridMutation. Export and template downloads use authenticated blobs.

| Client | Endpoint | Query | Body | Response |
| --- | --- | --- | --- | --- |
| `downloadFile` | `GET product template, export or report` | Product tools | See DTOs | See OpenAPI |
| `uploadPreview` | `POST /products/{import|update}/preview` | Product tools | See DTOs | See OpenAPI |
| `issues` | `GET /products/import/{sessionId}/issues` | Product tools | See DTOs | See OpenAPI |
| `diff` | `GET /products/update/{sessionId}/diff` | Product tools | See DTOs | See OpenAPI |
| `applySession` | `POST /products/{import|update}/{sessionId}/apply` | Product tools | See DTOs | See OpenAPI |
| `grid` | `GET /products/bulk` | Product tools | See DTOs | See OpenAPI |
| `saveGrid` | `PATCH /products/bulk` | Product tools | See DTOs | See OpenAPI |
| `websiteSettings` | `GET /settings/website-price-list` | Product tools | See DTOs | See OpenAPI |
| `websitePreview` | `POST /settings/website-price-list/preview` | Product tools | See DTOs | See OpenAPI |
| `websiteApply` | `PUT /settings/website-price-list` | Product tools | See DTOs | See OpenAPI |

## Wire conventions

- `PageSearch` is `{page:number,limit:number,q?:string}`. Positive integer page numbers start at 1. Admin defaults to page 1 and limit 24, caps limits at 100, clamps pages and returns at least one page even for empty results. Client wrappers sometimes send a smaller fixed limit as listed.
- `Reorder` is `{id:string,direction:"up"|"down"}`. Reordering a boundary row succeeds without moving it. List search and pagination parameters travel in the query string. For combined create/update operations, POST creates and PATCH replaces the supplied form fields. IDs belong in paths.
- Monetary values are EGP numbers. Schedule and event timestamps are ISO 8601 strings. Date filters are inclusive Cairo calendar dates in YYYY-MM-DD format. Quantities and inventory movements are integers. Percentages use 0–100 units.
- Order status counts apply all filters except the selected status. The new-count endpoint counts placed orders. Transition edges are placed → shipped or cancelled, shipped → out_for_delivery or cancelled, out_for_delivery → delivered, and delivered → refunded. Shipping requires carrier and tracking number, with an optional HTTP(S) tracking URL. Cancellation requires a non-blank note and restores inventory exactly once. Delivery collects outstanding COD. Refund updates payment status. Mutations return the updated order.
- Staff with `orders.manage` or `orders.ship` receive full delivery contact data on the order and its print pages. Customer list and detail require `customers.view`. Phone and address are omitted without `customers.contact`. Restricted customer phone searches and CSV columns follow the same permission. Permission to ship does not grant permission to cancel, refund, collect a payment or edit an internal note.
- Exports ignore pagination. They return `text/csv; charset=utf-8`, attachment filenames orders.csv, customers.csv or newsletter.csv, UTF-8 BOM, CRLF rows and double-quoted cells. Quotes are doubled. Cells beginning with =, +, -, @, tab, CR or LF get an apostrophe prefix. Columns are Order/Customer/Status/Total, Name/Email/[Phone/Address]/Orders/Spent, and Email/Language/Subscribed/Unsubscribed respectively.
- Product edits supply the last read rowVersion. Duplicating or creating returns a new product. Creation accepts image metadata in ProductInput and resolves the image URLs from the selected media ID. The archive and bulk operations have no response body.
- Previewing an offer is a read-only POST. Ending an offer returns its new status. Promo usage returns redemption rows. Cache refresh in mock mode records an ISO timestamp. A live backend must perform the actual storefront invalidation.
- Store identity is readable by order handlers and settings managers. Staff administration and its permission matrix require staff.manage. The mock reserves this permission for Owner. Settings and refresh require settings.manage. Audit reads require audit.view. Changing a role, deactivation, and staff password reset revoke sessions for the affected account. A staff member cannot change their own role or deactivate their own account. The last active Owner cannot be demoted or deactivated.
- Audit filters actor, entity and action are case-insensitive substring matches. Actor accepts staff ID or display name. Entries are newest first. Each changed record has its own before/after projection, including stock changes caused by cancellation. Sensitive values such as passwords, customer contact information, internal-note contents and session cookies are excluded. Missing snapshots are null. A credential or session operation can be recorded without exposing its underlying values.
- The settings defaults are shipping 20, free shipping from 600, quantity cap 3, delivery 2–5 days, VAT 0 in the demo, and WhatsApp 201080693891. VAT is a display setting for tax-inclusive pricing. Historical order totals stay as recorded.

## Errors

All endpoints use `{error:{code:string,message:string,fields?:Record<string,string>}}` on application errors. The HTTP status travels separately. The Axios client normalizes these into `{status,code,message,fields?}`. Network failures have client status 0 and code NETWORK_ERROR. Field keys can be dotted paths such as variants.0.sku. The dashboard maps duplicate slug, SKU, barcode and code errors to their fields, bilingual parent errors to both languages, stock underflow to qtyDelta, and media validation to file. Generic framework and proxy failures can have a different body.

| HTTP status | Code | When |
|---|---|---|
| 401 | INVALID_CREDENTIALS | Login rejected |
| 401 | UNAUTHENTICATED | Missing, expired or revoked session |
| 403 | FORBIDDEN | Missing permission or cross-origin mutation |
| 404 | NOT_FOUND | Missing resource, unsupported operation or disabled mock |
| 409 | CONFLICT | Stale rowVersion, referenced media, ended offer edit, lastOwner or ownAccount guard |
| 409 | OUT_OF_STOCK | Adjustment would make stock negative |
| 409 | DUPLICATE_EMAIL | Staff email already exists |
| 405 | NOT_FOUND | Unsupported HTTP method |
| 413 | VALIDATION_ERROR | Body too large |
| 422 | VALIDATION_ERROR | Schema, unique-value, relationship, media, staff, settings or password validation failure |
| 422 | INVALID_ACTION | Invalid order transition, payment action or review moderation payload |
| 429 | RATE_LIMITED | Login limit exceeded |
| 500 | INTERNAL_ERROR | Unhandled API failure |
| 503 | SERVICE_UNAVAILABLE | Cache refresh, mock test fault or staged identity service unavailable |

Hosted mock identity storage can also return HTTP 503 with `SESSION_STORE_UNAVAILABLE` for missing credentials or a failed store connection, or `SESSION_STORE_BUSY` if conflicting updates exhaust retries. These use the same error envelope.

## DTO definitions

The following TypeScript declarations describe JSON shapes. Optional properties can be omitted. Order totals and purchased item names/prices are snapshots. Contact and image URL fields have the visibility and resolution rules above.

```ts
const skinTypes = ["dry", "oily", "combination", "sensitive"] as const;
interface AuditEntry {
  id: string;
  at: string;
  actor: string;
  actorName: string;
  entity: string;
  entityId: string;
  action: string;
  before: unknown;
  after: unknown;
}
interface AuditFilters {
  page: number;
  limit: number;
  actor?: string;
  entity?: string;
  action?: string;
  from?: string;
  to?: string;
}
type LoginInput = components["schemas"]["LoginInput"] & { turnstile?: string }
interface PasswordInput { currentPassword: string; newPassword: string }
type SkinType = typeof skinTypes[number];
interface StoreProductPrices {
  id: string;
  name: Bilingual;
  variants: { id: string; price: number }[];
}

interface VariantInput {
  id?: string;
  label: Bilingual;
  sku: string;
  barcode: string;
  price: number;
  compareAtPrice: number | null;
  salePrice: number | null;
  saleStartsAt: string | null;
  saleEndsAt: string | null;
  reorderLevel: number;
  isActive: boolean;
  isDefault: boolean;
}
interface ProductImage {
  mediaId: string;
  url: string;
  thumbnailUrl: string;
  alt: Bilingual;
  sortOrder: number;
}
interface ProductInput {
  name: Bilingual;
  tagline: Bilingual;
  description: Bilingual;
  slug: string;
  categoryId: string;
  brandId: string;
  skinTypes: SkinType[];
  maxPerOrder: number;
  isActive: boolean;
  variants: VariantInput[];
  images: ProductImage[];
  ingredients: Bilingual[];
  metaTitle: Bilingual;
  metaDescription: Bilingual;
}
interface ProductDetail extends Omit<ProductInput, "variants"> {
  id: string;
  variants: (VariantInput & { id: string; onHand: number; batches?: StockBatch[] })[];
  archivedAt: string | null;
  createdAt: string;
  rowVersion: string;
}
type ProductStatus = "active" | "inactive" | "archived";
type StockStatus = "in" | "low" | "out";
interface ProductRow {
  sellOnline?: boolean;
  missing?: string[];
  readyToPublish?: boolean;
  id: string;
  slug: string;
  name: Bilingual;
  category: Bilingual;
  brand: Bilingual;
  thumbnailUrl: string;
  priceFrom: number;
  priceTo: number;
  onHand: number;
  stockStatus: StockStatus;
  status: ProductStatus;
  onOffer: boolean;
}
interface ProductFilters {
  sellOnline?: boolean;
  missing?: string;
  page: number;
  limit: number;
  q?: string;
  categoryId?: string;
  brandId?: string;
  status?: ProductStatus;
  stock?: StockStatus;
  onOffer?: boolean;
  sort?: "newest" | "name" | "price_asc" | "price_desc" | "stock_asc";
}
interface ArchiveResult {
  archivedCount: number;
  alreadyArchivedCount: number;
}

type BulkProductAction =
  | { action: "activate" | "archive"; ids: string[] }
  | { action: "category"; ids: string[]; categoryId: string }
  | { action: "discount"; ids: string[]; percent: number };
interface TaxonomyInput {
  name: Bilingual;
  slug: string;
  mediaId: string;
  isActive: boolean;
}
interface TaxonomyRow extends TaxonomyInput {
  id: string;
  sortOrder: number;
  productCount: number;
  thumbnailUrl: string;
}
interface MediaAsset {
  id: string;
  name: string;
  url: string;
  thumbnailUrl: string;
  alt: Bilingual;
  bytes: number;
  usedIn: { id: string; type: "products" | "categories" | "brands" | "banners"; name: Bilingual }[];
}
interface StockBatch { batchNo: string; expiryDate: string; quantityRemaining: number }
interface StockAdjustment { variantId: string; qtyDelta: number; reason: string }
interface StockMovement extends StockAdjustment {
  id: string;
  location: "Main";
  type: "adjustment" | "sale_return";
  occurredAt: string;
  createdBy: string;
  onHand: number;
}
interface Page<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  pages: number;
}
type Bilingual = { en: string; ar: string };
type OrderStatus = "placed" | "shipped" | "out_for_delivery" | "delivered" | "cancelled" | "refunded";
interface DashboardSummary {
  salesByChannel: Record<string, number>;
  ordersByStatus: Record<string, number>;
  salesToday: number;
  ordersToday: number;
  awaitingAction: number;
  lowStockCount: number;
  pendingReviews: number;
  salesSeries: { date: string; sales: number }[];
  topProducts: { id: string; name: Bilingual; unitsSold: number }[];
  lowStock: { id: string; name: Bilingual; onHand: number }[];
  latestOrders: { orderNumber: string; placedAt: string; total: number; status: OrderStatus }[];
}
type DiscountKind = "percent" | "fixed";
type ScheduleStatus = "active" | "scheduled" | "ended" | "inactive";
type OfferStatus = Exclude<ScheduleStatus, "inactive">;
type MarketingFilters = { page: number; limit: number; q?: string; status?: ScheduleStatus };
interface Schedule {
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
}
type BannerLinkType = "product" | "category" | "offers" | "best-sellers" | "custom";
interface BannerInput extends Schedule {
  title: Bilingual;
  subtitle: Bilingual;
  ctaLabel: Bilingual;
  alt: Bilingual;
  linkType: BannerLinkType;
  linkTarget: string;
  desktopMediaId: string;
  mobileMediaId: string;
}
interface Banner extends BannerInput {
  id: string;
  sortOrder: number;
  imageDesktopUrl: string;
  imageMobileUrl: string;
  thumbnailUrl: string;
  status: ScheduleStatus;
}
interface AnnouncementInput extends Schedule {
  text: Bilingual;
  link: string;
}
interface Announcement extends AnnouncementInput {
  id: string;
  status: ScheduleStatus;
}
type TargetKind = "products" | "categories" | "brands";
type OfferTarget = { kind: TargetKind; id: string };
interface TargetOption extends OfferTarget {
  name: Bilingual;
  slug: string;
}
interface OfferInput {
  name: Bilingual;
  type: DiscountKind;
  value: number;
  targets: OfferTarget[];
  startsAt: string;
  endsAt: string;
}
interface Offer extends OfferInput {
  id: string;
  endedAt: string | null;
  status: OfferStatus;
}
interface OfferPreviewRow {
  variantId: string;
  productId: string;
  name: Bilingual;
  label: Bilingual;
  oldPrice: number;
  newPrice: number;
}
interface PromoInput extends Schedule {
  code: string;
  description: Bilingual;
  type: DiscountKind;
  value: number;
  minSubtotal: number | null;
  maxDiscount: number | null;
  usageLimit: number | null;
  perUserLimit: number | null;
}
interface Promo extends PromoInput {
  id: string;
  usedCount: number;
  status: ScheduleStatus;
}
interface PromoRedemption {
  orderNumber: string;
  placedAt: string;
  discount: number;
}
interface Order {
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
type OrderRow = Pick<Order, "orderNumber" | "placedAt" | "contactName" | "total" | "status">;
interface Customer {
  id: string;
  name: string;
  email: string;
  phone?: string;
  address?: string;
  ordersCount: number;
  totalSpent: number;
  lastOrder: string;
}
interface Review {
  id: string;
  product: Bilingual;
  rating: number;
  body: Bilingual;
  authorName: string;
  verifiedBuyer: boolean;
  status: "pending" | "published" | "hidden";
}
interface Subscriber {
  id: string;
  email: string;
  locale: Locale;
  subscribedAt: string;
  unsubscribedAt: string | null;
}
type Filters = {
  q?: string;
  page?: number;
  limit?: number;
  status?: string;
  channel?: string;
  paymentStatus?: string;
  from?: string;
  to?: string;
};
interface StatusChange {
  status: OrderStatus;
  restock?: boolean;
  note?: string;
  carrier?: string;
  trackingNumber?: string;
  trackingUrl?: string;
}
interface StoreIdentity {
  storeName: Bilingual;
  address: Bilingual;
  contactEmail: string;
  contactPhone: string;
}
interface StoreSettings extends StoreIdentity {
  printLogoUrl: string;
  shippingFee: number;
  freeShippingThreshold: number;
  maxQuantity: number;
  deliveryMinDays: number;
  deliveryMaxDays: number;
  vatRate: number;
  whatsAppNumber: string;
  instagram: string;
  facebook: string;
}
interface StaffRecord {
  id: string;
  name: string;
  email: string;
  role: Role;
  active: boolean;
  phone?: string | null;
}
type StaffInput = Omit<components["schemas"]["StaffInput"], "role"> & { role: Role };
type Permission =
  | "dashboard.view" | "orders.manage" | "orders.ship" | "customers.view" | "reviews.manage"
  | "customers.contact" | "catalog.write" | "inventory.adjust" | "offers.manage" | "newsletter.manage"
  | "content.write" | "settings.manage" | "staff.manage" | "audit.view";
type Role = "Owner" | "Admin" | "SalesManager" | "ContentEditor" | "Warehouse";
interface StaffUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  permissions: Permission[];
}
type Locale = "ar" | "en";
```



## Product tools DTOs

```ts
type S = components["schemas"];

 interface StaffProfile { name: string; email: string; phone: string | null }

 interface StaffProfileInput { name: string; phone: string | null }

type GridRow = S["GridRow"];

type GridPage = S["GridPage"];

type ImportPreview = S["ImportPreview"];

type UpdatePreview = S["UpdatePreview"];

type Issue = S["ImportIssue"];

type PlanRow = S["UpdatePlanRow"];

type Result = S["ImportResult"];

type WebsiteSettings = S["WebsiteListSettings"];

type WebsitePreview = S["WebsitePreview"];

type GridResult = S["GridEditResult"];

type GridChange = { variantId: string; rowVersion: string; nameAr?: string; nameEn?: string; costPrice?: number; price?: number; tiers?: Record<string, number | null> };

type Filters = { search?: string; category?: string; brand?: string; sellOnline?: boolean; missing?: string; page?: number; limit?: number };
```
