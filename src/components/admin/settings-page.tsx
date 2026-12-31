"use client";
import type { ApiError } from "@/lib/api/client";
import { useForm, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { getSettings, saveSettings, refreshStorefront, type StoreSettings } from "@/lib/api/settings";
import { printLogoUrlSchema, settingsSchema } from "@/lib/admin-validation";
import Image from "next/image";
import { useFormGuard } from "../marketing/shared";
import { useLanguage, useToast } from "../providers";
import { ErrorState, LoadingState, FormField, fieldStyles, primaryButton, secondaryButton } from "../ui";
import { Section } from "../sales/shared";
import Link from "next/link";
import { useAuth } from "../auth-provider";
import { hasPermission } from "@/lib/permissions";
import { useToolText } from "../catalog/tool-text";
const amounts = [
  "shippingFee",
  "freeShippingThreshold",
  "maxQuantity",
  "deliveryMinDays",
  "deliveryMaxDays",
  "vatRate",
] as const;
function SettingsForm({ initial }: { initial: StoreSettings }) {
  const l = useToolText();
  const { t } = useLanguage(),
    notify = useToast(),
    client = useQueryClient();
  const form = useForm<StoreSettings>({ defaultValues: { ...initial, printLogoUrl: initial.printLogoUrl ?? "" }, resolver: zodResolver(settingsSchema) });
  const printLogoUrl = form.watch("printLogoUrl");
  const previewUrl = printLogoUrl && printLogoUrlSchema.safeParse(printLogoUrl).success ? printLogoUrl : "";
  useFormGuard(form.formState.isDirty);
  const save = useMutation({
    mutationFn: saveSettings,
    onSuccess: async (data) => {
      form.reset(data);
      client.setQueryData(["settings", "form"], data);
      await client.invalidateQueries({ queryKey: ["settings", "identity"] });
      notify(t("saved"));
    },
    onError: (error: ApiError) => {
      for (const field of Object.keys(error.fields ?? {})) {
        const paths = ["storeName", "address"].includes(field) ? [field + ".en", field + ".ar"] : [field];
        for (const path of paths) form.setError(path as FieldPath<StoreSettings>, {type:"server"});
      }
      notify(t(error.status === 422 ? "checkForm" : "requestError"));
    },
  });
  const refresh = useMutation({
    mutationFn: refreshStorefront,
    onSuccess: () => notify(t("storeRefreshed")),
    onError: () => notify(t("requestError")),
  });
  return (
    <>
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h1 className="text-3xl font-bold">{t("storeSettings")}</h1>
        <button className={secondaryButton} disabled={refresh.isPending} onClick={() => refresh.mutate()}>
          {t("refreshStorefront")}
        </button>
      </div>
      <form noValidate className="grid gap-4" onSubmit={form.handleSubmit((data) => save.mutate(data))}>
        <Section title={t("shippingRules")}>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {amounts.map((k) => (
              <FormField
                key={k}
                label={t(k)}
                required
                error={
                  form.formState.errors[k] && t(k === "deliveryMaxDays" ? "deliveryWindowError" : "checkForm")
                }
              >
                {(attrs) => (
                  <input
                    {...attrs}
                    {...form.register(k, { valueAsNumber: true })}
                    type="number"
                    step="any"
                    className={fieldStyles}
                  />
                )}
              </FormField>
            ))}
          </div>
        </Section>
        <Section title={t("storeContact")}>
          <p>{t("storeContactHelp")}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2 sm:col-span-2">
              <FormField label={l("Print logo URL", "رابط شعار الطباعة")} error={form.formState.errors.printLogoUrl && l("Enter a valid HTTPS URL.", "أدخل رابط HTTPS صالحاً.")}>
                {(attrs) => <input {...attrs} {...form.register("printLogoUrl")} type="url" dir="ltr" className={fieldStyles} />}
              </FormField>
              {previewUrl && <Image unoptimized src={previewUrl} alt={l("Print logo preview", "معاينة شعار الطباعة")} width={120} height={60} className="h-15 w-30 object-contain" />}
              <button type="button" className={secondaryButton + " justify-self-start"} onClick={() => form.setValue("printLogoUrl", "", { shouldDirty: true, shouldValidate: true })}>
                {l("Clear print logo", "مسح شعار الطباعة")}
              </button>
            </div>
            {(["storeName", "address"] as const).flatMap((k) =>
              (["en", "ar"] as const).map((l) => (
                <FormField
                  key={k + l}
                  label={t(k) + " · " + l.toUpperCase()}
                  required={k === "storeName"}
                  error={form.formState.errors[k]?.[l] && t("checkForm")}
                >
                  {(attrs) => (
                    <input
                      {...attrs}
                      {...form.register(`${k}.${l}`)}
                      dir={l === "ar" ? "rtl" : "ltr"}
                      className={fieldStyles}
                    />
                  )}
                </FormField>
              )),
            )}
            {(["contactEmail", "contactPhone", "whatsAppNumber", "instagram", "facebook"] as const).map(
              (k) => (
                <FormField
                  key={k}
                  label={t(k)}
                  required={!["instagram", "facebook"].includes(k)}
                  error={form.formState.errors[k] && t("checkForm")}
                >
                  {(attrs) => (
                    <input
                      {...attrs}
                      {...form.register(k)}
                      dir="ltr"
                      type={
                        k === "contactEmail" ? "email" : k === "instagram" || k === "facebook" ? "url" : "tel"
                      }
                      className={fieldStyles}
                    />
                  )}
                </FormField>
              ),
            )}
          </div>
        </Section>
        <button className={primaryButton + " justify-self-start"} disabled={save.isPending}>
          {t("save")}
        </button>
      </form>
    </>
  );
}
export function SettingsPage() {
  const { user } = useAuth();
  const l = useToolText();
  const result = useQuery({ queryKey: ["settings", "form"], queryFn: getSettings });
  return <>{hasPermission(user, ["pricing.set_website_list"]) && <Link href="/settings/website-price-list" className={secondaryButton + " justify-self-start"}>{l("Website price list", "قائمة أسعار الموقع")}</Link>}{result.isPending ? (
    <LoadingState />
  ) : result.isError ? (
    <ErrorState retry={() => void result.refetch()} />
  ) : (
    <SettingsForm initial={result.data} />
  )}</>;
}
