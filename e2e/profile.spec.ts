import { expect, test } from "@playwright/test";
import { demoSession } from "./session";

test("profile changes the password and restores the staff language preference", async ({ page }) => {
  await demoSession(page, "en", "admin");
  await page.goto("/profile");
  await expect(page.getByRole("heading", { name: "Profile", exact: true })).toBeVisible();
  await page.getByRole("group", { name: "Switch language" }).last().getByRole("button", { name: "AR", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await page.getByLabel("كلمة المرور الحالية").fill("Upping123!");
  await page.getByLabel("كلمة المرور الجديدة").fill("UpdatedUpping123!");
  await page.getByRole("button", { name: "تغيير كلمة المرور", exact: true }).click();
  await expect(page.getByLabel("كلمة المرور الجديدة")).toHaveValue("");
  await page.getByRole("button", { name: "الملف الشخصي", exact: true }).click();
  await page.getByRole("menuitem", { name: "تسجيل الخروج", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.getByRole("button", { name: "EN", exact: true }).click();
  await page.getByRole("textbox", { name: "Email address", exact: true }).fill("admin@upping.test");
  await page.locator('input[name="password"]').fill("UpdatedUpping123!");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await expect(page.getByRole("heading", { name: "نظرة عامة على المتجر" })).toBeVisible();
  expect((await page.request.post("/api/admin/v1/auth/change-password", { data: { currentPassword: "UpdatedUpping123!", newPassword: "Upping123!" } })).status()).toBe(204);
});
