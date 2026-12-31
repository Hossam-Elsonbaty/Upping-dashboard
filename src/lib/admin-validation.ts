import { z } from "zod";
import type { StaffRecord } from "./api/staff";
import { rolePermissions, type Role } from "./permissions";
export const roles = Object.keys(rolePermissions) as [Role, ...Role[]];
const pair = z.object({ en: z.string().trim().min(1), ar: z.string().trim().min(1) });
const phone = z.string().regex(/^\+?[1-9]\d{7,14}$/);
const amount = z.number().nonnegative().multipleOf(0.01);
const social = z.union([z.literal(""), z.url({ protocol: /^https?$/ })]);
export const printLogoUrlSchema = z.union([z.literal(""), z.url({ protocol: /^https$/ })]);
export const settingsSchema = z
  .object({
    storeName: pair,
    address: z.object({ en: z.string(), ar: z.string() }),
    contactEmail: z.email(),
    contactPhone: phone,
    shippingFee: amount,
    freeShippingThreshold: amount,
    maxQuantity: z.number().int().positive(),
    deliveryMinDays: z.number().int().nonnegative(),
    deliveryMaxDays: z.number().int().nonnegative(),
    vatRate: z.number().min(0).max(100),
    whatsAppNumber: phone,
    instagram: social,
    facebook: social,
    printLogoUrl: printLogoUrlSchema,
  })
  .refine((s) => s.deliveryMaxDays >= s.deliveryMinDays, {
    path: ["deliveryMaxDays"],
    message: "deliveryWindowError",
  });
export const staffSchema = z.object({
  name: z.string().trim().min(1),
  email: z.email().toLowerCase(),
  role: z.enum(roles),
});
export function staffConflict(
  target: StaffRecord,
  actorEmail: string,
  activeOwners: number,
  newRole: Role | null,
) {
  if (target.active && target.role === "Owner" && activeOwners === 1 && newRole !== "Owner")
    return "lastOwner";
  if (target.email === actorEmail && newRole !== target.role) return "ownAccount";
  return null;
}
