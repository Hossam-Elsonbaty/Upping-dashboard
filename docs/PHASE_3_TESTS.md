# Dashboard Phase 3 test inventory

## Playwright with the seeded API (17)

[dashboard.spec.ts](../e2e-live/dashboard.spec.ts)

- Staff login, /me permissions, HttpOnly session, live routes and logout
- Reject corrupt media and show the server validation inline
- Create a linked two-image banner and move it up
- Create a promo, map a duplicate code to its field and read usage
- Two variants, uploaded images, stock, sale and offer wizard match the store through end
- Create categories, brands and an announcement and load the live catalog

[operations.spec.ts](../e2e-live/operations.spec.ts)

- Owner navigation, access boundaries and delivery contacts
- Admin navigation, access boundaries and delivery contacts
- SalesManager navigation, access boundaries and delivery contacts
- ContentEditor navigation, access boundaries and delivery contacts
- Warehouse navigation, access boundaries and delivery contacts
- Placed totals, new-orders badge, invoice and COD delivery
- Cancellation restores stock on the product stock tab
- Shipping settings change the store quote and appear in audit
- Neutralize formula-like names in customer CSV
- Bilingual operations screens
- Owner reset email revokes sessions and recipient completes a single-use code

## Vitest (64)

### [proxy.test.ts](../src/proxy.test.ts) (3)

- overwrites the upstream secret without setting a public response header
- drops untrusted forwarding headers without a configured deployment
- allows signed-out reset and keeps staff administration behind login

### [components/data-table.test.tsx](../src/components/data-table.test.tsx) (3)

- shared catalog components associates a bilingual input with its language-specific error
- shared catalog components shows the loading state before an empty state
- shared catalog components offers a retry on error and renders accessible rows and pagination

### [components/recovery.test.tsx](../src/components/recovery.test.tsx) (1)

- lets the operator retry an unexpected route error

### [lib/admin-validation.test.ts](../src/lib/admin-validation.test.ts) (5)

- staff invariants protects the final active Owner from demotion and deactivation
- staff invariants blocks self-demotion even with another active Owner
- staff invariants permits another Owner to manage a peer if an active Owner remains
- rejects reversed delivery windows and unsafe social URL schemes
- routes dependent identity and staff operations together

### [lib/api-contract.test.ts](../src/lib/api-contract.test.ts) (2)

- backend handoff documents every exported HTTP client function exactly once
- backend handoff includes current wire DTO declarations from the client modules

### [lib/catalog-validation.test.ts](../src/lib/catalog-validation.test.ts) (7)

- product form validation accepts the storefront-backed seeds and supplies a default variant for bundles
- product form validation requires both product names and at least one variant
- product form validation rejects invalid prices, discount price and sale end dates
- product form validation requires one active default and disallows duplicate SKU and barcode values
- catalog rules normalizes Arabic spelling and spacing and generates hyphenated slugs
- catalog rules rejects empty reasons, zero and fractional stock adjustments
- catalog rules checks image MIME, byte limits and file signatures

### [lib/i18n.test.ts](../src/lib/i18n.test.ts) (3)

- dashboard formatting matches storefront EGP labels and Latin digits
- dashboard formatting uses the Cairo calendar date when UTC is still on the prior day
- dashboard formatting accepts only supported locale preferences

### [lib/live-api.test.ts](../src/lib/live-api.test.ts) (6)

- Phase 2 API routing separates staff from auth and keeps settings refresh local
- Phase 2 API routing supports both standalone switches and rejects invalid mixed configurations
- drops previously granted permissions when the session check returns 403
- API validation preserves dotted paths and maps bilingual parent errors
- API validation associates stock underflow and image failures with the editable inputs
- API validation leaves serialized media references intact for deletion conflicts

### [lib/marketing-validation.test.ts](../src/lib/marketing-validation.test.ts) (8)

- Phase C validation and pricing requires both banner assets and bilingual title and alt text
- Phase C validation and pricing accepts storefront paths and HTTP links and rejects unsafe announcement links
- Phase C validation and pricing classifies scheduled, ended, active and disabled content at date boundaries
- Phase C validation and pricing rejects offers with no targets, invalid date order or percentage above 100
- Phase C validation and pricing rounds percentage and fixed discounts to cents, caps at zero and keeps the best price
- Phase C validation and pricing matches any product, category or brand target without multiplying rows
- Phase C validation and pricing normalizes promo codes and enforces compatible usage limits
- Phase C validation and pricing retains the offer draft across wizard steps and clears it with the staff session

### [lib/permissions.test.ts](../src/lib/permissions.test.ts) (2)

- staff permissions shows catalog and content to editors and hides restricted groups
- staff permissions reserves staff access for owners and lets warehouse staff adjust stock

### [lib/sales.test.ts](../src/lib/sales.test.ts) (14)

- order transitions guards every transition from placed
- order transitions guards every transition from shipped
- order transitions guards every transition from out_for_delivery
- order transitions guards every transition from delivered
- order transitions guards every transition from cancelled
- order transitions guards every transition from refunded
- CSV exports neutralizes equals at the beginning of each cell
- CSV exports neutralizes plus at the beginning of each cell
- CSV exports neutralizes minus at the beginning of each cell
- CSV exports neutralizes at at the beginning of each cell
- CSV exports neutralizes tab at the beginning of each cell
- CSV exports writes UTF-8 BOM, Arabic, quoted separators, newlines and doubled quotes
- localizes WhatsApp and normalizes Egyptian and international numbers
- resets new order count and optional sound when the session ends

### [lib/session.test.ts](../src/lib/session.test.ts) (2)

- login return path keeps a same-origin path, query and fragment
- login return path rejects external, malformed and auth/API paths

### [store/store.test.ts](../src/store/store.test.ts) (5)

- shared dashboard state loads the staff identity and permission selectors and clears them at sign-out
- shared dashboard state keeps language and sidebar preferences when the staff session ends
- shared dashboard state reads notifications in order and clears the queue at sign-out
- shared dashboard state keeps independently selected rows across pages of each table
- shared dashboard state selects only media IDs and closes only the active picker owner

### [lib/mock/shared-identity.test.ts](../src/lib/mock/shared-identity.test.ts) (3)

- recognizes concurrent logins across isolated request state and revokes only the signed-out session
- honors password reset revocation across instances and keeps the eight-hour expiry
- returns service unavailable rather than expiring sessions when storage is unreachable

## Playwright with standalone mocks (143)

### [admin-audit.spec.ts](../e2e/admin-audit.spec.ts) (1)

- successful writes audit changed entities and failed writes leave no entry

### [admin-quality.spec.ts](../e2e/admin-quality.spec.ts) (20)

- overflow administration and screenshot evidence (en, 360px)
- overflow administration and screenshot evidence (en, 390px)
- overflow administration and screenshot evidence (en, 768px)
- overflow administration and screenshot evidence (en, 1280px)
- axe administration settings (en)
- axe administration staff (en)
- axe administration audit (en)
- axe administration dashboard (en)
- axe administration 403 (en)
- axe administration 404 (en)
- overflow administration and screenshot evidence (ar, 360px)
- overflow administration and screenshot evidence (ar, 390px)
- overflow administration and screenshot evidence (ar, 768px)
- overflow administration and screenshot evidence (ar, 1280px)
- axe administration settings (ar)
- axe administration staff (ar)
- axe administration audit (ar)
- axe administration dashboard (ar)
- axe administration 403 (ar)
- axe administration 404 (ar)

### [admin.spec.ts](../e2e/admin.spec.ts) (5)

- settings save, refresh, print identity and before/after audit
- staff lifecycle enforces role and session changes and audits credential operations
- Admin can change settings and inspect audit while staff administration requires Owner
- dashboard waiting orders, low stock, sales and rankings reconcile to source records
- production pages enforce CSP, private indexing and security headers

### [catalog-quality.spec.ts](../e2e/catalog-quality.spec.ts) (18)

- axe products (en)
- axe categories (en)
- axe brands (en)
- axe media (en)
- axe profile (en)
- axe all product editor tabs (en)
- overflow login, profile and catalog including all product editor tabs (en, 360px)
- overflow login, profile and catalog including all product editor tabs (en, 768px)
- overflow login, profile and catalog including all product editor tabs (en, 1280px)
- axe products (ar)
- axe categories (ar)
- axe brands (ar)
- axe media (ar)
- axe profile (ar)
- axe all product editor tabs (ar)
- overflow login, profile and catalog including all product editor tabs (ar, 360px)
- overflow login, profile and catalog including all product editor tabs (ar, 768px)
- overflow login, profile and catalog including all product editor tabs (ar, 1280px)

### [catalog.spec.ts](../e2e/catalog.spec.ts) (11)

- create, edit, duplicate and archive a product with two variants, sale and images (en, 390px)
- create, edit, duplicate and archive a product with two variants, sale and images (en, 1280px)
- create, edit, duplicate and archive a product with two variants, sale and images (ar, 390px)
- create, edit, duplicate and archive a product with two variants, sale and images (ar, 1280px)
- filter, paginate, recover from an API error, search SKU and bulk-edit products
- create, reorder and deactivate a record in categories
- create, reorder and deactivate a record in brands
- media validates uploads, saves bilingual alt text, copies URLs and attaches multiple new images
- dirty product form confirms before leaving and keeps edits when cancelled
- stock permissions are enforced and invalid adjustments leave stock unchanged
- catalog API rejects duplicate slugs, SKUs, barcodes and stale row versions

### [foundation.spec.ts](../e2e/foundation.spec.ts) (15)

- staff login, restricted navigation, 403 and logout (en, 390px)
- staff login, restricted navigation, 403 and logout (en, 1280px)
- axe login (en)
- axe dashboard (en)
- overflow dashboard (en, 360px)
- overflow dashboard (en, 768px)
- overflow dashboard (en, 1280px)
- staff login, restricted navigation, 403 and logout (ar, 390px)
- staff login, restricted navigation, 403 and logout (ar, 1280px)
- axe login (ar)
- axe dashboard (ar)
- overflow dashboard (ar, 360px)
- overflow dashboard (ar, 768px)
- overflow dashboard (ar, 1280px)
- expired staff session offers sign-in and keeps a safe return path

### [fulfillment-contact.spec.ts](../e2e/fulfillment-contact.spec.ts) (4)

- fulfillment contact on order and packing slip for owner
- fulfillment contact on order and packing slip for admin
- fulfillment contact on order and packing slip for sales
- fulfillment contact on order and packing slip for warehouse

### [marketing-quality.spec.ts](../e2e/marketing-quality.spec.ts) (14)

- axe Phase C screens and dialogs (en, 390px)
- Phase C screenshot evidence (en, 390px)
- axe Phase C screens and dialogs (en, 1280px)
- Phase C screenshot evidence (en, 1280px)
- overflow Phase C screens and dialogs (en, 360px)
- overflow Phase C screens and dialogs (en, 768px)
- overflow Phase C screens and dialogs (en, 1280px)
- axe Phase C screens and dialogs (ar, 390px)
- Phase C screenshot evidence (ar, 390px)
- axe Phase C screens and dialogs (ar, 1280px)
- Phase C screenshot evidence (ar, 1280px)
- overflow Phase C screens and dialogs (ar, 360px)
- overflow Phase C screens and dialogs (ar, 768px)
- overflow Phase C screens and dialogs (ar, 1280px)

### [marketing.spec.ts](../e2e/marketing.spec.ts) (12)

- banner management › create, schedule, preview and reorder a two-image banner (en, 390px)
- banner management › create, schedule, preview and reorder a two-image banner (en, 1280px)
- banner management › create, schedule, preview and reorder a two-image banner (ar, 390px)
- banner management › create, schedule, preview and reorder a two-image banner (ar, 1280px)
- wizard draft, offer preview, end offer and redeemable promo management (en, 390px)
- wizard draft, offer preview, end offer and redeemable promo management (en, 1280px)
- create, edit and delete a scheduled announcement (en)
- wizard draft, offer preview, end offer and redeemable promo management (ar, 390px)
- wizard draft, offer preview, end offer and redeemable promo management (ar, 1280px)
- create, edit and delete a scheduled announcement (ar)
- marketing areas enforce permissions at the route and API
- an active offer changes the mock catalog price and ending it restores the base price

### [order-filters.spec.ts](../e2e/order-filters.spec.ts) (3)

- order filters and tab counts match the filtered CSV across pages
- new orders badge and list poll after sixty seconds with optional sound
- warehouse may ship but cannot refund, cancel or collect payment

### [polish-quality.spec.ts](../e2e/polish-quality.spec.ts) (2)

- axe creation pages and expired session (en)
- axe creation pages and expired session (ar)

### [profile.spec.ts](../e2e/profile.spec.ts) (1)

- profile changes the password and restores the staff language preference

### [sales-arabic.spec.ts](../e2e/sales-arabic.spec.ts) (1)

- Arabic phone fulfillment at 390px collects COD on delivery

### [sales-quality.spec.ts](../e2e/sales-quality.spec.ts) (24)

- sales overflow and evidence (en, 360px)
- sales overflow and evidence (en, 390px)
- sales overflow and evidence (en, 768px)
- sales overflow and evidence (en, 1280px)
- axe sales orders (en)
- axe sales order-detail (en)
- axe sales invoice (en)
- axe sales packing-slip (en)
- axe sales customers (en)
- axe sales customer-detail (en)
- axe sales reviews (en)
- axe sales newsletter (en)
- sales overflow and evidence (ar, 360px)
- sales overflow and evidence (ar, 390px)
- sales overflow and evidence (ar, 768px)
- sales overflow and evidence (ar, 1280px)
- axe sales orders (ar)
- axe sales order-detail (ar)
- axe sales invoice (ar)
- axe sales packing-slip (ar)
- axe sales customers (ar)
- axe sales customer-detail (ar)
- axe sales reviews (ar)
- axe sales newsletter (ar)

### [sales.spec.ts](../e2e/sales.spec.ts) (8)

- phone fulfillment, contact and refund at 360px
- phone fulfillment, contact and refund at 390px
- cancel requires a reason and restores stock exactly once in the product ledger
- selection survives pagination and bulk printing keeps each order language
- customer contact permissions in UI, JSON and CSV for owner
- customer contact permissions in UI, JSON and CSV for sales
- filtered exports include a UTF-8 BOM on all three downloads
- moderate multiple reviews, search newsletter and unsubscribe

### [screenshots.spec.ts](../e2e/screenshots.spec.ts) (4)

- screenshot evidence (en, 390px)
- screenshot evidence (en, 1280px)
- screenshot evidence (ar, 390px)
- screenshot evidence (ar, 1280px)
