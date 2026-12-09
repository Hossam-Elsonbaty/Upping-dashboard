// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { vi, it, expect } from "vitest";
import ErrorPage from "@/app/error";
vi.mock("./providers", async () => {
  const { messages } = await import("@/lib/i18n");
  return { useLanguage: () => ({ locale: "en", t: (k: keyof typeof messages.en) => messages.en[k] }) };
});
it("lets the operator retry an unexpected route error", () => {
  const retry = vi.fn();
  render(<ErrorPage retry={retry} />);
  expect(screen.getByRole("alert")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(retry).toHaveBeenCalledOnce();
});
