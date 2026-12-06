"use client";

import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { changePassword, type PasswordInput } from "@/lib/api/auth";
import type { ApiError } from "@/lib/api/client";
import { useAuth } from "@/components/auth-provider";
import { LanguageSwitch } from "@/components/admin-shell";
import { useLanguage, useNavigationGuard, useToast } from "@/components/providers";
import { fieldStyles, FormField, panelStyles, primaryButton } from "@/components/ui";
import { useEffect } from "react";

export default function ProfilePage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const notify = useToast();
  const { setDirty } = useNavigationGuard();
  const { register, handleSubmit, reset, setError, formState } = useForm<PasswordInput>({ defaultValues: { currentPassword: "", newPassword: "" } });
  useEffect(() => {
    setDirty(formState.isDirty);
    return () => setDirty(false);
  }, [formState.isDirty, setDirty]);

  const mutation = useMutation({
    mutationFn: changePassword,
    onSuccess: () => { reset(); notify(t("saved")); },
    onError: (error: ApiError) => {
      if (error.fields?.currentPassword) setError("currentPassword", { message: t("invalidPassword") });
      else if (error.fields?.newPassword) setError("newPassword", { message: t("passwordLength") });
      else notify(t("requestError"));
    },
  });

  return <>
    <h1 className="text-3xl font-bold">{t("profile")}</h1>
    <section className={panelStyles + " grid max-w-xl gap-3 p-5"}>
      <h2 className="text-xl font-bold">{user.name}</h2><p className="text-muted" dir="ltr">{user.email}</p>
      <div className="flex items-center justify-between gap-3"><span className="font-semibold">{t("language")}</span><LanguageSwitch /></div>
    </section>
    <form id="password" onSubmit={handleSubmit((values) => mutation.mutate(values))} noValidate className={panelStyles + " grid max-w-xl gap-4 p-5"}>
      <h2 className="text-xl font-bold">{t("changePassword")}</h2>
      <FormField required label={t("currentPassword")} error={formState.errors.currentPassword?.message}>{(attrs) =>
        <input {...attrs} {...register("currentPassword", { required: t("required") })} type="password" autoComplete="current-password" className={fieldStyles} />}</FormField>
      <FormField required label={t("newPassword")} error={formState.errors.newPassword?.message}>{(attrs) =>
        <input {...attrs} {...register("newPassword", { minLength: { value: 8, message: t("passwordLength") }, required: t("required") })} type="password" autoComplete="new-password" className={fieldStyles} />}</FormField>
      <button className={primaryButton + " justify-self-start"} disabled={mutation.isPending}>{t(mutation.isPending ? "saving" : "changePassword")}</button>
    </form>
  </>;
}
