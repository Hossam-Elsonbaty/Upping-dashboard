import "@fontsource-variable/inter";
import "@fontsource-variable/cairo";
import "./globals.css";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { defaultLocale, isLocale, localeCookie } from "@/lib/i18n";
import { Providers } from "@/components/providers";

export const metadata: Metadata = {
  title: "Upping Admin",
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
