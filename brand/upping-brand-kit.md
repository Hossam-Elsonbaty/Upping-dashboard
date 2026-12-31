# Upping — Brand Kit for the Website, Dashboard and Emails

This kit replaces the old burgundy, blush and cream look everywhere. The storefront, the dashboard and the emails must use **only** the tokens below. The three brand colors come from the owner's palette board; every other value is derived from them and checked for contrast.

## 1. Logo

The files (the owner supplied four PNGs; check the mapping by opening them):

| File | What it is | Use it on |
|---|---|---|
| `Logo-1.png` | wordmark in Deep Forest Green | sand, white and gold backgrounds (header, login pages, invoices, light emails) |
| `logo-2.png` | wordmark in Antique Gold | **deep green backgrounds only** (gold on light backgrounds fails contrast) |
| `Logo-3.png` | wordmark in Warm Sand Beige | deep green backgrounds, dark photo overlays (footer, hero, dashboard sidebar) |
| `Color.png` | the palette board | reference only, do not ship |

Rules
- Never recolor, stretch, outline, add shadows, rotate or place the logo on a busy photo without a deep green overlay. Do not mirror it in Arabic pages: it is a Latin wordmark and stays the same.
- Clear space around the logo: at least the height of the leaf. Minimum width: 96 px on screen. Below that use the compact mark.
- **Prefer vector.** If the owner provides an SVG, use it as an inline component `<Logo variant="green | beige | gold" />` (`fill: currentColor` for the single-color versions). If only the PNGs exist: crop the empty margins, export two sizes (about 360 and 720 px wide) as WebP and PNG, never upscale, and leave a TODO to replace them with SVG.
- **Compact mark:** the leaf with the arrow, cropped from the logo, for the favicon and app icons.
- Header: green logo on sand. Footer, announcement bar and dashboard sidebar: beige logo on deep green. Gold surfaces: green logo.

## 2. Colors (design tokens)

Brand colors, used **unmodified** for large surfaces, buttons and the logo background:

| Token | Hex | Role |
|---|---|---|
| `green-900` | `#0F2B21` | Deep Forest Green: brand dark, primary text, primary buttons, footer, dashboard sidebar |
| `gold-500` | `#B89B5E` | Antique Gold: accent, badges, lines, icons on dark |
| `sand-100` | `#EAE4D5` | Warm Sand Beige: brand light surface, section backgrounds |

Derived tokens (create exactly these names in Tailwind and CSS variables; no hard-coded hex values in components):

| Token | Hex | Use |
|---|---|---|
| `sand-50` | `#F8F6F0` | default page background |
| `sand-200` | `#DCD3BC` | decorative dividers and card borders (not for input borders) |
| `sand-300` | `#C9BD9C` | stronger decorative borders |
| `white` | `#FFFFFF` | cards and inputs on sand |
| `green-800` | `#1A3F31` | hover and pressed on green, active sidebar item |
| `green-700` | `#2A5642` | secondary green, chart color |
| `green-100` | `#DDE7E1` | selected chips and light green tint |
| `green-50` | `#EEF3F0` | subtle hover rows |
| `gold-300` | `#D6C193` | gold text and icons on dark green, focus ring on dark |
| `gold-600` | `#9A8049` | rating stars and decorative gold on light |
| `gold-700` | `#6F5A2A` | gold **text** on light backgrounds (sale price, links) |
| `gold-100` | `#F2EAD6` | gold tint background |
| `ink-2` | `#43584D` | secondary text |
| `muted` | `#52655A` | helper text, placeholders |
| `border-input` | `#6F8377` | input and control borders |
| `success` / `success-bg` | `#2B6E4B` / `#E1EFE6` | success (icon and text always shown) |
| `warning` / `warning-bg` | `#8A5200` / `#F6E6BF` | warning and the "Test environment" ribbon |
| `error` / `error-bg` | `#A33A2B` / `#F6DDD8` | errors |
| `info` / `info-bg` | `#2D5B7A` / `#DEEAF2` | info |

Contrast checked (WCAG ratios; text needs 4.5, large text and UI parts need 3):

| Pair | Ratio |
|---|---:|
| `green-900` on `sand-50` / `sand-100` / white | 14.0 / 11.9 / 15.1 |
| `sand-100` on `green-900` / `green-800` | 11.9 / 9.2 |
| `gold-500` on `green-900` | 5.7 |
| `gold-300` on `green-900` / `green-800` | 8.6 / 6.6 |
| `green-900` on `gold-500` (gold buttons and badges) | 5.7 |
| `gold-700` on `sand-50` / `sand-100` / white | 6.1 / 5.2 / 6.6 |
| `ink-2` on `sand-100` | 6.0 |
| `muted` on `sand-100` / `sand-50` | 4.9 / 5.8 |
| `border-input` on `sand-50` / white / `sand-100` | 3.4 / 3.7 / 3.2 |
| `success`, `warning`, `error`, `info` on their `-bg` | 5.2 / 5.2 / 5.1 / 5.9 |

**Never** use `gold-500` as text or as the only mark of meaning on sand or white (it is 2.1 to 2.7). On light surfaces, gold is decorative (lines, ornaments) or uses `gold-600` / `gold-700`. Status always has an icon and words, never color alone.

## 3. Typography

- Latin body and UI: **Inter** (keep).
- Arabic everywhere, headings included: **Cairo** (keep).
- **Storefront English headings only:** add one serif display family to echo the logo's soft, high-contrast letterforms (try Fraunces first, then DM Serif Display; choose one, two weights at most, Latin subset, `font-display: swap`, via `next/font`). Keep the size scale already agreed (larger fonts on all screens).
- **Dashboard:** Inter and Cairo only, no serif.

## 4. Component mapping

Storefront
- Page background `sand-50`; sections alternate `sand-50`, `sand-100` and `green-900` (footer, newsletter, announcement bar).
- Primary button: `green-900` background, `sand-100` text, hover `green-800`. Secondary: outline `green-900`. **On dark green sections the primary button is `gold-500` with `green-900` text** (this fixes the invisible Subscribe button).
- Links: `green-900` underlined, or `gold-700` for emphasis; on dark green `gold-300`.
- Discount badge: `gold-500` background, `green-900` text. Sale price: `gold-700`. Compare-at price: `muted`, struck through. Rating stars: `gold-600` with the number beside them.
- Selected size chip and active filter: `green-100` background, `green-900` border. Product card: white, `sand-200` border.
- Hero banner overlays: gradients from `green-900` with transparency, never black or pink.
- Focus ring: 2 px `green-900` with a 2 px `sand-50` offset on light surfaces; 2 px `gold-300` on dark surfaces.
- Toasts: `green-900` with `sand-100` text; semantic toasts use the status tokens with an icon.
- Mobile tab bar: `sand-100` with `green-900` icons; the active item has a gold indicator and a bold label.
- The "Test environment" ribbon keeps the **warning** colors on purpose, so it is not mistaken for branding. The WhatsApp button stays WhatsApp green.

Dashboard
- Sidebar `green-900`, beige logo, items `sand-100`; active item `green-800` with a `gold-500` edge; top bar `sand-50`; content `sand-50`; tables and cards white with `sand-200` borders.
- Primary buttons `green-900`; accent and highlights `gold`; destructive actions use `error`.
- Charts: `green-700`, `gold-500`, `green-900`, `gold-700`, `sand-300` (each series also distinguished by labels or patterns, not color alone).
- Login page: `green-900` side or full background with the beige logo.
- Invoices, packing slips and print pages: the green logo, black text, no colored backgrounds (print friendly).

Emails
- White body on `sand-100` surround, header with the green logo as a **PNG hosted on the media domain** (many email clients do not support SVG), buttons `green-900` with `sand-100` text, footer `green-900` with `sand-100` text. Arabic emails right-to-left. Inline CSS and absolute URLs only.

## 5. Icons, favicon, social

- Favicon set from the compact mark on `green-900`: 16, 32, 180 (Apple touch), 192 and 512 px, plus `manifest.webmanifest` with `theme_color` `#0F2B21` and `background_color` `#EAE4D5`.
- Open Graph and Twitter image, 1200×630: `green-900` background, beige logo centered.
- The browser `theme-color` meta is `#0F2B21`.

## 6. Photography and tone (for later content)

Warm, natural and calm: products on sand, stone and green backgrounds, soft daylight, plants and leaves, no pink or neon. Banner text in beige or green only.

## 7. Rules for every agent

1. Put the colors in one place: CSS variables plus the Tailwind theme. Remove the old burgundy, blush and cream tokens and every hard-coded hex or old color class. A grep for the old hex values and old token names must return nothing.
2. Add a unit test that computes the contrast of every text and background pair defined in section 2 and fails below 4.5 (text) or 3 (UI parts).
3. axe color-contrast must pass on every page in both languages, including open menus, dialogs, toasts and error states.
4. Take before and after screenshots at 390 px and 1280 px, in English and Arabic, and list any place where the new colors needed a decision.
5. Do not change layout, features or copy in this task, except replacing the text wordmark with the logo.
