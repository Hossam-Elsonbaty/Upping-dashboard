# Upping Admin

Standalone staff dashboard for Upping. Node 20.19+ is required.

## Deployment mode

Set `NEXT_PUBLIC_APP_ENV` to `staging` or `production` in Vercel under **Project Settings → Environment Variables**, then redeploy. See [LAUNCH_ENV.md](./LAUNCH_ENV.md) for dashboard behavior and the storefront staging requirements. The dashboard remains private and noindex in both modes.

Keep this repository private. It contains the staff dashboard and mock implementations of admin workflows.

```sh
npm ci
cp .env.example .env.local
npm run dev -- --experimental-https
```

In PowerShell, use `Copy-Item .env.example .env.local`. For the default live setup follow the [local HTTPS steps](#real-api) before starting Next.js. Open https://localhost:3000.

## Vercel mock dashboard login

Set `NEXT_PUBLIC_USE_MOCKS=1` in the deployment environment for the standalone mock. Connect a dedicated Upstash Redis database and set the server-only `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` (read/write). The Vercel integration aliases `KV_REST_API_URL` and `KV_REST_API_TOKEN` also work. Redeploy the updated code and sign in again. Never prefix these Redis credentials with `NEXT_PUBLIC_`.

Hosted mock instances share staff, password hashes and revocable eight-hour sessions. Other demo records and audit history are still instance-local. Local development without Redis uses process memory. A shared-store outage returns 503. The live backend continues to own real staff sessions.

## Mock mode and roles

`NEXT_PUBLIC_USE_MOCKS=1` enables the local admin API. The mock data resets on server restart. All demo accounts start with the password `Upping123!`.

| Email | Role | Access |
| --- | --- | --- |
| owner@upping.test | Owner | Full access |
| admin@upping.test | Admin | All areas except staff and roles |
| sales@upping.test | SalesManager | Orders, customers, reviews, offers, and promo codes |
| editor@upping.test | ContentEditor | Catalog and content |
| warehouse@upping.test | Warehouse | Order shipping and stock |

Arabic defaults to RTL and the language is remembered by staff account on this device. Product and offer prices retain up to two decimals and dates use Cairo time. Mock auth issues a first-party HttpOnly session cookie valid for eight hours. The dashboard shows seeded figures according to the signed-in role.

For reproducible error-state tests set `UPPING_TEST_MOCK_ERRORS=1` on the local server and send the test-only header `x-upping-mock-error: 1`. The Playwright server sets the flag automatically.

## Catalog defaults and decisions

- Standalone mock mode uses 25 storefront fixtures, keeps the storefront identifiers for its existing categories, and places the bundle fixture in Bundles & Kits with a standard default variant. Variant SKU, barcode, stock, and batch records are demo values.
- Catalog tables show 12 rows per page and keep search, filters, sort, and pagination in the URL. The media picker loads nine images at a time.
- The category tile preview uses the storefront’s 5:4 ratio. Categories can be deactivated while retaining their products. Product archives can be activated again from the list.
- Edit sale dates in Cairo local time. The API receives ISO 8601 timestamps. New products default to active, a three-unit order limit, and one active default variant.
- Set `NEXT_PUBLIC_STOREFRONT_URL` to the public storefront origin for product links and previews. The local default assumes the storefront runs separately on port 3001.
- Owner and Admin can edit products and adjust stock. ContentEditor can edit products, taxonomy, and media. Warehouse can view product details and adjust stock. Mock uploads and catalog changes are retained until the mock server restarts.
- Live product forms show the saved store price separately from editable base and sale fields. A draft or hidden product has no public price.

## Marketing and content defaults

- Banner previews crop media into the storefront’s desktop 16:7 and mobile 4:5 frames. The editor shows the recommended pixel sizes and previews the active language.
- Banner, announcement, offer, and promo schedules use Cairo time in the UI and ISO 8601 timestamps in API requests. Banner, announcement, and promo dates are optional. An offer requires both dates and at least one target.
- Offer targets match by product, category, or brand. The lowest eligible price wins when a scheduled offer and a variant sale overlap. The preview shows each affected variant with prices to the cent when needed.
- The offer wizard stores editable draft fields and target IDs in memory in Redux. It clears the draft on exit, save, or sign-out. Preview rows and target details stay in TanStack Query.
- Live banner links use slugs. The API queues storefront cache invalidation independently of manual refresh.

## Phase D sales workflows

Orders use ten rows per page. The status counts and CSV use the same filters as the list. Dates follow the Cairo calendar. The badge counts orders still placed and refreshes every 60 seconds. Its optional sound is off at sign-in and plays only when that count increases.

Owner, Admin, SalesManager and Warehouse receive full delivery contact details on orders and print documents. All four can call or message the customer from the order. The separate `customers.contact` permission grants Owner and Admin access to phone and address in the customer directory and its CSV. SalesManager sees a redacted directory. Warehouse can advance fulfillment and adjust stock.

The mock restores cancelled items to their original seeded lot and records a `sale_return` in the variant ledger. Delivery collects an outstanding COD payment. Refunding changes payment status. Invoice and packing slip use browser printing, with one document per order in its original language. The live order detail and invoice APIs enforce fulfillment permissions.

Run `node scripts/orders-lighthouse.mjs` after a mock production build for the authenticated mobile orders audit. The script starts its own server on port 4174 and writes the HTML and JSON to `evidence/`.

## Phase 3 deployment and verification

Set the following Vercel variables before building. Rebuild when changing public values or upstream origins.

- API_URL is the backend HTTPS origin without a path. Set Http:DashboardOrigin in production or Http:AllowedOrigins in Development to the exact dashboard HTTPS origin including port. Keep the browser Origin or Referer. No browser CORS configuration is needed.
- PROXY_SHARED_SECRET must match Http:ProxySharedSecret (32–512 characters in production). Keep it server-only. Next 16 implements middleware in src/proxy.ts. Incoming secret headers are overwritten.
- NEXT_PUBLIC_MEDIA_URL must be the actual public HTTPS R2 media origin matching Storage:CloudflareR2:PublicUrl. Replace the illustrative hostname in .env.example. It controls image optimization and CSP.
- NEXT_PUBLIC_TURNSTILE_SITE_KEY enables the Cloudflare login challenge. Register the dashboard hostname and configure Turnstile:Secret only on the API. Leave the public key blank for local development or mocks.
- NEXT_PUBLIC_USE_MOCKS=0 and empty NEXT_PUBLIC_MOCK_AREAS enable all live routes. NEXT_PUBLIC_STOREFRONT_URL points to the public store.
- Apply backend migrations through StaffResetOtp and configure Brevo email delivery. Staff creation queues a setup code automatically. The recipient visits /reset-password with their email, code and chosen password. An Owner can also request a replacement code. In standalone mock mode only, use 123456 within five minutes of requesting a reset.

Run `npm run api:generate` with the sibling UppingBackend/openapi/admin.json present. Commit src/lib/admin.generated.ts. Run `npm run api:check` in CI with both checkouts to reject drift. The openapi-typescript development dependency produces deterministic TypeScript declarations directly from the API without adding runtime dependencies to the browser bundle.

For the full live suite use an isolated local demo seed and the HTTPS setup below. Build the test-only helper with `dotnet build e2e-live/outbox` using .NET 10. Set UPPING_TEST_DB to that local Npgsql connection string, and UPPING_TEST_KEYS only if the API uses a custom DataProtection:KeyPath. Use the same OS account as the API. Never set these test variables on Vercel. The helper reads one disposable recipient's pending encrypted email, so leave the delivery job off for this test. Tests create disposable records and restore the shipping fee. Use a fresh seed for repeated runs because the API enforces rate limits. Set UPPING_SCREENSHOTS=1 for evidence/live.

## Real API

Use the backend README to configure an isolated Development database, seed the demo data and start the API. Set these environment variables in the backend shell before starting it. The two origins cover the default dashboard and the live Playwright server.

```powershell
$env:ASPNETCORE_URLS = 'https://localhost:7043'
$env:Http__AllowedOrigins__0 = 'https://localhost:3000'
$env:Http__AllowedOrigins__1 = 'https://localhost:4175'
```

Use the dashboard's .env.example settings. Trust the backend development certificate in Node as well as the browser. With a recent Node 22 or 24 and the development certificate trusted by Windows, use the following in the dashboard shell.

```powershell
$env:NODE_USE_SYSTEM_CA = '1'
npm run dev -- --experimental-https
```

For explicit certificates, point NODE_EXTRA_CA_CERTS at the API public CA bundle and pass --experimental-https-cert, --experimental-https-key and --experimental-https-ca to Next dev (use the CA bundle for the last option). Keep keys outside the repository. Never disable TLS verification for the backend. In production terminate HTTPS at the dashboard origin, use a trusted API certificate and configure the backend to trust the actual proxy IP and forwarded host and scheme.

All admin areas use API_URL by default. NEXT_PUBLIC_MOCK_AREAS accepts comma-separated areas, for example `orders,customers,reviews,newsletter,settings,staff,audit,dashboard`. Settings includes cache refresh. Orders includes invoices. NEXT_PUBLIC_USE_MOCKS=1 or NEXT_PUBLIC_MOCK_AREAS=all selects the standalone mock. Rebuild and restart after any change. Use compatible data sources for related features, especially catalog, inventory and marketing.

Next rewrites proxy live API calls and storefront assets. The browser uses relative URLs. Mixed mode requires backend login. Mock handlers validate only the staff cookie with /api/admin/v1/auth/me and check the resulting permissions. Mock staff changes do not administer real identities. Mock summaries, orders and audit remain separate from real catalog writes. See the [HTTP contract](docs/api-contract.md) and [integration report](docs/PHASE_3_DASHBOARD_REPORT.md).

### Live browser suite

Use an isolated, seeded API. The tests create records, modify inventory and end an offer. Run npm run test:e2e:live with UPPING_OWNER_PASSWORD set in the shell and optionally UPPING_OWNER_EMAIL (default owner@upping.test). Use PLAYWRIGHT_CHANNEL=chrome for installed Chrome or install Playwright Chromium. Set UPPING_SCREENSHOTS=1 for evidence/live. Run `node scripts/live-gallery.mjs` to verify all 88 images and create the local HTML gallery. Playwright launches Next dev on https://localhost:4175. Optional UPPING_HTTPS_CERT and UPPING_HTTPS_KEY select existing localhost PEM files. The suite permits a self-signed dashboard certificate only in the test browser and readiness check. Node must still trust the API. Avoid simultaneous Next dev instances in this directory.

Run npm run test:e2e separately for the standalone mocks. For PLAYWRIGHT_USE_BUILD=1 set NEXT_PUBLIC_USE_MOCKS=1 before building. The API limits login requests, including successful logins, to ten per address per 15 minutes.

## Administration defaults and access

- Owner has every permission. Admin manages settings and reads audit history. Staff lifecycle changes and the permission matrix require `staff.manage`, reserved for Owner per section 2. Roles and the complete permission set appear in the read-only matrix.
- Owner, Admin and SalesManager have `customers.contact` in the directory. All four order-handling roles can read delivery contact details through the order. ContentEditor has no order access.
- The demo storefront provides the store email, Instagram and WhatsApp defaults. The postal address and Facebook URL start blank. VAT starts at 0 until the operator configures it. Prices are tax-inclusive. Changing settings updates printed store details and preserves historical order amounts.
- Sales by day sum collected, uncancelled orders by Cairo placement date. Top products rank delivered quantities. Low-stock counts active products classified as low in the product list and shows their total active-variant on-hand balance. Out-of-stock is a separate catalog status.
- Successful mock writes record staff ID, time, action and safe before/after projections. Bulk updates and inventory returns produce entries for each changed record. Session and password operations omit secrets. Audit filters accept a staff name or ID.
- `node scripts/orders-lighthouse.mjs --phase-e` audits the authenticated dashboard, products and order detail on mobile against a local production build.

## Development dependencies

Fontsource serves Cairo and Inter locally. The React Hook Form resolver integrates Zod with field errors. Sharp runs only in the mock API layer to decode uploads and generate WebP images and thumbnails. Live uploads use the backend WebP encoder. Testing uses Vitest, React Testing Library, Playwright, axe and Lighthouse as requested. Tailwind uses its official PostCSS integration.

TanStack Query owns server data. Redux owns the active staff session from `/auth/me`, preferences, notifications, row selection, and media-picker UI state. Only language and sidebar preferences go into localStorage. The locale cookie also lets Next.js render the correct language and direction on first load.

```sh
npm run lint
npm run typecheck
npm test
npm run test:e2e
```

Install Playwright Chromium with `npx playwright install chromium`, or set `PLAYWRIGHT_CHANNEL=msedge` to use installed Edge. The screenshot cases write PNGs to `evidence/screenshots`. To regenerate the browsable index after capture, run `node scripts/screenshot-index.mjs`.

Phase C captures use `evidence/phase-c-screenshots`. Run `node scripts/screenshot-index.mjs --phase-c` to verify them and generate their gallery. If the dashboard dev server is already running, build in mock mode first and set `PLAYWRIGHT_USE_BUILD=1` to run Playwright against an isolated production server.
