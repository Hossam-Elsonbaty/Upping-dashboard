import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

const directory = "evidence/live";
const screens = {
  orders: "Orders",
  customers: "Customers",
  settings: "Store settings",
  staff: "Staff",
  "audit-log": "Audit log",
  "reset-password": "Reset password",
  login: "Sign in",
  profile: "Staff profile",
  products: "Products",
  "product-form": "Product details",
  images: "Product images",
  variants: "Variants and effective prices",
  stock: "Stock and movements",
  categories: "Categories",
  brands: "Brands",
  media: "Media library",
  banners: "Banners",
  "banner-editor": "Banner editor",
  announcements: "Announcements",
  "offer-preview": "Offer preview",
  offers: "Active offer",
  "promo-codes": "Promo codes",
};

const cards = [];
for (const [slug, title] of Object.entries(screens)) {
  const figures = [];
  for (const width of [390, 1280]) {
    for (const language of ["en", "ar"]) {
      const src = `${slug}-${language}-${width}.png`;
      const file = await readFile(join(directory, src));
      const meta = await sharp(file).metadata();
      if (meta.width !== width || meta.height < 800 || meta.format !== "png") throw new Error(src);
      const label = (language === "en" ? "English" : "العربية") + " · " + width + "px";
      figures.push(`<a href="${src}"><span>${label}</span><img src="${src}" loading="lazy" alt="${title} · ${label}"></a>`);
    }
  }
  cards.push(`<section id="${slug}"><h2>${title}</h2><div>${figures.join("")}</div></section>`);
}
const links = Object.entries(screens).map(([slug, title]) => `<a href="#${slug}">${title}</a>`).join("");
await writeFile(join(directory, "index.html"), `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Upping · Phase 3 dashboard</title>
<style>
*{box-sizing:border-box}body{max-width:1460px;margin:auto;padding:3vw;background:#fbf7f3;color:#32202a;font:16px/1.5 system-ui,sans-serif}
h1{line-height:1.12;font-size:clamp(2rem,4vw,3.8rem);letter-spacing:-.04em;margin:.5em 0}
h2{margin:0 0 1rem}a{color:#7c303e;font-weight:600}nav{display:flex;flex-wrap:wrap;gap:.55rem 1.25rem;margin:1.5rem 0 3rem}
section{padding:2rem 0;border-top:1px solid #d6c2c4}section div{display:grid;grid-template-columns:1fr 1fr 2fr 2fr;gap:1rem;align-items:start}
section a{background:white;border-radius:.7rem;overflow:hidden;border:1px solid #e6d8d4;text-decoration:none;display:block}
a:hover,a:focus{outline:2px solid currentColor}span{display:block;padding:.75rem}img{display:block;width:100%;height:auto}
@media(max-width:850px){section div{grid-template-columns:1fr 1fr}section a:nth-child(n+3){grid-column:span 2}}
</style>
<header><strong>UPPING / DASHBOARD / PHASE 3</strong><h1>Seeded API screens</h1>
<p>22 screens in English and Arabic at 390px and 1280px. Select a capture to open the full PNG.</p><nav>${links}</nav></header>
<main>${cards.join("")}</main></html>`);
console.log("Verified", cards.length * 4, "screenshots in", directory);
