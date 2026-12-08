# Upping — Backend Brief v2 (.NET + PostgreSQL)

This brief **replaces** the earlier Express/MongoDB brief. You are a senior back-end engineer. Build one API that will serve the whole Upping business: the online store, the e-commerce dashboard, the receipts (POS) app, and later the business-management dashboard (inventory, purchasing, accounting, analytics). A Next.js store front-end already exists and talks to a mock API layer; your API must replace it with minimal front-end changes.

Use the stated defaults and note them in the README instead of stopping to ask. Work only on the phases requested; later phases (section 11) are outlined so you design the schema for them now.

## 1. Architecture

- **Modular monolith:** one ASP.NET Core Web API, one PostgreSQL database, one set of business rules. No microservices.
- **Modules** (folders inside one project): `Identity`, `Catalog`, `Inventory`, `Sales` (online orders and POS sales), `Content` (banners, announcements, settings), `Common`. Later: `Purchasing`, `Accounting`, `Reports`.
- **Three API surfaces on the same core:**
  - `/api/store/v1/*` — public and customer (storefront).
  - `/api/admin/v1/*` — staff (both dashboards), permission protected.
  - `/api/pos/v1/*` — the receipts app (cashier).
- **Central inventory:** the website and the receipts app sell from the **same stock** through the same inventory service, so nothing is oversold. Every stock change is a row in an append-only ledger.
- Keep it simple: no MediatR, no CQRS, no repository layer on top of EF Core (EF already is the unit of work), no AutoMapper. Plain services and thin controllers. Split into more projects only when there is a real reason.

## 2. Stack and rules

- **.NET: the current LTS** (.NET 10 as far as I know; confirm at setup), **ASP.NET Core Web API (controllers)**, **EF Core + Npgsql**, **PostgreSQL 16+**, code-first migrations, snake_case table and column names.
- Allowed libraries (justify any other in the README, and check licenses; avoid libraries that became paid, such as MediatR, AutoMapper and FluentAssertions 8): `FluentValidation`, `Serilog`, `EFCore.NamingConventions`, ASP.NET Core Identity, built-in OpenAPI and rate limiter; tests: `xunit`, `Microsoft.AspNetCore.Mvc.Testing`, `Testcontainers.PostgreSql`, `Shouldly` (or plain xunit asserts).
- Nullable reference types on, warnings as errors, analyzers on, `dotnet format` clean.
- **Never trust the client for prices, totals, stock, or discounts.** Recalculate everything on the server.
- **Money:** `numeric(18,2)` in the database and `decimal` in C#, rounding `MidpointRounding.AwayFromZero` at 2 decimals. The API sends EGP amounts as numbers with 2 decimals (for example `475.00`). The front-end only formats and displays; it never does money arithmetic. Currency is EGP.
- Store all times in UTC (`timestamptz`). Business time zone for reports: `Africa/Cairo`.
- Financial and order records are **never hard-deleted** (products are archived, not deleted).
- Bilingual text uses separate columns (`name_en`, `name_ar`) and is returned to the front-end as `{ "en": "...", "ar": "..." }`.

## 3. API conventions

- JSON, camelCase, IDs as strings (GUID v7 or bigint, your choice; be consistent), ISO 8601 dates.
- Pagination `?page=1&limit=24` (max 48 on store, 100 on admin). Response `{ items, page, limit, total, pages }`.
- Errors (RFC 7807 style): `{ "error": { "code": "OUT_OF_STOCK", "message": "...", "fields": { "email": "INVALID" } } }`. Codes: `VALIDATION_ERROR` 422, `UNAUTHENTICATED` 401, `FORBIDDEN` 403, `NOT_FOUND` 404, `CONFLICT` 409 (`EMAIL_TAKEN`), `OUT_OF_STOCK` 409, `QTY_LIMIT` 422, `PROMO_INVALID` 422 with `reason` (`not_found | expired | min_subtotal | usage_limit | inactive`), `RATE_LIMITED` 429.
- Publish an OpenAPI document per surface. The front-ends generate TypeScript types from it.
- Unsafe methods require `Content-Type: application/json`. Order and sale creation require an `Idempotency-Key` header.

## 4. Data model (PostgreSQL)

All tables have `id`, `created_at`, `updated_at`, and use `xmin` or a row version for optimistic concurrency where edited concurrently.

### Identity
- ASP.NET Core Identity tables (users, roles, claims). One user table; roles: `Customer`, `Owner`, `Admin`, `SalesManager`, `ContentEditor`, `Warehouse`, `Cashier`, later `Accountant`, `PurchasingManager`.
- Permissions are policies (for example `catalog.write`, `orders.manage`, `inventory.adjust`, `pos.sell`) mapped to roles, so the owner can change them later.
- `customer_profiles` (user id, name, phone, locale, newsletter flag), `customer_addresses` (label, full name, phone, governorate, city, street, building, apartment, notes, is_default; max 10), `wishlist_items` (user, product; unique pair).
- `audit_log` (who, when, entity, entity id, action, before/after JSON, ip). Written by an EF `SaveChanges` interceptor for every change to products, prices, stock, orders, promo codes, staff and settings.

### Catalog
- `categories` (slug, name_en/ar, image, sort_order, is_active). Seed: Skin Care, Makeup, Hair Care, Body Care, Fragrance, Lip Care, Bundles & Kits (`bundles-kits`, الباقات والمجموعات).
- `brands` (slug, name, logo, is_active).
- `products` (slug unique, name, tagline, description in en/ar, category, brand, `max_per_order` default 3, `is_active`, `archived_at`, denormalized `rating_average`, `rating_count`, `sales_count`, `price_from`, `discount_percent`, `search_text`).
- `product_variants` — **every product has at least one** (sizes): sku unique, barcode unique nullable, label_en/ar (Arabic units with Latin digits: "50 مل", "120 جم"), `price`, `compare_at_price`, `reorder_level`, `is_default`, `is_active`. A product with one variant shows no size chooser.
- `product_images` (url, alt_en/ar, sort_order), `product_ingredients` (text en/ar, sort_order), `product_skin_types` (`dry | oily | combination | sensitive`).
- `reviews` (product, user, author_name, rating 1–5, title, body, locale, verified_buyer, helpful_count, status `pending | published | hidden`; unique product+user), `review_votes` (unique review+user).
- No colors or shades, and no NEW or Cult Favorite flags.

### Inventory (design now, it is the foundation for purchasing and accounting)
- `locations` (seed one: "Main"). Both channels use it by default.
- `stock_batches` (variant, location, batch_no, `expiry_date`, `unit_cost`, received_at). Cosmetics expire, so batches matter; orders consume the **earliest expiry first (FEFO)**.
- `stock_levels` (variant, location, `on_hand`, check constraint `on_hand >= 0`) and per-batch quantity in `stock_batches.quantity_remaining`.
- `stock_movements` — **append-only ledger**: variant, batch?, location, `qty_delta` (±), `type` (`opening | purchase | sale | sale_return | purchase_return | adjustment | damage | transfer`), `reference_type`, `reference_id`, `unit_cost`, `reason`, `created_by`, `occurred_at`. Never updated or deleted. `stock_levels` is updated in the same transaction as the movement.
- Every stock change goes through one `InventoryService`. Decrement with a conditional update (`WHERE on_hand >= @qty`) inside a transaction; on failure return `OUT_OF_STOCK` naming the item.

### Sales (online orders and POS in one table)
- `sales_orders`: `order_number` (from a PostgreSQL sequence, readable like `UP-48219`; POS receipts like `R-000123`), `channel` (`online | pos`), `customer_user_id?`, guest `contact_name/email/phone`, `status`, `locale`, `notes`, `idempotency_key` (unique), totals (`subtotal`, `discount`, `shipping`, `vat_amount`, `total`), promo snapshot (code, type, value, discount), shipping address snapshot, `delivery_method` (`standard`), `estimated_from/to`, `created_by_staff_id?` (POS cashier), `placed_at`.
- `sales_order_lines` (**snapshot**, never join live prices): variant, product name and size label (en/ar), image, `unit_price`, `compare_at_price`, `quantity`, `line_total`, `unit_cost_at_sale` (filled from the consumed batches, used for profit and later for the cost-of-goods entry).
- `order_status_history` (order, status, at, by, note), `shipments` (order, carrier, tracking number, url) and `shipment_events`.
- `payments` (order, method `cash | cod | card | wallet | instapay`, amount, status `pending | collected | refunded`, collected_at, collected_by). Online orders are `cod` only.
- `promo_codes` (code unique uppercase, type `percent | fixed`, value, min_subtotal, max_discount, starts_at, ends_at, usage_limit, used_count, per_user_limit, is_active, description_en/ar) and `promo_redemptions`. Seed `UPPING10`: percent, 10.
- `idempotency_keys` (key, endpoint, user, response snapshot, expires_at).

### Content
- `banners` — powers the home hero carousel: `title_en/ar`, `subtitle_en/ar`, `cta_label_en/ar`, `link_url`, `image_desktop_url`, `image_mobile_url`, `alt_en/ar`, `sort_order`, `is_active`, `starts_at`, `ends_at`.
- `announcements` (text en/ar, link, is_active, starts_at, ends_at), `newsletter_subscribers` (email unique, locale, source, unsubscribed_at), `settings` (key/value: shipping fee 20.00, free-shipping threshold 600.00, max qty per item 3, delivery window days 2–5, VAT rate, WhatsApp number 201080693891).

### Later phases (do not build now, but do not block them)
- **Purchasing:** `suppliers`, `purchase_orders` and lines, `goods_receipts` and lines (a receipt line creates a `stock_batch` and a `purchase` stock movement), `supplier_invoices`, `supplier_payments`, `purchase_returns`.
- **Accounting:** `accounts` (chart of accounts), `journal_entries` and `journal_lines` (**double entry**: a database check or trigger ensures debits equal credits, posted entries are immutable, corrections are reversing entries), `fiscal_periods`, `tax_rates`, `expenses`. Auto-posting from events: sale (cash or receivable, sales, VAT), cost of goods sold against inventory, goods receipt (inventory against payables), supplier payment.
- **Analytics:** read-only SQL views and queries over the tables above, with a read-only database role.

## 5. Business rules

**Pricing (one function used by quote, order and POS):**
1. Line price = the selected variant's current `price`. `subtotal` = sum of price × quantity.
2. Quantity per line: 1 to `min(max_per_order, available stock)` for the **online** channel. The POS has no cap, only available stock.
3. Promo: one code per order; `percent` = rounded `subtotal × value / 100`, capped by `max_discount`; check active, dates, `min_subtotal`, `usage_limit`, `per_user_limit`.
4. Shipping (online only, from settings): flat **20.00**, **free when the subtotal before discount is at least 600.00**. The POS has no shipping.
5. `total = subtotal − discount + shipping`. Prices include VAT (displayed "taxes included"); store the VAT amount, computed from the configured rate, for later accounting.

**Online orders:**
- Payment is always cash on delivery and delivery is always standard; ignore anything else the client sends.
- Create the order, consume stock (FEFO, with movements and cost), and increment the promo usage in **one transaction**. Same `Idempotency-Key` returns the original order.
- Statuses: `placed → shipped → out_for_delivery → delivered`; `placed | shipped → cancelled` (stock restored with a `sale_return` movement); `delivered → refunded`. Each change writes `order_status_history`. On `delivered`, the COD payment becomes `collected`.
- Guests can check out. Guest tracking needs **order number + phone** and returns a limited view.

**POS sales:** created by a signed-in cashier, paid immediately (one or more payments), stock consumed at once, a receipt number issued, and the receipt data can be fetched again for reprinting. Price overrides and discounts need the `pos.discount` permission and are written to the audit log.

**Reviews:** a signed-in user posts one review per product, starting `pending`; `verified_buyer` is true if the user has a delivered order with it; rating fields are recomputed after any change.

**Search:** normalize text when saving `search_text` and when searching: lowercase; remove Arabic diacritics and tatweel; map أ إ آ ٱ → ا, ة → ه, ى → ي; collapse spaces. `search_text` = product names (both languages) + tagline + brand + category. Use `pg_trgm` indexes. Ranking: name starts with, then name contains, then brand, then category.

**Product list filters** (`GET /api/store/v1/products`): `category` (comma list), `skinType`, `brand`, `minPrice`, `maxPrice`, `q`, `inStock`; `collection` preset: `best-sellers` (by `sales_count` desc), `offers` (`discount_percent > 0`, biggest first), `new-arrivals` (newest first); `sort`: `featured | price_asc | price_desc | top_rated | offers | newest`. Only active, non-archived products.

## 6. Endpoints — store (`/api/store/v1`)

| Method | Path | Notes |
|---|---|---|
| GET | `/config` | currency, shipping fee, free-shipping threshold, max qty, WhatsApp number |
| GET | `/banners` | active banners for the hero carousel, in order |
| GET | `/announcements` | active announcement bar items |
| GET | `/products` | filters, sort, presets, pagination |
| GET | `/products/{slug}` | details, ingredients, rating breakdown |
| GET | `/products/{slug}/related` | same category, up to 8 |
| POST | `/products/lookup` | `{ids:[]}` for guest cart and wishlist |
| GET | `/categories`, `/brands` | with product counts |
| GET | `/filters` | categories, brands, skin types, min and max price |
| GET | `/search/suggest?q=` | up to 5 products, 3 brands, 3 categories |
| GET | `/products/{slug}/reviews` | sort `newest|helpful|rating`, breakdown |
| POST | `/auth/register`, `/auth/login`, `/auth/logout` | cookie auth |
| GET | `/auth/me` | current user or 401 |
| POST | `/auth/forgot-password`, `/auth/reset-password` | email via an `IEmailSender` (console implementation for now) |
| PATCH | `/me`, POST `/me/change-password` | revokes other sessions |
| CRUD | `/me/addresses` | max 10, one default |
| GET/PUT/POST/DELETE | `/me/wishlist`, `/me/wishlist/{productId}` | `PUT` merges a guest list |
| GET | `/me/orders`, `/me/orders/{orderNumber}` | owner only |
| POST | `/products/{slug}/reviews`, `/reviews/{id}/helpful` | auth |
| POST | `/checkout/quote` | `{items:[{variantId, quantity}], promoCode?}` → server prices, totals, promo result, warnings |
| POST | `/orders` | quote body + `contact`, `address`, `locale`, `notes` + `Idempotency-Key` |
| GET | `/orders/track?orderNumber=&phone=` | guest tracking, rate-limited |
| POST | `/newsletter` | idempotent |

## 7. Endpoints — admin (`/api/admin/v1`, permission protected)

- **Catalog:** products CRUD (with variants, images, ingredients, skin types), archive, categories, brands, image upload (type and size checks).
- **Content:** banners CRUD with reorder and schedule, announcements, settings, newsletter export (CSV).
- **Orders:** list with filters (status, channel, date, phone, order number), detail, status change (adds history, tracking, notes), cancel, invoice and packing-slip PDF.
- **Customers:** list and detail with order history. **Reviews:** list, approve, hide. **Promo codes:** CRUD and usage.
- **Inventory:** stock levels (search, low-stock filter), batches (expiring soon filter), movements list, manual adjustment (reason required, permission `inventory.adjust`, audited).
- **Staff:** users and roles (Owner only). **Audit log:** list with filters.
- **Dashboard summary:** today's sales by channel, orders by status, low-stock count, top products.

## 8. Endpoints — POS (`/api/pos/v1`, role `Cashier` or above)

`GET /products` (search or barcode, with live stock) · `POST /sales` (items, payments, discount with permission, `Idempotency-Key`) → receipt data and number · `GET /sales/{receiptNumber}` (reprint) · `GET /sales` (today, own sales). Returns, shifts and cash drawer come later.

## 9. Auth and security

- **Cookie authentication** with ASP.NET Core Identity: `HttpOnly`, `Secure`, `SameSite=Lax`, sliding 14-day expiry for customers, shorter (8 hours) for staff. No tokens in the response body, localStorage or URLs. Password hashing uses Identity's hasher; minimum 8 characters; lockout after repeated failures; generic login errors (no user enumeration).
- In production the Next.js apps proxy `/api/*` to this server with rewrites, so cookies are first-party and there is no CORS. In development allow only the configured origins.
- CSRF: `SameSite=Lax` plus an Origin/Referer allowlist check on unsafe methods plus the JSON content-type requirement.
- Rate limits (built-in limiter): login and register 10 per 15 min per IP; forgot-password 5 per hour; orders 10 per hour; track 20 per hour; newsletter 5 per hour; search suggest 60 per minute.
- Authorization on every route by policy; ownership checks on every `/me` and order route (a customer can never read another customer's order). Staff actions are audited. No mass assignment: use request DTOs, never bind entities.
- Security headers, request size limit, HTTPS redirect, `ForwardedHeaders` for the proxy. Logs (Serilog) redact passwords, cookies and phone numbers. Validate configuration at startup. Secrets only from environment or user-secrets; provide `.env.example`. Run a vulnerable-package check in CI.

## 10. Testing

- xUnit with `WebApplicationFactory` and **Testcontainers PostgreSQL** (a real database, needed for transactions and concurrency).
- Required: register, login, logout and `me`; cross-user access denied; permission checks for admin, POS and store routes; price calculation (promo, the **600.00 free-shipping boundary**, the cap of 3 online, per-variant prices, rounding); **two concurrent orders for the last unit (exactly one succeeds)**; stock ledger consistency (`on_hand` always equals the sum of movements); FEFO batch consumption and cost snapshot; idempotency; promo usage limit; status transitions and stock restore on cancel; POS sale and reprint; Arabic search normalization; filters, sorts and the `offers`, `best-sellers`, `new-arrivals` presets; review rating recompute; rate limiting; validation errors; guest tracking needs order number and phone; audit log entries written.
- Aim for at least 80% coverage of services.

## 11. Work plan (one commit per step; report after each phase and wait for my go-ahead)

- **Phase 0 — Foundation:** solution, config validation, Serilog, error handling, OpenAPI, Identity, roles and policies, audit interceptor, idempotency, rate limiting, Testcontainers setup, CI scripts, README.
- **Phase 1 — Catalog, inventory and content:** models, migrations, indexes, seed (7 categories, brands, **24+ products** with variants, taglines, ingredients, images, reviews, `UPPING10`, settings, 3 banners, one owner and one demo customer for development), inventory service and ledger, store read endpoints (config, banners, announcements, products, categories, brands, filters, search suggest, reviews). **Then the front-end switches its catalog and home to the real API.**
- **Phase 2 — Store accounts and orders:** auth, account (profile, addresses, wishlist, orders), reviews posting, quote, orders, guest tracking, newsletter. Front-end switches cart, checkout, account.
- **Phase 3 — Admin API:** section 7.
- **Phase 4 — POS API:** section 8, then the receipts app switches to it.
- **Later, separate briefs:** Purchasing, Accounting, Analytics (models are outlined in section 4).

## 12. Front-end integration notes (for phases 1 and 2)

1. Replace each function in the store's `lib/api/*` with a real call, area by area, keeping the return types.
2. Money is now EGP numbers with 2 decimals. The front-end formatter keeps working; remove any money arithmetic from the front-end and show the server's totals (cart and checkout call `/checkout/quote`).
3. Add `rewrites` for `/api/store/*` to this server; server components call it with an `API_URL` env var and forward the cookie.
4. The hero carousel reads `GET /banners`. Catalog pages use tagged revalidation so changes show quickly.
5. Generate TypeScript types from the OpenAPI document instead of hand-writing them.

## 13. Definition of done and reporting

- Every endpoint of the requested phase works and matches this brief; the README lists endpoints, environment variables, how to run, test and migrate.
- Build, analyzers and all tests pass.
- After each phase report: what is done, test names and counts, defaults you chose, anything not done, and the front-end changes needed. Do not mark a step done without a test that proves it.
