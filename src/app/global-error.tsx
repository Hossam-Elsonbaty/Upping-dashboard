"use client";
export default function GlobalError({ retry }: { retry: () => void }) {
  const ar = typeof document !== "undefined" && document.documentElement.lang === "ar";
  return (
    <html lang={ar ? "ar" : "en"} dir={ar ? "rtl" : "ltr"}>
      <body>
        <main>
          <h1>{ar ? "تعذّر عرض لوحة الإدارة" : "The dashboard could not load"}</h1>
          <button onClick={retry}>{ar ? "إعادة المحاولة" : "Try again"}</button>
        </main>
      </body>
    </html>
  );
}
