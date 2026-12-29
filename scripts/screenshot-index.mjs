import { readFile, writeFile } from "node:fs/promises";

const phaseC = process.argv.includes("--phase-c");
const screens = phaseC ? [
  ["banners", "Banner list"],
  ["banner-editor", "Banner editor and both live previews"],
  ["announcements", "Announcement list"],
  ["announcement-editor", "Announcement editor"],
  ["offers", "Scheduled offers"],
  ["offer-details", "Offer wizard · Details"],
  ["offer-targets", "Offer wizard · Targets"],
  ["offer-schedule", "Offer wizard · Schedule"],
  ["offer-preview", "Offer wizard · Price preview"],
  ["promo-codes", "Promo codes"],
  ["promo-editor", "Promo code editor"],
  ["promo-usage", "Orders using a promo code"],
] : [
  ["home", "Dashboard home"],
  ["products", "Products list"],
  ["product-general", "Product · General"],
  ["product-variants", "Product · Variants and pricing"],
  ["product-images", "Product · Images"],
  ["product-ingredients", "Product · Ingredients"],
  ["product-stock", "Product · Stock"],
  ["product-seo", "Product · SEO"],
  ["categories", "Categories"],
  ["brands", "Brands"],
  ["media", "Media library"],
  ["login", "Staff login"],
];

const combinations = [
  ["en", "English", 390], ["ar", "Arabic", 390],
  ["en", "English", 1280], ["ar", "Arabic", 1280],
];

const evidence = new URL("../evidence/", import.meta.url);
const folder = phaseC ? "phase-c-screenshots" : "screenshots";
const index = phaseC ? "phase-c.html" : "index.html";
const sections = await Promise.all(screens.map(async ([key, name]) => {
  const figures = await Promise.all(combinations.map(async ([language, label, width]) => {
    const file = folder + "/" + key + "-" + language + "-" + width + ".png";
    const binary = await readFile(new URL(file, evidence));
    if (binary.toString("ascii", 1, 4) !== "PNG" || binary.readUInt32BE(16) !== width) {
      throw new Error("Unexpected screenshot format or width for " + file);
    }
    const caption = label + " · " + width + " px";
    return `<figure><a href="${file}"><img loading="lazy" src="${file}" alt="${name} in ${caption}"></a><figcaption>${caption}</figcaption></figure>`;
  }));
  return `<section><h2>${name}</h2><div class="shots">${figures.join("")}</div></section>`;
}));

await writeFile(new URL(index, evidence), `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Upping Admin screenshots</title><style>
:root { ${(await readFile("src/app/globals.css","utf8")).split(":root {")[1].split("}")[0]} }
* { box-sizing: border-box; }
body { margin: 0; padding: 2rem clamp(1rem, 4vw, 4rem); font: 16px/1.5 system-ui, sans-serif; background: var(--sand-50); color: var(--green-900); }
header, main { max-width: 1550px; margin: auto; } h1,h2 { color: var(--green-900); } section { margin-block: 2rem; }
.shots { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 1rem; }
@media (min-width: 1050px) { .shots { grid-template-columns: 1fr 1fr 2fr 2fr; } }
figure { margin: 0; overflow: hidden; border: 1px solid var(--sand-200); border-radius: .75rem; background: white; }
figure a { display: block; background: var(--green-100); }
img { display: block; width: 100%; aspect-ratio: 5 / 4; object-fit: cover; object-position: top; }
figcaption { padding: .65rem; font-weight: 650; color: var(--green-800); } a:focus-visible { outline: 3px solid var(--green-900); outline-offset: -3px; }
</style></head><body><header><h1>Upping Admin screenshots</h1><p>${phaseC ? "Phase C" : "Phases A and B"} in mock mode. Select an image to open the full screenshot.</p></header><main>${sections.join("")}</main></body></html>
`);
console.log("Verified " + screens.length * combinations.length + " PNG screenshots and wrote evidence/" + index);
