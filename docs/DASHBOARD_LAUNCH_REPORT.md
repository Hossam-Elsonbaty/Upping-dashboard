# Dashboard launch readiness

## Local verification

The Next production build passed with live routing and placeholder deployment values. A build with NEXT_PUBLIC_USE_MOCKS=1 failed as expected. The local HTTPS smoke run used the production dashboard build, a disposable seeded API and database, and a self-signed TLS terminator.

| Check | Result |
|---|---|
| Login and reset pages | 2 passed |
| Authenticated orders, customers, settings, staff, audit and products | 6 passed |
| API through dashboard proxy | 1 passed |
| Authenticated session cookie flags and logout | 1 passed |
| Browser console | 1 passed |
| Total | 11 passed, 0 failed |

The smoke runner uses domcontentloaded to avoid waiting for third-party widgets to become network idle. The authenticated run used a disposable Owner account. Local TLS certificate validation was disabled only in the smoke browser. The backend ran in Development against an isolated database.

## Launch blockers and deployment checks

- Supply the real HTTPS API, storefront and media origins and the shared proxy secret.
- Register the dashboard hostname with the production Turnstile widget and verify a real challenge. The local API disables challenge verification in Development.
- Confirm the backend permits the exact dashboard origin and accepts the shared proxy secret.
- Verify hosting preserves CSP, noindex and other security headers on the separate dashboard domain.
- Production deployment and live infrastructure were not tested. Run the authenticated smoke command against the deployed HTTPS origin before opening access.

See [LAUNCH_ENV.md](../LAUNCH_ENV.md) and [deployment guidance](DASHBOARD_DEPLOYMENT.md).
