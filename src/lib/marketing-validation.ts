import { z } from "zod";
import type { Schedule, ScheduleStatus } from "./api/marketing-types";
import { bilingualSchema } from "./catalog-validation";

const required = z.string().trim().min(1, "required");
const requiredBilingual = z.object({ en: required, ar: required });
const iso = z.iso.datetime({ offset: true, error: "invalidSchedule" });
const positive = z.number().gt(0, "positive").multipleOf(0.01, "moneyPrecision");
const nonNegative = z.number().min(0, "nonNegative").multipleOf(0.01, "moneyPrecision");
const limit = z.number().int("wholeNumber").min(1, "positive").nullable();
const schedule = { startsAt: iso.nullable(), endsAt: iso.nullable(), isActive: z.boolean() };
const type = z.enum(["percent", "fixed"]);
const target = z.object({ id: required, kind: z.enum(["products", "categories", "brands"]) });

export function isStoreLink(value: string) {
  if (!value || /[\s\\\u0000-\u001f\u007f]/u.test(value)) return false;
  if (value.startsWith("/")) return !value.startsWith("//");
  try {
    const url = new URL(value);
    return /^https?:$/u.test(url.protocol) && Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
}

function scheduleIssue(input: { startsAt: string | null; endsAt: string | null }, context: z.RefinementCtx) {
  if (input.startsAt && input.endsAt && Date.parse(input.endsAt) <= Date.parse(input.startsAt)) {
    context.addIssue({ code: "custom", path: ["endsAt"], message: "endAfterStart" });
  }
}

function discountIssue(input: { type: "percent" | "fixed"; value: number }, context: z.RefinementCtx) {
  if (input.type === "percent" && input.value > 100) {
    context.addIssue({ code: "custom", path: ["value"], message: "maxPercent" });
  }
}

export const bannerSchema = z.object({
  ...schedule, title: requiredBilingual, subtitle: bilingualSchema, ctaLabel: bilingualSchema, alt: requiredBilingual,
  linkType: z.enum(["product", "category", "offers", "best-sellers", "custom"]),
  linkTarget: z.string().trim(), desktopMediaId: required, mobileMediaId: required,
}).superRefine((input, context) => {
  scheduleIssue(input, context);
  if (["product", "category", "custom"].includes(input.linkType) && !input.linkTarget) {
    context.addIssue({ code: "custom", path: ["linkTarget"], message: "required" });
  } else if (input.linkType === "custom" && !isStoreLink(input.linkTarget)) {
    context.addIssue({ code: "custom", path: ["linkTarget"], message: "invalidLink" });
  }
});

export const announcementSchema = z.object({
  ...schedule, text: requiredBilingual, link: z.string().trim().refine((value) => !value || isStoreLink(value), "invalidLink"),
}).superRefine(scheduleIssue);

export const offerBasicsSchema = z.object({ name: requiredBilingual, type, value: positive }).superRefine(discountIssue);
export const offerTargetsSchema = z.object({ targets: z.array(target).min(1, "targetRequired") });
export const offerDatesSchema = z.object({ startsAt: iso, endsAt: iso }).superRefine(scheduleIssue);
export const offerSchema = z.object({
  name: requiredBilingual, type, value: positive, targets: offerTargetsSchema.shape.targets,
  startsAt: iso, endsAt: iso,
}).superRefine((input, context) => {
  scheduleIssue(input, context);
  discountIssue(input, context);
});

export const promoSchema = z.object({
  ...schedule, code: required.max(64, "valueLimit").toUpperCase().regex(/^[A-Z0-9][A-Z0-9_-]*$/, "invalidPromoCode"),
  description: bilingualSchema, type, value: positive, minSubtotal: nonNegative.nullable(),
  maxDiscount: positive.nullable(), usageLimit: limit, perUserLimit: limit,
}).superRefine((input, context) => {
  scheduleIssue(input, context);
  discountIssue(input, context);
  if (input.perUserLimit !== null && input.usageLimit !== null && input.perUserLimit > input.usageLimit) {
    context.addIssue({ code: "custom", path: ["perUserLimit"], message: "perUserOverLimit" });
  }
});

export function scheduleStatus(input: Schedule, now = Date.now()): ScheduleStatus {
  if (!input.isActive) return "inactive";
  if (input.endsAt && Date.parse(input.endsAt) <= now) return "ended";
  if (input.startsAt && Date.parse(input.startsAt) > now) return "scheduled";
  return "active";
}
