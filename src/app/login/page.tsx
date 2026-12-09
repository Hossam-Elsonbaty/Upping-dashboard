"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { login, type LoginInput } from "@/lib/api/auth";
import type { ApiError } from "@/lib/api/client";
import { useAppDispatch } from "@/store/hooks";
import { sessionStarted } from "@/store/auth";
import { safeReturnPath } from "@/lib/session";
import { LanguageSwitch, Wordmark } from "@/components/admin-shell";
import { useLanguage } from "@/components/providers";
import { fieldStyles, FormField, iconButton, panelStyles, primaryButton } from "@/components/ui";

export default function LoginPage() {
  const router = useRouter();
  const query = useQueryClient();
  const { t } = useLanguage();
  const dispatch = useAppDispatch();
  const [visible, setVisible] = useState(false);
  const mutation = useMutation<void, ApiError, LoginInput>({
    mutationFn: login,
    onSuccess: () => {
      query.clear();
      dispatch(sessionStarted());
      router.replace(safeReturnPath(new URLSearchParams(window.location.search).get("returnTo")));
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    mutation.mutate({ email: String(values.get("email")), password: String(values.get("password")) });
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-7xl flex-col px-4 sm:px-8">
      <header className="flex items-center justify-between py-5"><Wordmark /><LanguageSwitch /></header>
      <div className="grid grow place-items-center py-8">
        <section className={panelStyles + " grid w-full max-w-md gap-6 p-6 shadow-sm sm:p-8"}>
          <div className="grid gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-primary sm:text-3xl">{t("loginTitle")}</h1>
            <p className="text-muted">{t("loginSubtitle")}</p>
          </div>
          <form onSubmit={submit} className="grid gap-4">
            <FormField label={t("email")} required>{(attrs) => <input {...attrs} className={fieldStyles} type="email" autoComplete="username" name="email" dir="ltr" required />}</FormField>
            <FormField label={t("password")} required>{(attrs) => <div className="relative">
              <input {...attrs} type={visible ? "text" : "password"} className={fieldStyles + " pe-12"} autoComplete="current-password" name="password" required />
              <button type="button" className={iconButton + " absolute end-0 top-0"} onClick={() => setVisible(!visible)} aria-label={t(visible ? "hidePassword" : "showPassword")}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button>
            </div>}</FormField>
            {mutation.isError && <p className="text-sm text-danger" role="alert">{t(mutation.error.code === "SESSION_STORE_UNAVAILABLE" ? "sessionStoreUnavailable" : mutation.error.status === 401 ? "invalidLogin" : "requestError")}</p>}
            <button className={primaryButton} disabled={mutation.isPending}>{t(mutation.isPending ? "loading" : "signIn")}</button>
          </form>
        </section>
      </div>
    </main>
  );
}
