// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DataTable } from "./data-table";
import { BilingualField } from "./ui";

vi.mock("./providers", async () => {
  const { messages } = await import("@/lib/i18n");
  return { useLanguage: () => ({ locale: "en", t: (key: keyof typeof messages.en) => messages.en[key] }) };
});

afterEach(cleanup);

const props = {
  caption: "Inventory",
  columns: [{ id: "name", heading: "Product", cell: (row: { id: string; name: string }) => row.name }],
  rows: [],
  rowKey: (row: { id: string }) => row.id,
};

describe("shared catalog components", () => {
  it("associates a bilingual input with its language-specific error", () => {
    render(<BilingualField label="Name" required errors={{ ar: "Arabic name is required" }}>{(language, attrs) =>
      <input {...attrs} lang={language} dir={language === "ar" ? "rtl" : "ltr"} />}</BilingualField>);
    const input = screen.getByRole("textbox", { name: "Name · Arabic" });
    expect(input).toHaveAttribute("dir", "rtl");
    expect(input).toBeRequired();
    expect(input).toHaveAccessibleDescription("Arabic name is required");
    expect(screen.getByRole("textbox", { name: "Name · English" })).toHaveAttribute("dir", "ltr");
  });

  it("shows the loading state before an empty state", () => {
    const { rerender } = render(<DataTable {...props} loading />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading");
    rerender(<DataTable {...props} emptyAction={<button>Add product</button>} />);
    expect(screen.getByText("No results")).toBeVisible();
    expect(screen.getByRole("button", { name: "Add product" })).toBeVisible();
  });

  it("offers a retry on error and renders accessible rows and pagination", () => {
    const retry = vi.fn();
    const change = vi.fn();
    const { rerender } = render(<DataTable {...props} error retry={retry} />);
    expect(screen.getByRole("alert")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledTimes(1);
    rerender(<DataTable {...props} rows={[{ id: "1", name: "Lip tint" }]} pagination={{ page: 1, pages: 2, total: 14, change }} />);
    expect(screen.getByRole("table", { name: "Inventory" })).toBeVisible();
    expect(screen.getByRole("cell", { name: "Lip tint" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(change).toHaveBeenCalledWith(2);
  });
});
