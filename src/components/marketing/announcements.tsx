"use client";
import { useIsOwner } from "../owner-deletion";

import { useState, type FormEvent } from "react";
import { useForm, FormProvider } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { listAnnouncements, saveAnnouncement, deleteAnnouncement } from "@/lib/api/announcements";
import type { Announcement, AnnouncementInput } from "@/lib/api/marketing-types";
import type { ApiError } from "@/lib/api/client";
import { announcementSchema } from "@/lib/marketing-validation";
import { useLanguage, useToast } from "../providers";
import { ConfirmDialog, Dialog, fieldStyles, FormField, iconButton, primaryButton, secondaryButton } from "../ui";
import { apiMessage, messageKey } from "../catalog/common";
import { MarketingList, MarketingPair, ScheduleBadge, ScheduleCell, ScheduleFields, useFormGuard, useMarketingList } from "./shared";

function AnnouncementForm({ current, close }: { current?: Announcement; close: () => void }) {
  const { t } = useLanguage();
  const client = useQueryClient();
  const notify = useToast();
  const form = useForm<AnnouncementInput>({
    resolver: zodResolver(announcementSchema),
    defaultValues: current ?? { text: { en: "", ar: "" }, link: "", startsAt: null, endsAt: null, isActive: true },
  });
  const [discard, setDiscard] = useState(false);
  useFormGuard(form.formState.isDirty);
  const save = useMutation({
    mutationFn: (input: AnnouncementInput) => saveAnnouncement(input, current?.id),
    onSuccess: () => { void client.invalidateQueries({ queryKey: ["announcements"] }); notify(t("saved")); close(); },
    onError: (error: ApiError) => {
      for (const field of ["text.en", "text.ar", "link", "startsAt", "endsAt"] as const) {
        if (error.fields?.[field]) form.setError(field, { message: error.fields[field] });
      }
      notify(t(apiMessage(error)));
    },
  });
  const requestClose = () => {
    if (save.isPending) return;
    if (form.formState.isDirty) setDiscard(true);
    else close();
  };

  return <>
    <Dialog open title={t(current ? "editAnnouncement" : "addAnnouncement")} onOpenChange={(open) => { if (!open) requestClose(); }}>
      <FormProvider {...form}><form className="grid gap-4" noValidate onSubmit={(event: FormEvent<HTMLFormElement>) => void form.handleSubmit((input) => save.mutate(input))(event)}>
        <MarketingPair<AnnouncementInput> name="text" label="announcementText" required multiline />
        <FormField label={t("link")} error={form.formState.errors.link?.message ? t(messageKey(form.formState.errors.link.message, "invalidLink")) : undefined}>{(attributes) =>
          <input {...attributes} className={fieldStyles} dir="ltr" {...form.register("link")} placeholder="/shop" />}</FormField>
        <ScheduleFields<AnnouncementInput> />
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className={secondaryButton} onClick={requestClose}>{t("cancel")}</button>
          <button className={primaryButton} disabled={save.isPending}>{t(save.isPending ? "saving" : "save")}</button>
        </div>
      </form></FormProvider>
    </Dialog>
    <ConfirmDialog open={discard} onOpenChange={setDiscard} title={t("unsaved")} description={t("unsavedBody")} action={t("discard")} onConfirm={close} />
  </>;
}

export function AnnouncementsPage() {
  const owner = useIsOwner();
  const { locale, t } = useLanguage();
  const notify = useToast();
  const client = useQueryClient();
  const [form, setForm] = useState<Announcement | "new" | null>(null);
  const [remove, setRemove] = useState<Announcement | null>(null);
  const list = useMarketingList("announcements", listAnnouncements);
  const drop = useMutation({
    mutationFn: deleteAnnouncement,
    onSuccess: () => { setRemove(null); void client.invalidateQueries({ queryKey: ["announcements"] }); notify(t("saved")); },
    onError: (error: ApiError) => notify(t(apiMessage(error))),
  });

  return <>
    <MarketingList title="announcements" intro="announcementsIntro" list={list} rowKey={(item) => item.id}
      action={<button className={primaryButton} onClick={() => setForm("new")}><Plus size={17} />{t("addAnnouncement")}</button>}
      columns={[
        { id: "text", heading: t("announcementText"), cell: (item) => <div className="min-w-[13rem]"><p className="font-semibold">{item.text[locale]}</p><p className="text-muted" lang={locale === "en" ? "ar" : "en"}>{item.text[locale === "en" ? "ar" : "en"]}</p></div> },
        { id: "link", heading: t("link"), cell: (item) => <bdi className="block max-w-56 break-all text-muted">{item.link || "—"}</bdi> },
        { id: "schedule", heading: t("schedule"), cell: (item) => <ScheduleCell {...item} /> },
        { id: "status", heading: t("status"), cell: (item) => <ScheduleBadge status={item.status} /> },
        { id: "actions", heading: t("actions"), cell: (item) => <div className="flex">
          <button className={iconButton} aria-label={t("edit") + " · " + item.text[locale]} onClick={() => setForm(item)}><Pencil size={17} /></button>
          {owner && <button className={iconButton + " text-danger"} aria-label={t("delete") + " · " + item.text[locale]} onClick={() => setRemove(item)}><Trash2 size={17} /></button>}
        </div> },
      ]} />
    {form && <AnnouncementForm current={form === "new" ? undefined : form} close={() => setForm(null)} />}
    <ConfirmDialog open={!!remove} onOpenChange={(open) => { if (!open && !drop.isPending) setRemove(null); }} title={t("deleteAnnouncement")} description={t("deleteAnnouncementBody")} action={t("delete")}
      onConfirm={() => { if (remove && !drop.isPending) drop.mutate(remove.id); }} />
  </>;
}
