# Dashboard Phase 3

## Routing and contract

All admin areas use the real API by default. Phase 3 connects summary metrics, orders, invoices and packing slips, customers, reviews, newsletter, settings and cache refresh, staff and audit. Auth, catalog, inventory, media, merchandising and promotion routes remain live. No area requires mock data. NEXT_PUBLIC_MOCK_AREAS retains per-area overrides. NEXT_PUBLIC_USE_MOCKS=1 selects the standalone demo.

See the [numbered contract changes](api-contract.md#phase-3-changes) and [deployment notes](../README.md#phase-3-deployment-and-verification). The checked-in generated declarations come from the backend admin OpenAPI document. The API layer uses those types alongside narrower UI models.

## Access and password recovery

Owner, Admin, SalesManager and Warehouse see full delivery contacts. The first three can also read customer contacts. Warehouse and ContentEditor receive 403 for the directory and its CSV. No seeded role can view a redacted directory. Order exports exclude phones and addresses. ContentEditor cannot read orders.

The backend requires an initial password when creating staff. The form generates an unshown random value. The Owner sends the reset email as a separate confirmed action. Issuance invalidates sessions, while the prior password stays valid until completion. The public page explains the shared wrong, used or expired code response, the five-attempt and five-minute limits, and how to request a replacement. The test uses an isolated database and the pending encrypted outbox entry, without sending mail.

## Verification

17 seeded Playwright tests, 143 mock Playwright tests and 64 unit tests passed.

[Test inventory](PHASE_3_TESTS.md) · [Local full-size gallery](../evidence/live/index.html)

The live tests run through HTTPS Next.js rewrites against the Development API with a separate local PostgreSQL 17 cluster. They check the HttpOnly cookie and confirm that document.cookie, localStorage and sessionStorage expose no session value. The operations suite exercises shipping, delivery, invoice printing, stock restoration, quote changes with fee restoration, exports, permissions, audit records and one-time reset. The gallery test found a crash on an empty customer last-order date. The directory now shows a dash.

## Real API screenshots

The PNG files and gallery are local evidence, ignored by Git. Run the live tests with UPPING_SCREENSHOTS=1 and then node scripts/live-gallery.mjs to regenerate them.

| Screen | English 390 | Arabic 390 | English 1280 | Arabic 1280 |
| --- | --- | --- | --- | --- |
| Orders | [en-390](../evidence/live/orders-en-390.png) | [ar-390](../evidence/live/orders-ar-390.png) | [en-1280](../evidence/live/orders-en-1280.png) | [ar-1280](../evidence/live/orders-ar-1280.png) |
| Customers | [en-390](../evidence/live/customers-en-390.png) | [ar-390](../evidence/live/customers-ar-390.png) | [en-1280](../evidence/live/customers-en-1280.png) | [ar-1280](../evidence/live/customers-ar-1280.png) |
| Settings | [en-390](../evidence/live/settings-en-390.png) | [ar-390](../evidence/live/settings-ar-390.png) | [en-1280](../evidence/live/settings-en-1280.png) | [ar-1280](../evidence/live/settings-ar-1280.png) |
| Staff | [en-390](../evidence/live/staff-en-390.png) | [ar-390](../evidence/live/staff-ar-390.png) | [en-1280](../evidence/live/staff-en-1280.png) | [ar-1280](../evidence/live/staff-ar-1280.png) |
| Audit log | [en-390](../evidence/live/audit-log-en-390.png) | [ar-390](../evidence/live/audit-log-ar-390.png) | [en-1280](../evidence/live/audit-log-en-1280.png) | [ar-1280](../evidence/live/audit-log-ar-1280.png) |
| Reset password | [en-390](../evidence/live/reset-password-en-390.png) | [ar-390](../evidence/live/reset-password-ar-390.png) | [en-1280](../evidence/live/reset-password-en-1280.png) | [ar-1280](../evidence/live/reset-password-ar-1280.png) |

## Deployment limits

The backend disables Turnstile in Development. Production challenge verification, Vercel proxy IP handling, R2 delivery and external email delivery were not exercised locally. Configure the public media origin, challenge key and server-only shared secret before deployment. No deployment or production data change was made.
