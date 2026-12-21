export const tiers = ["retail", "pharmacy", "semi_wholesale", "wholesale", "vip"] as const;
export function latinDigits(value: string) {
  return value.replace(/[٠-٩۰-۹]/g, c => String(c.charCodeAt(0) - (c >= "۰" ? 0x6f0 : 0x660))).replace(/٫/g, ".");
}
export function parseMoney(value: string): number | null | undefined {
  const normalized = latinDigits(value).trim();
  if (!normalized) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return undefined;
  const number = Number(normalized);
  return Number.isFinite(number) && number < 1e16 ? number : undefined;
}
export function priceWarnings(values: (number | null | undefined)[], cost: number | null | undefined, original: (number | null | undefined)[]) {
  const warnings: string[] = [];
  const set = values.filter((v): v is number => v != null);
  if (set.some((v, i) => i > 0 && v > set[i - 1])) warnings.push("order");
  if (cost != null && set.some(v => v < cost)) warnings.push("below");
  if (values.some((v, i) => v != null && original[i] != null && original[i]! > 0 && Math.abs(v - original[i]!) / original[i]! > .3)) warnings.push("change");
  return warnings;
}
export function validUpload(file: Pick<File, "name" | "size">) {
  return !file.name.toLowerCase().endsWith(".xlsx") ? "type" : file.size > 5 * 1024 * 1024 ? "size" : file.size === 0 ? "empty" : null;
}
export function displayValue(value: unknown) {
  return value == null ? "—" : typeof value === "object" ? JSON.stringify(value) : String(value);
}
export function canConfirm(name: string, input: string) { return !!name && name.trim() === input.trim(); }

