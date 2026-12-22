# Dashboard live verification

## Result

The full Playwright live suite passed **28/28**, with **0 failed and 0 skipped**, in 4.8 minutes on one fresh isolated PostgreSQL seed of 5,000 synthetic products plus the demo data. The backend development rate-limit multiplier was used. Global setup signs in once per role and writes ignored storage states. The login test starts signed out.

The dashboard API types were regenerated from the updated admin OpenAPI document and checked. The website list marker was verified in the bilingual export and bulk grid. Product names are grouped by the new productId when editing variants.

## Scale measurements

| Action | Time |
| --- | ---: |
| 3,700-row import preview | 2.881 s |
| Import apply | 6.467 s |
| 500-row Excel update preview | 2.180 s |
| Excel update apply | 1.104 s |
| 100 grid inputs, browser event processing | 0.277 s |
| Grid settled, including debounce | 0.719 s |
| Grid save, 100 rows | 0.614 s |

The import created 3,700 products, with 45 warnings and zero errors. The preview timer ticked 52 times. Warning page 2 returned 20 items. The XLSX report downloaded successfully at 75,942 bytes.

The previous sequential Playwright fill measurement was 10.609 s. The new browser-side input-event benchmark measures 100 edits in one browser task, followed by a 400 ms settling window. It recorded one grid commit taking 9 ms, and two long tasks totaling 426 ms. These methods differ, so the timings are not a direct speedup ratio. The new measurement covers browser processing and debounce, and excludes 100 automation round trips.

[Raw measurements](../evidence/product-tools/scale-results.json)

## Failure investigation

The last failing full run reported 22 passed and 6 failed. All six passed in the final run.

- Admin navigation, SalesManager navigation, ContentEditor navigation and Warehouse navigation each cleared the locale cookie while switching roles. The test restores English and checks the actual 403 screen.
- Owner reset email needed the isolated local database connection for the outbox helper. The final run supplied it explicitly.
- Product tools WCAG checks found an Arabic badge label mismatch. The visible count now sits outside the link and is hidden from assistive technology while the link announces the count.

An earlier run had 17 passed, 1 failed and 10 skipped because the operations suite's shared order setup selected a variant that checkout rejected. The fixture now checks checkout availability before placing the order. Another run had 13 passed, 5 failed and 10 skipped. Signed-in login state, grid change timing and missing CSRF origins accounted for the other failures. The earlier 6-failure/11-skipped run also encountered media selection and rate limits. Its individual failure records were unavailable in the retained report.

## API requirements

No additional backend changes are required for the verified workflows. The new productId and export marker are present. The local test runner needs the isolated API URL, role credentials, HTTPS certificate files and UPPING_TEST_DB for the reset helper. No system certificate trust changes were made.

## Screenshots

Each row links to Arabic and English captures at both requested widths.

| Screen | Arabic | English |
| --- | --- | --- |
| export-dialog | [390](../evidence/product-tools/export-dialog-ar-390.png) · [1280](../evidence/product-tools/export-dialog-ar-1280.png) | [390](../evidence/product-tools/export-dialog-en-390.png) · [1280](../evidence/product-tools/export-dialog-en-1280.png) |
| import-preview | [390](../evidence/product-tools/import-preview-ar-390.png) · [1280](../evidence/product-tools/import-preview-ar-1280.png) | [390](../evidence/product-tools/import-preview-en-390.png) · [1280](../evidence/product-tools/import-preview-en-1280.png) |
| update-diff | [390](../evidence/product-tools/update-diff-ar-390.png) · [1280](../evidence/product-tools/update-diff-ar-1280.png) | [390](../evidence/product-tools/update-diff-en-390.png) · [1280](../evidence/product-tools/update-diff-en-1280.png) |
| bulk-grid | [390](../evidence/product-tools/bulk-grid-ar-390.png) · [1280](../evidence/product-tools/bulk-grid-ar-1280.png) | [390](../evidence/product-tools/bulk-grid-en-390.png) · [1280](../evidence/product-tools/bulk-grid-en-1280.png) |
| website-preview | [390](../evidence/product-tools/website-preview-ar-390.png) · [1280](../evidence/product-tools/website-preview-ar-1280.png) | [390](../evidence/product-tools/website-preview-en-390.png) · [1280](../evidence/product-tools/website-preview-en-1280.png) |

## Live tests

- Staff login, /me permissions, HttpOnly session, live routes and logout
- Reject corrupt media and show the server validation inline
- Create a linked two-image banner and move it up
- Create a promo, map a duplicate code to its field and read usage
- Two variants, uploaded images, stock, sale and offer wizard match the store through end
- Create categories, brands and an announcement and load the live catalog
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
- 3,700-row wizard, 500-row Excel update and 100-row bulk save
- Import preview, refresh, apply and download report
- Excel update shows field diff and applies without changing stock
- Bulk grid highlights changes, warns and saves
- Bulk conflict retains the failed row
- Export downloads Arabic and English sheets with matching directions
- Owner previews website list with warning and typed confirmation
- Role permissions hide import and owner settings
- Content editor and warehouse cannot view private prices
- Publish readiness filters include missing price
- Product tools fit mobile and desktop and pass WCAG checks
