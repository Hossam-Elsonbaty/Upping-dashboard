# Product tools D1 and D2

Implemented in the dashboard. The backend and storefront projects were left unchanged.

## Verification

A copied backend binary ran against an isolated local PostgreSQL cluster seeded with synthetic data. No production catalog was used.

- Vitest — 70 passed across 15 files.
- Playwright — 9 workflow tests passed. The WCAG and overflow test passed separately, for 10 distinct tests.
- Generated API types check, TypeScript and changed-file ESLint passed.
- Mobile Lighthouse 13.7.0 — accessibility 100 on all four pages. Performance scores were 72, 73, 72 and 72 for import, update, bulk edit and website price list. These are local development-server measurements.

### Playwright tests

1. Import preview, refresh, apply and download report
2. Excel update shows field diff and applies without changing stock
3. Bulk grid highlights changes, warns and saves
4. Bulk conflict retains the failed row
5. Export downloads Arabic and English sheets with matching directions
6. Owner previews website list with warning and typed confirmation
7. Role permissions hide import and owner settings
8. Content editor and warehouse cannot view private prices
9. Publish readiness filters include missing price
10. Product tools fit mobile and desktop and pass WCAG checks

The export test was rerun after adding browser download assertions and passed.

## Screenshots

| Screen | English 390 | English 1280 | Arabic 390 | Arabic 1280 |
| --- | --- | --- | --- | --- |
| import-preview | [en-390](../evidence/product-tools/import-preview-en-390.png) | [en-1280](../evidence/product-tools/import-preview-en-1280.png) | [ar-390](../evidence/product-tools/import-preview-ar-390.png) | [ar-1280](../evidence/product-tools/import-preview-ar-1280.png) |
| update-diff | [en-390](../evidence/product-tools/update-diff-en-390.png) | [en-1280](../evidence/product-tools/update-diff-en-1280.png) | [ar-390](../evidence/product-tools/update-diff-ar-390.png) | [ar-1280](../evidence/product-tools/update-diff-ar-1280.png) |
| bulk-grid | [en-390](../evidence/product-tools/bulk-grid-en-390.png) | [en-1280](../evidence/product-tools/bulk-grid-en-1280.png) | [ar-390](../evidence/product-tools/bulk-grid-ar-390.png) | [ar-1280](../evidence/product-tools/bulk-grid-ar-1280.png) |
| export-dialog | [en-390](../evidence/product-tools/export-dialog-en-390.png) | [en-1280](../evidence/product-tools/export-dialog-en-1280.png) | [ar-390](../evidence/product-tools/export-dialog-ar-390.png) | [ar-1280](../evidence/product-tools/export-dialog-ar-1280.png) |
| website-preview | [en-390](../evidence/product-tools/website-preview-en-390.png) | [en-1280](../evidence/product-tools/website-preview-en-1280.png) | [ar-390](../evidence/product-tools/website-preview-ar-390.png) | [ar-1280](../evidence/product-tools/website-preview-ar-1280.png) |

## Backend changes requested

- Mark the selected website price column in the exported workbook with the localized “Shown on website” label. The current export highlights the header in green. Preserve the importable header text, for example by using an Excel cell comment or a separate legend.
- Correct the OpenAPI PATCH /products/bulk request schema to describe the public BulkChange array. It currently describes the internal GridMutation shape. The dashboard uses the wire shape accepted by the endpoint.
- Document the optional permission-dependent cost and tier fields in grid responses. The dashboard handles their absence.
- If clearing cost or public price is required in the grid, expose explicit nullable update semantics. The current PATCH treats null as no change, so the UI prevents clearing an existing value.

## Decisions and limits

- B4 was available in the contract and the Owner preview, warning, typed confirmation and apply were verified on the isolated seed. The test restores the public list afterward.
- The export dialog identifies the selected website list. The workbook uses the backend's green highlight pending the requested label enhancement.
- The wizard stores its short-lived session draft in sessionStorage and removes cost and tier values from the stored sample. The server remains authoritative.
- Screenshots and tests use synthetic data. The 3,736-row private workbook was unavailable and was not committed.

