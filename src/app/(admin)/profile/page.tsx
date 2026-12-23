"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { changePassword, getStaffProfile, updateStaffProfile, type PasswordInput } from "@/lib/api/auth";
import { useAppDispatch } from "@/store/hooks";
import { sessionLoaded } from "@/store/auth";
import type { ApiError } from "@/lib/api/client";
import { useAuth } from "@/components/auth-provider";
import { LanguageSwitch } from "@/components/admin-shell";
import { useLanguage, useNavigationGuard, useToast } from "@/components/providers";
import { ErrorState, fieldStyles, FormField, panelStyles, primaryButton } from "@/components/ui";
import { useEffect } from "react";

export default function ProfilePage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const notify = useToast();
  const { setDirty } = useNavigationGuard();
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const profile = useQuery({ queryKey: ["staff-profile"], queryFn: getStaffProfile, staleTime: Infinity });
  const details = useForm<{ name: string; phone: string }>({ defaultValues: { name: user.name, phone: "" } });
  const resetDetails = details.reset;
  useEffect(() => {
    if (profile.data) resetDetails({ name: profile.data.name, phone: profile.data.phone ?? "" });
  }, [profile.data, resetDetails]);
  const saveProfile = useMutation({
    mutationFn: updateStaffProfile,
    onSuccess: (updated) => {
      queryClient.setQueryData(["staff-profile"], updated);
      resetDetails({ name: updated.name, phone: updated.phone ?? "" });
      dispatch(sessionLoaded({ ...user, name: updated.name }));
      notify(t("saved"));
    },
    onError: (error: ApiError) => {
      if (error.fields?.name) details.setError("name", { message: t("checkForm") });
      else if (error.fields?.phone) details.setError("phone", { message: t("checkForm") });
      else notify(t("requestError"));
    },
  });
  const { register, handleSubmit, reset, setError, formState } = useForm<PasswordInput>({ defaultValues: { currentPassword: "", newPassword: "" } });
  useEffect(() => {
    setDirty(formState.isDirty || details.formState.isDirty);
    return () => setDirty(false);
  }, [formState.isDirty, details.formState.isDirty, setDirty]);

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
    {profile.isError ? <ErrorState retry={() => void profile.refetch()} /> : profile.data &&
      <form onSubmit={details.handleSubmit(values => saveProfile.mutate({ name: values.name, phone: values.phone.trim() || null }))}
        noValidate className={panelStyles + " grid max-w-xl gap-4 p-5"}>
        <h2 className="text-xl font-bold">{t("profile")}</h2>
        <FormField required label={t("name")} error={details.formState.errors.name?.message}>{attrs =>
          <input {...attrs} {...details.register("name", { required: t("required"), maxLength: { value: 150, message: t("checkForm") }, validate: value => Boolean(value.trim()) || t("required") })}
            className={fieldStyles} autoComplete="name" />}</FormField>
        <FormField label={t("phone")} error={details.formState.errors.phone?.message}>{attrs =>
          <input {...attrs} {...details.register("phone", { maxLength: { value: 40, message: t("checkForm") } })}
            className={fieldStyles} type="tel" dir="ltr" autoComplete="tel" />}</FormField>
        <button className={primaryButton + " justify-self-start"} disabled={saveProfile.isPending || !details.formState.isDirty}>
          {t(saveProfile.isPending ? "saving" : "save")}</button>
      </form>}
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
