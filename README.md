# Upping Admin

Standalone staff dashboard for Upping. Node 20.19+ is required.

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

For reproducible error-state tests set `UPPING_TEST_MOCK_ERRORS=1` on the local server and send the test-only header `x-upping-mock-error: 1`. This replaces unpredictable random mock failures.

## Real API

Set `NEXT_PUBLIC_USE_MOCKS=0`, `API_URL` to the ASP.NET Core API origin, and `ADMIN_SESSION_COOKIE` to the agreed Identity cookie name. Next.js rewrites the same-origin `/api/admin/v1` requests to the backend. The typed API modules own the endpoint paths and response types. Confirm operation paths, DTOs and permission names against OpenAPI when available. Keep the first-party cookie path set to `/` so Next.js Proxy can check its presence. The backend remains responsible for authentication and authorization.

## Development dependencies

Fontsource serves Cairo and Inter locally. The React Hook Form resolver integrates Zod with field errors. Testing uses Vitest, React Testing Library, Playwright, axe and Lighthouse as requested. Tailwind runs through its Turbopack integration, matching the storefront setup.

```sh
npm run lint
npm run typecheck
npm test
npm run test:e2e
```
