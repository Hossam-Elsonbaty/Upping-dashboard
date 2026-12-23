# Dashboard launch environment

Configure these values in the dashboard deployment. Public values are embedded at build time. Use distinct secrets in each environment and never commit real values.

| Variable | Used by | Production | Example | Matching service |
|---|---|---|---|---|
| API_URL | Next rewrites | Required | https://api.example.com | Backend public origin |
| PROXY_SHARED_SECRET | Server proxy | Required | example-32-character-placeholder-only | Backend Http:ProxySharedSecret |
| NEXT_PUBLIC_STOREFRONT_URL | Store links | Required | https://store.example.com | Store NEXT_PUBLIC_SITE_URL |
| NEXT_PUBLIC_MEDIA_URL | Image allowlist and CSP | Required | https://media.example.com | Backend Storage:CloudflareR2:PublicUrl |
| NEXT_PUBLIC_TURNSTILE_SITE_KEY | Login challenge | Required | example-site-key | Backend Turnstile:Secret from the same widget |
| NEXT_PUBLIC_USE_MOCKS | Mock routing | Must be unset or 0 | 0 | — |
| NEXT_PUBLIC_MOCK_AREAS | Per-area routing | Must be empty | empty | — |
| ADMIN_REAL_GROUPS | Legacy routing | Must be empty | empty | — |
| NODE_ENV | Next runtime | Platform supplied | production | — |
| NEXT_PUBLIC_APP_ENV | Deployment mode | production | staging or production | Storefront deployment |
| VERCEL | Trusted forwarding | Platform supplied | 1 | Vercel |
| VERCEL_ENV | Mock store namespace | Platform supplied | production | Vercel |
| VERCEL_PROJECT_ID | Mock store namespace | Platform supplied | example-project | Vercel |
| VERCEL_URL | Preview mock namespace | Platform supplied | example.vercel.app | Vercel |
| UPSTASH_REDIS_REST_URL / KV_REST_API_URL | Hosted mock storage | Development only | https://redis.example.com | Redis |
| UPSTASH_REDIS_REST_TOKEN / KV_REST_API_TOKEN | Hosted mock storage | Development only | example-placeholder | Redis |
| UPPING_TEST_MOCK_ERRORS | Mock error tests | Development only | 1 | — |
| UPPING_OWNER_EMAIL | Live tests | Optional | owner@upping.test | Seeded API |
| UPPING_OWNER_PASSWORD | Live tests | Test only | example-placeholder | Seeded API |
| UPPING_TEST_DB | Outbox test helper | Test only | Host=localhost;Database=verification | Disposable API database |
| UPPING_TEST_KEYS | Outbox test helper | Optional | D:/test/keys | Test API data protection keys |
| UPPING_SCREENSHOTS | Live test capture | Optional | 1 | — |
| PLAYWRIGHT_CHANNEL | Browser tests and smoke | Optional | chrome | — |
| PLAYWRIGHT_USE_BUILD | Mock browser tests | Optional | 1 | — |
| SMOKE_BASE_URL | Smoke runner | Optional with --base-url | https://dashboard.example.com | Dashboard origin |
| SMOKE_DASHBOARD_EMAIL / SMOKE_DASHBOARD_PASSWORD | Authenticated smoke | Test only | example-placeholder | Dedicated backend staff account |
| SMOKE_LOCAL_TLS | Local smoke browser | Local only | 1 | — |
| SMOKE_CUSTOMER_EMAIL / SMOKE_CUSTOMER_PASSWORD | Opt-in store smoke | Test only | smoke@example.com / example-placeholder | Dedicated store account |
| SMOKE_DASHBOARD_URL / SMOKE_OWNER_EMAIL / SMOKE_OWNER_PASSWORD | Opt-in store smoke | Test only | https://dashboard.example.com / owner@example.com / example-placeholder | Dashboard |
| SMOKE_ORDER_DATA | Opt-in store smoke | Test only | JSON checkout payload | Dedicated customer and available variant |

The dashboard must be hosted on its own HTTPS origin. Set the backend dashboard origin to exactly that origin and configure the Cloudflare widget for its hostname. Keep the proxy secret server-side and use at least 32 random characters. Do not set test credentials on the production deployment.

## Staging and production

Set `NEXT_PUBLIC_APP_ENV` in the relevant Vercel project under **Settings → Environment Variables**. Select the staging project or Preview/custom staging environment for `staging`, and the Production environment for `production`. Redeploy after changing the value because Next.js embeds public variables at build time.

The dashboard serves a disallow-all robots.txt in staging. Its private staff pages retain their existing noindex metadata and response header in every environment. The dashboard has no sitemap or environment ribbon.

The storefront deployment must independently use the same variable to provide its staging-only noindex metadata and `X-Robots-Tag`, disallow-all robots.txt, unavailable sitemap, and visible “Test environment” ribbon. Production storefront behavior should remain unchanged. The storefront’s global product cache tag is `products`. These storefront changes require the storefront owner's implementation and verification.

Run `npm run smoke -- --base-url=https://dashboard.example.com --kind=dashboard` with Playwright Chromium installed. The browser checks public login and reset pages and the same-origin API. Session cookie flags are checked when present. Set SMOKE_DASHBOARD_EMAIL and SMOKE_DASHBOARD_PASSWORD to also verify authenticated pages and session cookies. Without these values the authenticated checks are skipped.

