import { expect, type Page } from "@playwright/test";

export type Language = "en" | "ar";
export const languages: Language[] = ["en", "ar"];

export async function demoSession(page: Page, language: Language, account = "owner") {
  const response = await page.request.post("/api/admin/v1/auth/login", {
    data: { email: account + "@upping.test", password: "Upping123!" },
  });
  expect(response.status()).toBe(200);
  await page.context().addCookies([{ name: "upping_admin_locale", value: language, url: "http://127.0.0.1:4173" }]);
}
