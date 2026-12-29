"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { completeStaffReset } from "@/lib/api/auth";
import type { ApiError } from "@/lib/api/client";
import { LanguageSwitch, Wordmark } from "@/components/admin-shell";
import { useLanguage } from "@/components/providers";
import { fieldStyles, panelStyles, primaryButton } from "@/components/ui";

export default function ResetPage({ searchParams }: { searchParams: Promise<{ email?: string | string[] }> }) {
  const params = use(searchParams);
  const initialEmail = typeof params.email === "string" ? params.email.slice(0, 254) : "";
  const router = useRouter();
  const { t } = useLanguage();
  const [mismatch, setMismatch] = useState(false);
  const reset = useMutation({
    mutationFn: completeStaffReset,
    onSuccess: () => router.replace("/login"),
  });
  const error = reset.error as ApiError | null;
  return <main className="auth-page mx-auto flex min-h-dvh max-w-7xl flex-col px-4 sm:px-8">
    <header className="flex items-center justify-between py-5"><Wordmark /><LanguageSwitch /></header>
    <div className="grid grow place-items-center py-6">
      <form className={panelStyles + " grid w-full max-w-md gap-4 p-6 shadow-sm sm:p-8"} onSubmit={event => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const newPassword = String(data.get("newPassword"));
        const invalid = newPassword !== data.get("confirmation");
        setMismatch(invalid);
        if (!invalid) reset.mutate({email: String(data.get("email")).trim(), code: String(data.get("code")), newPassword});
      }}>
        <h1 className="text-2xl font-bold text-green-900">{t("resetTitle")}</h1>
        <p className="text-muted">{t("resetHint")}</p>
        <label className="grid gap-1">{t("email")}<input key={initialEmail} className={fieldStyles} name="email" type="email" dir="ltr" autoComplete="username" defaultValue={initialEmail} readOnly={Boolean(initialEmail)} required /></label>
        <label className="grid gap-1">{t("resetCode")}<input className={fieldStyles} name="code" dir="ltr" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" required /></label>
        {(["newPassword","confirmation"] as const).map(name =>
          <label className="grid gap-1" key={name}>{t(name === "newPassword" ? name : "repeatPassword")}
            <input className={fieldStyles} name={name} type="password" dir="ltr" minLength={8} maxLength={1024} autoComplete="new-password" required />
          </label>)}
        {(mismatch || error) && <p className="text-error" role="alert">{t(mismatch ? "passwordMismatch" :
          error?.status === 429 ? "resetLimit" : error?.fields?.newPassword || error?.fields?.email ? "checkForm" :
          error?.status === 422 ? "invalidReset" : "requestError")}</p>}
        <button disabled={reset.isPending} className={primaryButton}>{t("resetTitle")}</button>
        <Link href="/login" className="text-center text-green-900 underline">{t("signIn")}</Link>
      </form>
    </div>
  </main>;
}
