# Upping — E-commerce Dashboard Brief

You are a senior front-end engineer. Build the **admin dashboard** for the Upping online store: the web app staff use to manage products, offers, banners, categories, orders and the rest of the store content. The public storefront (Next.js, Arabic/English) already exists in a separate repo (`github.com/Hossam-Elsonbaty/Upping`); read its `src/lib/api/*` and its types and mock data so field names match.

The real API (ASP.NET Core, `/api/admin/v1`) is being built separately. **Build against a mock admin API layer first**, behind the same typed function signatures, then switch to the real one. The API contract is in `upping-backend-dotnet-spec.md` (sections 4, 5 and 7) plus the additions in section 10 of this brief.

Use the stated defaults and note them in the README instead of stopping to ask.

## 1. Scope

**Build now:** staff login and roles, dashboard home, products (with variants, images, stock), categories and brands, offers (scheduled sales and promo codes), banners and announcements, media library, orders, customers, reviews moderation, newsletter subscribers, store settings, staff and roles, audit log.

**Not now (later, in the business-management dashboard):** purchasing, accounting, full inventory and stocktakes, analytics, POS. Design the navigation so these can be added as new sidebar groups.

## 2. Users and roles

| Role | Can do |
|---|---|
| Owner | everything, including staff and settings |
| Admin | everything except staff and roles |
| SalesManager | orders, customers, offers and promo codes, reviews |
| ContentEditor | products, categories, banners, announcements, media |
| Warehouse | orders (view and ship), stock adjustments |

The API returns a `permissions` list from `GET /auth/me` (for example `catalog.write`, `orders.manage`, `content.write`, `inventory.adjust`, `staff.manage`). **Hide navigation and buttons the user cannot use, but remember the server enforces permissions; the UI check is only a convenience.** A user with no access to a page sees a clear 403 page.

## 3. Stack and rules

- **Separate repo and app** (`upping-admin`), deployed on its own subdomain. Do not put admin code in the storefront bundle.
- **Next.js (App Router) + TypeScript + Tailwind**, same as the storefront. Pages render on the client behind login; no SEO needed (`noindex` everywhere).
- **Allowed libraries** (justify any other in the README):
  - `axios` (one shared client, `withCredentials`).
  - `@tanstack/react-query` for **all server data** (caching, pagination, mutations). Never copy API responses into Redux.
  - `@reduxjs/toolkit` + `react-redux` for **shared client state** where it keeps the code more organized: the signed-in user and permissions, UI preferences (language, sidebar), the toast queue, table row selection that must survive page changes, the offer wizard draft, the new-orders badge, and the media-picker dialog state. State used by one component or one form stays in local state or React Hook Form. Structure: `src/store/` with `index.ts`, typed hooks (`useAppDispatch`, `useAppSelector`), one slice per concern, and selectors. Persist only non-sensitive preferences (language, sidebar) in localStorage with try/catch.
  - `react-hook-form` + `zod` for forms (product and offer forms are complex).
  - **shadcn/ui components on Radix primitives** for accessible dialogs, dropdowns, tabs, popovers, date picker and toasts. This is a deliberate exception to the storefront's "no UI kit" rule: building accessible admin primitives from scratch is wasteful.
  - `recharts` for the few dashboard charts, `date-fns`, `lucide-react` for icons.
- No rich-text editor, no drag-and-drop library (reorder with up/down buttons, which is also more accessible), no table library unless clearly needed.
- Keep code simple and readable. One shared `DataTable`, one shared `FormField`, one shared `BilingualField`, and reuse them everywhere.
- **Language:** the UI supports Arabic and English with RTL (same simple JSON-dictionary approach as the storefront, no i18n library). Default **Arabic**, switchable, remembered per user. Fonts: Cairo for Arabic, Inter for Latin.
- **Design:** keep the Upping identity (burgundy, cream, blush, rounded corners) for brand, buttons and accents, with calm neutral surfaces and compact, readable tables. Body text 16px, table text at least 14px. Light theme only for now.

## 4. App shell

- Sidebar navigation (collapsible on desktop, a drawer on mobile) in groups: **Overview** (Dashboard), **Sales** (Orders, Customers, Reviews), **Catalog** (Products, Categories, Brands), **Marketing** (Offers, Promo codes, Newsletter), **Content** (Banners, Announcements, Media), **Settings** (Store settings, Staff, Audit log).
- Top bar: page title, language switch (EN | AR), new-orders indicator, user menu (profile, change password, sign out).
- Breadcrumbs on detail pages, a global "unsaved changes" guard on forms, toasts for results, confirmation dialogs for destructive actions.
- Responsive: **orders must be fully usable on a phone** (list, detail, status change, call and WhatsApp buttons); product and banner editing is designed for tablet and desktop but must not break on mobile.

## 5. Auth

- Login page (email, password, show/hide password, error messages). Cookie session from the API (`HttpOnly`); the app never stores tokens.
- Route protection in Next.js middleware (redirect to login with a safe, same-origin return path) and in an `AuthProvider` that loads `GET /auth/me`.
- A 401 anywhere returns to login. Show a "session expired" dialog for expiry while working. Staff sessions last 8 hours.
- Profile page: change password, language.

## 6. Modules and screens

### 6.1 Dashboard home
Cards: today's sales and orders, orders waiting for action, low-stock products; a 14-day sales chart; top 5 products; latest 8 orders; pending reviews count. One API call `GET /admin/dashboard/summary`.

### 6.2 Products
- **List:** search (name, SKU, barcode), filters (category, brand, status active/archived, stock: in/low/out, on offer), sort, server pagination, thumbnail, name, category, price range, stock, status. Bulk actions: activate, archive, change category, apply discount. Row actions: edit, duplicate, archive, view on storefront.
- **Create/edit form** with tabs:
  1. **General:** name, tagline, description in Arabic and English (side by side), category, brand, skin types (multi-select), slug (auto from English name, editable, unique), status, max per order.
  2. **Variants and pricing:** a list of variants (sizes). Each: label AR/EN, SKU, barcode, price, sale price with start/end dates, compare-at price, reorder level, active, default. At least one variant. A product with one variant has no size chooser on the store (show this hint).
  3. **Images:** upload several (from the media library or a new upload), reorder with up/down, first is the main image, alt text AR/EN per image, remove.
  4. **Ingredients:** an ordered list of items AR/EN.
  5. **Stock:** on-hand per variant, "Adjust stock" dialog (add or remove, reason required, saved in the ledger), batches with expiry dates if the API provides them, low-stock marker.
  6. **SEO:** meta title and description AR/EN, URL preview.
- Validation: unique slug and SKU, price greater than 0, sale price below price, end date after start date, required Arabic and English names. Archive instead of delete. Warn before leaving with unsaved changes.

### 6.3 Categories and brands
Lists with image, names AR/EN, slug, order, active, product count. Create/edit dialogs or pages. Reorder with up/down buttons. A category with products cannot be deleted (archive or deactivate). The category image is used by the storefront "Shop by category" tiles; show required ratio and a preview.

### 6.4 Offers
- **Sales (scheduled discounts):** list with status (active, scheduled, ended). A **wizard**: name AR/EN; discount type (percent or fixed amount) and value; targets (categories, brands, or searched products); start and end dates; a **preview table** of affected products with old and new prices; confirm. "End now" button. The storefront Offers page shows what is active.
- **Promo codes:** list and form: code, description AR/EN, type, value, minimum subtotal, max discount, start and end dates, usage limit, per-user limit, active; usage count and the orders that used it. Seeded code: `UPPING10`.

### 6.5 Content
- **Banners (home hero carousel):** list in display order with thumbnail, title, schedule, status; up/down reorder; create/edit form: title, subtitle and button label AR/EN, link picker (a product, a category, Offers, Best sellers, or a custom URL), **desktop image and mobile image** (show the required ratios and sizes: desktop 16:7, for example 1600×700; mobile 4:5, for example 800×1000), alt text AR/EN, start and end dates, active. A live **preview** of the slide in mobile and desktop frames, in the active language.
- **Announcements:** the announcement bar items (text AR/EN, link, dates, active).
- **Media library:** grid with search, upload (jpg, png, webp, max 5 MB, validated on the client and the server), alt text, copy URL, "used in" list, delete only if unused.

### 6.6 Orders
- **List:** status tabs with counts (placed, shipped, out for delivery, delivered, cancelled, refunded), search (order number, customer name, phone), filters (date range, channel, payment status), server pagination, export CSV of the filtered list. New orders show a badge and the list refreshes every 60 seconds; an optional sound toggle.
- **Detail:** order number and status stepper; items with images, size, price, quantity; customer contact with **Call** and **WhatsApp** buttons (`wa.me` link with a localized message that includes the order number); address; notes and an internal staff note; payment (COD) with "mark collected"; totals (subtotal, discount, shipping, VAT, total); promo used; **timeline** of status changes with who and when.
- **Actions** (only allowed next statuses are enabled): ship (carrier, tracking number, tracking URL), out for delivery, delivered, cancel (reason required, stock is restored), refund. Each action asks for confirmation and shows the result.
- **Print:** an invoice page and a packing-slip page with print styles (use `window.print`), in the order's language. Bulk print for selected orders.
- Later: create an order by phone for a customer.

### 6.7 Customers
List (name, phone, email, orders count, total spent, last order) with search; detail with contact, addresses and order history. Export CSV. Phone and address are visible only to roles with the permission.

### 6.8 Reviews
Moderation queue with tabs pending, published, hidden: product, rating, text, author, verified-buyer badge; approve and hide actions, with bulk actions.

### 6.9 Newsletter
Subscribers list (email, language, date, status), search, export CSV, unsubscribe.

### 6.10 Settings
Shipping fee, free-shipping threshold, max quantity per item, delivery window (days), VAT rate shown, WhatsApp number, store contact details and social links, store name. A **"Refresh storefront"** button that asks the API to revalidate the storefront cache.

### 6.11 Staff and audit log (Owner and Admin as permitted)
- **Staff:** list, create with a role, deactivate, reset password, change role. A read-only permission matrix for roles.
- **Audit log:** filterable by user, entity, action and date: who changed what and when, with a before/after view.

## 7. UX standards

- **Tables:** server-side pagination, sort and filters stored in the URL, loading skeletons, empty states with a clear next action, error states with a retry button, sticky header, horizontal scroll inside the table container only.
- **Forms:** inline errors linked to fields (`aria-describedby`), required markers, disabled submit while saving, success toast, dirty guard, Arabic/English field pairs shown side by side (stacked on mobile).
- **Accessibility (WCAG 2.2 AA):** semantic landmarks, keyboard-operable everything, visible focus, 44px touch targets on mobile, labeled icon buttons, `aria-live` for toasts and status changes, status shown with text as well as color, color contrast at least 4.5:1.
- **RTL:** logical Tailwind classes, mirrored icons and arrows, tables and forms correct in Arabic.
- **Performance:** route-level code splitting, no heavy dependencies, paginate everything, request thumbnails from the API, debounce search (300 ms), keep the initial bundle small.
- **Formatting:** money with the same EGP formatter as the storefront (English "EGP 540", Arabic "540 ج.م", Latin digits), dates in the Cairo time zone.

## 8. API integration

- One Axios client (`src/lib/api/client.ts`) with base path `/api/admin/v1`, `withCredentials`, and an interceptor that turns errors into `{code, message, fields}` and handles 401 and 403.
- Typed functions per area in `src/lib/api/*.ts` (products, categories, brands, offers, promos, banners, media, orders, customers, reviews, newsletter, settings, staff, audit, dashboard). Components never call Axios directly; they use React Query hooks built on these functions.
- **Mock mode first:** with `NEXT_PUBLIC_USE_MOCKS=1`, the same functions return realistic in-memory data (24+ products with variants, 6 banners, 40 orders in all statuses, customers, reviews, promo codes, 3 roles) with small delays and occasional errors, so the whole UI can be built and tested before the API exists. Switching to the real API must only change the function bodies.
- Use the response and error shapes from the backend brief (pagination `{items,page,limit,total,pages}`, errors `{error:{code,message,fields}}`, EGP money as numbers with 2 decimals, bilingual text as `{en,ar}`).
- Generate TypeScript types from the API's OpenAPI document once it exists.

## 9. Security

- Own origin (for example `admin.<domain>`), `noindex` meta and `X-Robots-Tag`, no admin links on the storefront, strict security headers (CSP, frame-ancestors none, nosniff, referrer policy).
- HttpOnly cookie session only; no tokens in JavaScript, localStorage or URLs. Return paths after login must be same-origin relative paths.
- Never render raw HTML from data (no `dangerouslySetInnerHTML`). Validate uploads on the client (type, size) and expect the server to validate again.
- Show customer phone and addresses only to permitted roles. Do not log personal data. Run `npm audit`.
- Keep a clear "who did this" trail by relying on the API audit log; the UI shows it.
- Later option: two-factor authentication for Owner and Admin.

## 10. Backend additions this dashboard needs (give these to the API agent)

The backend brief does not yet cover the following. The API agent must add them before the dashboard switches from mocks:

1. **Sale prices and offers:** `sale_price`, `sale_starts_at`, `sale_ends_at` on product variants (or an `offers` table with targets and a schedule), the endpoints `GET/POST/PATCH /admin/offers`, `POST /admin/offers/{id}/end`, `POST /admin/offers/preview`; the store's effective price, `compareAtPrice` and `discountPercent` must follow the active sale.
2. **Media:** `POST /admin/media` (multipart, type and size checks, converts to webp and makes thumbnails), `GET /admin/media`, `PATCH /admin/media/{id}` (alt text), `DELETE` only if unused, with a "used in" list.
3. **Banners:** the fields in 6.5 (desktop and mobile image, link type and target, schedule) and `PATCH /admin/banners/reorder`.
4. **Orders:** list filters and counts per status, status change with note, tracking and cancel reason, mark COD collected, internal note, invoice data, CSV export, `GET /admin/orders/new-count`.
5. **Dashboard summary:** `GET /admin/dashboard/summary` (sales and orders today, 14-day series, top products, low-stock list, pending reviews).
6. **Customers, reviews moderation, newsletter export, settings, staff and roles, audit log** endpoints as listed in section 6.
7. `GET /auth/me` returns `permissions`.
8. `POST /admin/cache/revalidate` that calls the storefront's revalidation endpoint (shared secret) so changes appear on the website quickly.
9. Catalog changes (products, banners, offers, categories) should trigger the same storefront revalidation automatically.

## 11. Testing

- **Vitest + React Testing Library:** form validators, the offer preview calculation, the status-transition guard, the bilingual field component, the permission-based nav, the money and date formatters, the DataTable states.
- **Playwright (mock mode), desktop and mobile, English and Arabic:**
  1. Login, role-based navigation (a ContentEditor does not see Orders or Staff), 403 page, logout.
  2. Create a product with two variants, images and a sale price; see it in the list; edit; duplicate; archive.
  3. Create a banner with both images, schedule it, reorder it, preview it.
  4. Create a scheduled offer through the wizard and see the preview; create a promo code.
  5. Orders: filter, open, ship with tracking, mark delivered, cancel another with a reason; print page opens; WhatsApp link has the right number and message.
  6. Stock adjustment requires a reason.
  7. Reviews: approve and hide. Newsletter export.
- axe checks on every main page in both languages, overflow checks at 360, 768 and 1280, and a Lighthouse run on the login page and the orders list.

## 12. Work plan (one commit per step; report after each phase and wait for my go-ahead)

- **Phase A — Foundation:** project setup, design tokens, fonts, i18n and RTL, app shell, auth and role-based navigation, shared components (DataTable, forms, BilingualField, dialogs, toasts, empty and error states), mock API layer, dashboard home with mock data.
- **Phase B — Catalog:** categories, brands, media library, products (list, form, variants, images, stock adjust).
- **Phase C — Marketing and content:** banners with preview, announcements, offers wizard, promo codes.
- **Phase D — Sales:** orders (list, detail, actions, print), customers, reviews, newsletter.
- **Phase E — Administration:** settings, staff and roles, audit log, real dashboard KPIs, polish, then switch each area from mocks to the real API as the endpoints become available.

## 13. Definition of done and reporting

- Every screen above works in Arabic and English, on the stated devices, with loading, empty, error and permission states.
- Lint, typecheck, unit tests, Playwright, axe and the overflow checks pass; the README explains setup, mock mode, switching to the real API and the roles.
- After each phase report: what is done, test names and counts, defaults you chose, what is not done, and screenshots (390px and 1280px, English and Arabic) of the main screens. Do not mark anything done without a test or evidence that proves it.
