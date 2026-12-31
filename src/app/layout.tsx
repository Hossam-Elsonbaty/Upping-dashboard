import "@fontsource-variable/inter";
import "@fontsource-variable/cairo";
import "./globals.css";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { defaultLocale, isLocale, localeCookie } from "@/lib/i18n";
import { Providers } from "@/components/providers";

export const viewport = { themeColor: "#0F2B21" };

export const metadata: Metadata = {
  title: "Upping Admin Dashboard",
  icons: {
    icon: [
      { url: "/images/brand/favicon.svg", type: "image/svg+xml" },
      ...[16, 32, 192, 512].map(size => ({ url: "/images/brand/icon-" + size + ".png", sizes: size + "x" + size })),
    ],
    apple: "/images/brand/icon-180.png",
  },
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const preference = (await cookies()).get(localeCookie)?.value;
  const locale = isLocale(preference) ? preference : defaultLocale;

  return (
    <html lang={locale} dir={locale === "ar" ? "rtl" : "ltr"}>
      <body><Providers locale={locale}>{children}</Providers></body>
    </html>
  );
}
