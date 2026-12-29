import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const css = readFileSync("src/app/globals.css", "utf8");

function luminance(token: string) {
  const hex = css.match(new RegExp("--" + token + ": #([a-f0-9]{6});", "i"))?.[1];
  if (!hex) throw new Error("Missing palette token " + token);
  const [r, g, b] = hex.match(/../g)!.map(channel => {
    const value = parseInt(channel, 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const light = ["sand-50", "sand-100", "white"];
const dark = ["green-900", "green-800"];
const pairs = {
  "green-900": [...light, "gold-500"],
  "sand-100": dark,
  "gold-500": ["green-900"],
  "gold-300": dark,
  "gold-700": light,
  "ink-2": ["sand-100"],
  muted: ["sand-100", "sand-50"],
  "border-input": light,
  success: ["success-bg"],
  warning: ["warning-bg"],
  error: ["error-bg"],
  info: ["info-bg"],
};

for (const [foreground, backgrounds] of Object.entries(pairs)) {
  for (const background of backgrounds) {
    test(foreground + " on " + background, () => {
      const a = luminance(foreground);
      const b = luminance(background);
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      expect(ratio).toBeGreaterThanOrEqual(foreground === "border-input" ? 3 : 4.5);
    });
  }
}
