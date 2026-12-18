# Dashboard integration report · 13 December 2026

The dashboard now defaults to a hybrid setup. The [run guide](../README.md#real-api) covers HTTPS, trusted certificates, allowed origins, environment flags and the two separate Playwright commands.

| Source | Areas |
|---|---|
| ASP.NET API | Staff login, session and permissions, password change, logout, products, variants, images, inventory adjustments and movement history, categories, brands, media, banners, announcements, offer targets, preview, save and end, promo codes and redemption history |
| Local mocks | Dashboard summary, orders, customers, reviews, newsletter, settings including manual cache refresh, staff administration and audit log |
| Store API | Published product prices, banner product lookup, seed images and public media |

`NEXT_PUBLIC_MOCK_AREAS=orders,customers,reviews,newsletter,settings,staff,audit,dashboard` selects these mocks. `NEXT_PUBLIC_USE_MOCKS=1` keeps the whole dashboard on mocks. Rebuild after changing routing. Mixed mode requires real authentication. Mock data stays separate, so the mock summary and audit log do not reflect live activity.

## Verification

| Suite | Result |
|---|---:|
| Vitest, including six new cases | 61 passed |
| Existing mock Playwright tests | 143 passed |
| Seeded API Playwright tests | 6 passed |
| **Total** | **210 passed** |

Lint and both production builds passed. The hybrid build manifest includes ten live admin rewrites plus the API fallback. The mock suite used a 90-second case timeout on the final run. A first run exposed an order-search timer that could interrupt a link transition. Cancelling the pending search when following a link fixed the failure. The final 403 session-state check was added after the full mock run and verified by Vitest and the hybrid build.

[Full test names by suite and file](PHASE_2_TESTS.md) · [Live Playwright source](../e2e-live/dashboard.spec.ts)

The browser runs used installed Chrome. The real server ran with Development settings, a temporary HTTPS certificate and a separate PostgreSQL 17.6 cluster. The seed included 24 products, 32 variants, 13 media assets, 7 categories, 3 brands and 3 banners. Test writes stayed in isolated databases. The dashboard origin was `https://localhost:4175`. The Next proxy trusted the local API certificate and served relative URLs. A different origin returned 403 and left the session valid. An invalid login returned 401 inline. After logout, both /auth/me and a mocked orders request returned 401. The dashboard presented the session-expired dialog and retained the product return path.

**Session evidence.** Login returned only id, name, email, role and permissions. GET /auth/me matched that identity. The browser cookie was `__Host-upping-staff`, Secure, HttpOnly, SameSite=Lax and scoped to /. Page JavaScript could read neither the staff cookie nor its value in document.cookie, localStorage or sessionStorage. All eight mock areas accepted the live session. No authentication state or traces were saved by the live tests.

**Form evidence.** The API rejected a corrupt PNG, a duplicate variant SKU and a duplicate promo code. The dashboard showed errors by the upload, variant and code inputs. Stock underflow was associated with the quantity field. The test then added 12 units, checked the ledger and saved a sale without reloading. The banner test used two media IDs, a category slug and a reorder PATCH, then read back the changed sort order.

## Effective price comparison

The test matched each variant ID on the same saved Jasmine Cleanser against `GET /api/store/v1/products/{slug}`. All prices are EGP.

| Variant | Base | Saved sale or base | Preview after 25% | Product form during offer | Store during offer | Form and store after end |
|---|---:|---:|---:|---:|---:|---:|
| 50 ml | 200.50 | 175.25 | 150.38 | 150.38 | 150.38 | 175.25 |
| 100 ml | 300.00 | 300.00 | 225.00 | 225.00 | 225.00 | 300.00 |

Preview left store prices unchanged. The 25% discount applied independently to the base price. The first variant rounded from 150.375 to 150.38. The form keeps editable values separate from the saved public prices. Hidden products have no public price to compare.

## Contract and limits

The [13 numbered contract changes and clarifications](api-contract.md#phase-2-changes-and-clarifications) cover routing, session and permissions, paging, versioned product writes, inventory, taxonomy, media, content links and schedules, pricing and offers, promo redemption, cache and errors. Phase 2 retained the Phase 1b admin shapes. The contract includes a typed read of the store product projection, bringing the dashboard inventory to 68 functions.

The live browser suite uses the seeded Owner. Restricted-role navigation is covered in mock tests. The backend report supplies the restricted-role API checks. The local run did not exercise a deployed reverse proxy, storefront cache callback or storefront UI. Next dev flagged a seed hero thumbnail as a possible eager-loading improvement. The media placeholders come from the demo seed. The order badge in the screenshots is mocked. Local evidence is ignored by Git and can be regenerated with the [live suite](../README.md#live-browser-suite). No deployment was made.

## Screenshots

[Open the local gallery](../evidence/live/index.html) · 16 screens × 2 languages × 2 widths. Each PNG is a full-page capture. Wide tables scroll horizontally within the mobile screen.

| Screen | English 390 | Arabic 390 | English 1280 | Arabic 1280 |
|---|---|---|---|---|
| Staff login | [PNG](../evidence/live/login-en-390.png) | [PNG](../evidence/live/login-ar-390.png) | [PNG](../evidence/live/login-en-1280.png) | [PNG](../evidence/live/login-ar-1280.png) |
| Staff profile | [PNG](../evidence/live/profile-en-390.png) | [PNG](../evidence/live/profile-ar-390.png) | [PNG](../evidence/live/profile-en-1280.png) | [PNG](../evidence/live/profile-ar-1280.png) |
| Products | [PNG](../evidence/live/products-en-390.png) | [PNG](../evidence/live/products-ar-390.png) | [PNG](../evidence/live/products-en-1280.png) | [PNG](../evidence/live/products-ar-1280.png) |
| Product form | [PNG](../evidence/live/product-form-en-390.png) | [PNG](../evidence/live/product-form-ar-390.png) | [PNG](../evidence/live/product-form-en-1280.png) | [PNG](../evidence/live/product-form-ar-1280.png) |
| Variants and effective prices | [PNG](../evidence/live/variants-en-390.png) | [PNG](../evidence/live/variants-ar-390.png) | [PNG](../evidence/live/variants-en-1280.png) | [PNG](../evidence/live/variants-ar-1280.png) |
| Product images | [PNG](../evidence/live/images-en-390.png) | [PNG](../evidence/live/images-ar-390.png) | [PNG](../evidence/live/images-en-1280.png) | [PNG](../evidence/live/images-ar-1280.png) |
| Stock and ledger | [PNG](../evidence/live/stock-en-390.png) | [PNG](../evidence/live/stock-ar-390.png) | [PNG](../evidence/live/stock-en-1280.png) | [PNG](../evidence/live/stock-ar-1280.png) |
| Categories | [PNG](../evidence/live/categories-en-390.png) | [PNG](../evidence/live/categories-ar-390.png) | [PNG](../evidence/live/categories-en-1280.png) | [PNG](../evidence/live/categories-ar-1280.png) |
| Brands | [PNG](../evidence/live/brands-en-390.png) | [PNG](../evidence/live/brands-ar-390.png) | [PNG](../evidence/live/brands-en-1280.png) | [PNG](../evidence/live/brands-ar-1280.png) |
| Media library | [PNG](../evidence/live/media-en-390.png) | [PNG](../evidence/live/media-ar-390.png) | [PNG](../evidence/live/media-en-1280.png) | [PNG](../evidence/live/media-ar-1280.png) |
| Banner order | [PNG](../evidence/live/banners-en-390.png) | [PNG](../evidence/live/banners-ar-390.png) | [PNG](../evidence/live/banners-en-1280.png) | [PNG](../evidence/live/banners-ar-1280.png) |
| Banner editor | [PNG](../evidence/live/banner-editor-en-390.png) | [PNG](../evidence/live/banner-editor-ar-390.png) | [PNG](../evidence/live/banner-editor-en-1280.png) | [PNG](../evidence/live/banner-editor-ar-1280.png) |
| Announcements | [PNG](../evidence/live/announcements-en-390.png) | [PNG](../evidence/live/announcements-ar-390.png) | [PNG](../evidence/live/announcements-en-1280.png) | [PNG](../evidence/live/announcements-ar-1280.png) |
| Offer preview | [PNG](../evidence/live/offer-preview-en-390.png) | [PNG](../evidence/live/offer-preview-ar-390.png) | [PNG](../evidence/live/offer-preview-en-1280.png) | [PNG](../evidence/live/offer-preview-ar-1280.png) |
| Offers | [PNG](../evidence/live/offers-en-390.png) | [PNG](../evidence/live/offers-ar-390.png) | [PNG](../evidence/live/offers-en-1280.png) | [PNG](../evidence/live/offers-ar-1280.png) |
| Promo codes | [PNG](../evidence/live/promo-codes-en-390.png) | [PNG](../evidence/live/promo-codes-ar-390.png) | [PNG](../evidence/live/promo-codes-en-1280.png) | [PNG](../evidence/live/promo-codes-ar-1280.png) |
