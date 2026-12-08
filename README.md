# Upping Admin

Standalone staff dashboard for Upping. Node 20.19+ is required.

Keep this repository private. It contains the staff dashboard and mock implementations of admin workflows.

```sh
npm ci
cp .env.example .env.local
npm run dev
```

In PowerShell, use `Copy-Item .env.example .env.local`. Open http://localhost:3000.

## Mock mode and roles

`NEXT_PUBLIC_USE_MOCKS=1` enables the local admin API. The mock data resets on server restart. All demo accounts start with the password `Upping123!`.

| Email | Role | Access |
| --- | --- | --- |
| owner@upping.test | Owner | Full access |
| admin@upping.test | Admin | All areas except staff and roles |
| sales@upping.test | SalesManager | Orders, customers, reviews, offers, and promo codes |
| editor@upping.test | ContentEditor | Catalog and content |
| warehouse@upping.test | Warehouse | Order shipping and stock |

Arabic defaults to RTL and the language is remembered by staff account on this device. Money follows the storefront’s whole-pound display and dates use Cairo time. Mock auth stores a demo-only eight-hour session in server memory and a first-party HttpOnly cookie. The dashboard shows seeded figures according to the signed-in role.

For reproducible error-state tests set `UPPING_TEST_MOCK_ERRORS=1` on the local server and send the test-only header `x-upping-mock-error: 1`. The Playwright server sets the flag automatically.

## Catalog defaults and decisions

- The dashboard uses 25 storefront fixtures, keeps the storefront identifiers for its existing categories, and places the bundle fixture in Bundles & Kits with a standard default variant. Variant SKU, barcode, stock, and batch records are demo values.
- Catalog tables show 12 rows per page and keep search, filters, sort, and pagination in the URL. The media picker loads nine images at a time.
- The category tile preview uses the storefront’s 5:4 ratio. Categories can be deactivated while retaining their products. Product archives can be activated again from the list.
- Edit sale dates in Cairo local time. The API receives ISO 8601 timestamps. New products default to active, a three-unit order limit, and one active default variant.
- Set `NEXT_PUBLIC_STOREFRONT_URL` to the public storefront origin for product links and previews. The local default assumes the storefront runs separately on port 3001.
- Owner and Admin can edit products and adjust stock. ContentEditor can edit products, taxonomy, and media. Warehouse can view product details and adjust stock. Mock uploads and catalog changes are retained until the mock server restarts.
- The brief describes endpoint families. The typed modules use provisional operation paths and DTOs until the backend publishes OpenAPI, including the single-brand name/logo mapping, SEO fields, bulk catalog operations, and stock movements.

## Marketing and content defaults

- Banner previews crop media into the storefront’s desktop 16:7 and mobile 4:5 frames. The editor shows the recommended pixel sizes and previews the active language.
- Banner, announcement, offer, and promo schedules use Cairo time in the UI and ISO 8601 timestamps in API requests. Banner, announcement, and promo dates are optional. An offer requires both dates and at least one target.
- Offer targets match by product, category, or brand. The lowest eligible price wins when a scheduled offer and a variant sale overlap. The preview shows each affected variant with prices to the cent when needed.
- The offer wizard stores editable draft fields and target IDs in memory in Redux. It clears the draft on exit, save, or sign-out. Preview rows and target details stay in TanStack Query.
- Phase C records are in the dashboard’s mock API. The live storefront will receive catalog and content changes when the backend connection and storefront cache revalidation are available. Offer target lookup and promo usage are provisional typed endpoints pending OpenAPI.

## Phase D sales workflows

Orders use ten rows per page. The status counts and CSV use the same filters as the list. Dates follow the Cairo calendar. The badge counts orders still placed and refreshes every 60 seconds. Its optional sound is off at sign-in and plays only when that count increases.

Owner, Admin, SalesManager and Warehouse receive full delivery contact details on orders and print documents. All four can call or message the customer from the order. The separate `customers.contact` permission grants Owner and Admin access to phone and address in the customer directory and its CSV. SalesManager sees a redacted directory. Warehouse can advance fulfillment and adjust stock.

The mock restores cancelled items to their original seeded lot and records a `sale_return` in the variant ledger. Delivery collects an outstanding COD payment. Refunding changes payment status. Invoice and packing slip use browser printing, with one document per order in its original language. New mock operations and permissions will need confirmation against the backend OpenAPI document.

Run `node scripts/orders-lighthouse.mjs` after a mock production build for the authenticated mobile orders audit. The script starts its own server on port 4174 and writes the HTML and JSON to `evidence/`.

## Real API

Set `NEXT_PUBLIC_USE_MOCKS=0`, `API_URL` to the ASP.NET Core API origin, and `ADMIN_SESSION_COOKIE` to the agreed Identity cookie name. Next.js rewrites the same-origin `/api/admin/v1` requests to the backend. The typed API modules own the endpoint paths and response types. Confirm operation paths, DTOs and permission names against OpenAPI when available. Keep the first-party cookie path set to `/` so Next.js Proxy can check its presence. The backend remains responsible for authentication and authorization.

## Development dependencies

Fontsource serves Cairo and Inter locally. The React Hook Form resolver integrates Zod with field errors. Sharp runs only in the mock API layer to decode uploads and generate WebP images and thumbnails. Remove the dashboard's direct Sharp dependency when the real API is connected and takes over thumbnail generation. Testing uses Vitest, React Testing Library, Playwright, axe and Lighthouse as requested. Tailwind uses its official PostCSS integration.

TanStack Query owns server data. Redux owns the active staff session from `/auth/me`, preferences, notifications, row selection, and media-picker UI state. Only language and sidebar preferences go into localStorage. The locale cookie also lets Next.js render the correct language and direction on first load.

```sh
npm run lint
npm run typecheck
npm test
npm run test:e2e
```

Install Playwright Chromium with `npx playwright install chromium`, or set `PLAYWRIGHT_CHANNEL=msedge` to use installed Edge. The screenshot cases write PNGs to `evidence/screenshots`. To regenerate the browsable index after capture, run `node scripts/screenshot-index.mjs`.

Phase C captures use `evidence/phase-c-screenshots`. Run `node scripts/screenshot-index.mjs --phase-c` to verify them and generate their gallery. If the dashboard dev server is already running, build in mock mode first and set `PLAYWRIGHT_USE_BUILD=1` to run Playwright against an isolated production server.
