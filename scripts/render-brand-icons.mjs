import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const source = await readFile(new URL("../brand/source/upping-logo.svg", import.meta.url), "utf8");
// The owner's third path contains the leaf and its arrow cut-out.
const paths = [...source.matchAll(/<path class="st0" d="([^"]+)"\/>/g)].map(match => match[1]);
if (paths.length !== 7 || !/^M626\.17,360\.92/.test(paths[2])) {
  throw new Error("Unexpected owner artwork");
}
const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160">
  <rect width="160" height="160" fill="#0F2B21"/>
  <path fill="#EAE4D5" transform="translate(80 80) scale(.85) translate(-615 -377)" d="${paths[2]}"/>
</svg>\n`;
const output = new URL("../public/images/brand/", import.meta.url);
await writeFile(new URL("favicon.svg", output), icon);
for (const size of [16, 32, 180, 192, 512]) {
  await sharp(Buffer.from(icon)).resize(size, size).png().toFile(fileURLToPath(new URL("icon-" + size + ".png", output)));
}
