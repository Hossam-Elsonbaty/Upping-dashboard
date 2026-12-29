"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff } from "lucide-react";
import { useRouter } from "next/navigation";
import Script from "next/script";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { login, type LoginInput } from "@/lib/api/auth";
import type { ApiError } from "@/lib/api/client";
import { useAppDispatch } from "@/store/hooks";
import { sessionStarted } from "@/store/auth";
import { visibleNavigation, type StaffUser } from "@/lib/permissions";
import { safeReturnPath } from "@/lib/session";
import { LanguageSwitch, Wordmark } from "@/components/admin-shell";
import { useLanguage } from "@/components/providers";
import { fieldStyles, FormField, iconButton, panelStyles, primaryButton } from "@/components/ui";

const sitekey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

function Challenge({ update }: { update: (token: string) => void }) {
  const [failed, setFailed] = useState(false);
  const {t} = useLanguage();
  return <>
    <div id="login-verification" dir="ltr" />
    <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
      onError={() => setFailed(true)}
      onReady={() => {
        const { turnstile } = window as Window & { turnstile?: { render: (target: string, options: object) => string } };
        turnstile?.render("#login-verification", {
          sitekey, size: "flexible", action: "login",
          callback: (value: string) => { setFailed(false); update(value); },
          "expired-callback": () => update(""),
          "error-callback": () => { update(""); setFailed(true); },
        });
      }} />
    {failed && <p role="alert">{t("challengeError")}</p>}
  </>;
}

export default function LoginPage() {
  const router = useRouter();
  const query = useQueryClient();
  const { t } = useLanguage();
  const dispatch = useAppDispatch();
  const [attempt, setAttempt] = useState(0);
  const [token, setToken] = useState("");
  const [visible, setVisible] = useState(false);
  const mutation = useMutation<StaffUser, ApiError, LoginInput>({
    mutationFn: login,
    onError: () => { setToken(""); setAttempt(n => n+1); },
    onSuccess: (user) => {
      query.clear();
      dispatch(sessionStarted());
      const path = safeReturnPath(new URLSearchParams(window.location.search).get("returnTo"));
      router.replace(path === "/" ? visibleNavigation(user)[0]?.items[0]?.path ?? "/profile" : path);
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    mutation.mutate({ turnstile: token, email: String(values.get("email")), password: String(values.get("password")) });
  }

  return (
    <main className="auth-page mx-auto flex min-h-dvh max-w-7xl flex-col px-4 sm:px-8">
      <header className="flex items-center justify-between py-5"><Wordmark /><LanguageSwitch /></header>
      <div className="grid grow place-items-center py-8">
        <section className={panelStyles + " grid w-full max-w-md gap-6 p-6 shadow-sm sm:p-8"}>
          <div className="grid gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-green-900 sm:text-3xl">{t("loginTitle")}</h1>
            <p className="text-muted">{t("loginSubtitle")}</p>
          </div>
          <form onSubmit={submit} className="grid gap-4">
            <FormField label={t("email")} required>{(attrs) => <input {...attrs} className={fieldStyles} type="email" autoComplete="username" name="email" dir="ltr" required />}</FormField>
            <FormField label={t("password")} required>{(attrs) => <div className="relative">
              <input {...attrs} type={visible ? "text" : "password"} className={fieldStyles + " pe-12"} autoComplete="current-password" name="password" required />
              <button type="button" className={iconButton + " absolute end-0 top-0"} onClick={() => setVisible(!visible)} aria-label={t(visible ? "hidePassword" : "showPassword")}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button>
            </div>}</FormField>
            {sitekey && <Challenge key={attempt} update={setToken} />}
            {mutation.isError && <p className="text-sm text-error" role="alert">{t(mutation.error.code === "SESSION_STORE_UNAVAILABLE" ? "sessionStoreUnavailable" : mutation.error.status === 429 ? "rateLimited" : mutation.error.status === 403 ? "forbidden" : mutation.error.status === 401 ? "invalidLogin" : "requestError")}</p>}
            <button className={primaryButton} disabled={mutation.isPending || Boolean(sitekey && !token)}>{t(mutation.isPending ? "loading" : "signIn")}</button>
          </form>
          <Link className="text-green-900 underline" href="/reset-password">{t("resetTitle")}</Link>
        </section>
      </div>
    </main>
  );
}
