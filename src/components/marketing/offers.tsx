"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, CalendarDays, Check, Percent, Plus, Tags, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { endOffer, getOffer, listOffers, listOfferTargets, previewOffer, saveOffer } from "@/lib/api/offers";
import type { ApiError, Page } from "@/lib/api/client";
import type { DiscountKind, Offer, OfferInput, OfferPreviewRow, OfferTarget, TargetKind, TargetOption } from "@/lib/api/marketing-types";
import { formatCurrency } from "@/lib/i18n";
import { offerBasicsSchema, offerDatesSchema, offerSchema, offerTargetsSchema } from "@/lib/marketing-validation";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { draftChanged, draftClosed, draftOpened, draftStepChanged, draftTargetToggled, selectOfferDraft, type OfferStep } from "@/store/offer-draft";
import { DataTable } from "../data-table";
import { useLanguage, useNavigationGuard, useToast } from "../providers";
import { useOwnerDeletion } from "../owner-deletion";
import { BilingualField, ConfirmDialog, ErrorState, fieldStyles, FormField, LoadingState, panelStyles, primaryButton, secondaryButton } from "../ui";
import { apiMessage, CatalogHeading, messageKey, PageControls, SearchBox } from "../catalog/common";
import { DateInput, DiscountText, MarketingBreadcrumb, MarketingList, ScheduleBadge, ScheduleCell, useFormGuard, useMarketingList } from "./shared";

export function OffersPage() {
  const deletion = useOwnerDeletion("offers");
  const { locale, t } = useLanguage();
  const notify = useToast();
  const client = useQueryClient();
  const list = useMarketingList("offers", listOffers);
  const [ending, setEnding] = useState<Offer | null>(null);
  const end = useMutation({
    mutationFn: endOffer,
    onSuccess: () => {
      setEnding(null);
      void client.invalidateQueries({ queryKey: ["offers"] });
      void client.invalidateQueries({ queryKey: ["products"] });
      notify(t("saved"));
    },
    onError: (error: ApiError) => notify(t(apiMessage(error))),
  });
  return <>
    <MarketingList title="offers" intro="offersIntro" list={list} includeInactive={false} rowKey={(offer) => offer.id}
      action={<Link href="/offers/new" className={primaryButton}><Plus size={17} />{t("addOffer")}</Link>}
      columns={[
        { id: "name", heading: t("offerName"), cell: (item) => <span className="block min-w-[11rem] font-bold">{item.name[locale]}</span> },
        { id: "value", heading: t("discountValue"), cell: (item) => <DiscountText {...item} /> },
        { id: "schedule", heading: t("schedule"), cell: (item) => <ScheduleCell {...item} /> },
        { id: "status", heading: t("status"), cell: (item) => <ScheduleBadge status={item.status} /> },
        { id: "actions", heading: t("actions"), cell: (item) => <div className="flex flex-wrap gap-1 whitespace-nowrap">
          {item.status !== "ended" && <>
          <Link className={secondaryButton} href={"/offers/" + encodeURIComponent(item.id)} aria-label={t("edit") + " · " + item.name[locale]}>{t("edit")}</Link>
          <button className={secondaryButton + " text-error"} aria-label={t("endNow") + " · " + item.name[locale]} onClick={() => setEnding(item)}>{t("endNow")}</button>
          </>}
          {deletion.owner && <button className={secondaryButton + " text-error"} disabled={deletion.busy} onClick={() => void deletion.request(item.id, item.name[locale])}>{t("delete")}</button>}
        </div> },
      ]} />
    <ConfirmDialog open={!!ending} onOpenChange={(open) => { if (!open && !end.isPending) setEnding(null); }} title={t("endOffer")} description={t("endOfferBody")} action={t("endNow")}
      onConfirm={() => { if (ending && !end.isPending) end.mutate(ending.id); }} />
    {deletion.dialog}
  </>;
}

type FormErrors = Record<string, string>;
const kinds: TargetKind[] = ["products", "categories", "brands"];
const steps = [
  { title: "offerBasics", description: "offerBasicsIntro", icon: Percent },
  { title: "targets", description: "targetsIntro", icon: Tags },
  { title: "schedule", description: "scheduleDatesIntro", icon: CalendarDays },
  { title: "previewPrices", description: "previewPricesIntro", icon: Check },
] as const;

function Basics({ input, change, errors }: { input: OfferInput; change: (value: Partial<Omit<OfferInput, "targets">>) => void; errors: FormErrors }) {
  const { t } = useLanguage();
  const error = (key: string) => errors[key] ? t(messageKey(errors[key], "checkForm")) : undefined;
  return <div className="grid gap-4">
    <BilingualField label={t("offerName")} required errors={{ en: error("name.en"), ar: error("name.ar") }}>{(language, attributes) =>
      <input {...attributes} className={fieldStyles} lang={language} dir={language === "ar" ? "rtl" : "ltr"} value={input.name[language]}
        onChange={(event) => change({ name: { ...input.name, [language]: event.target.value } })} />}
    </BilingualField>
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField label={t("discountType")} required>{(attributes) => <select {...attributes} className={fieldStyles} value={input.type}
        onChange={(event) => change({ type: event.target.value as DiscountKind })}>
        <option value="percent">{t("percent")}</option><option value="fixed">{t("fixed")}</option>
      </select>}</FormField>
      <FormField label={t("discountValue")} error={error("value")} required>{(attributes) =>
        <input {...attributes} className={fieldStyles} dir="ltr" type="number" min="0.01" max={input.type === "percent" ? 100 : undefined} step="0.01"
          value={input.value || ""} onChange={(event) => change({ value: Number(event.target.value) })} />}
      </FormField>
    </div>
  </div>;
}

function Targets({ selected, toggle, error }: { selected: OfferTarget[]; toggle: (target: OfferTarget) => void; error?: string }) {
  const { locale, t } = useLanguage();
  const [kind, setKind] = useState<TargetKind>("products");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState({ q: "", page: 1 });
  useEffect(() => {
    if (search.trim() === filter.q) return;
    const timer = setTimeout(() => setFilter({ q: search.trim(), page: 1 }), 300);
    return () => clearTimeout(timer);
  }, [filter.q, search]);
  const list = useQuery({ queryKey: ["offers", "targets", kind, filter], queryFn: () => listOfferTargets({ ...filter, kind, limit: 10 }) });
  const details = useQueries({ queries: kinds.flatMap((kind) => {
    const ids = selected.filter((target) => target.kind === kind).map((target) => target.id);
    return Array.from({ length: Math.ceil(ids.length / 100) }, (_, index) => {
      const chunk = ids.slice(index * 100, (index + 1) * 100);
      return { queryKey: ["offers", "selected", kind, chunk], queryFn: () => listOfferTargets({ kind, ids: chunk, limit: 100, page: 1 }) };
    });
  }) });
  const matching = (target: OfferTarget, option: TargetOption) => target.id === option.id && target.kind === option.kind;
  const display = details.flatMap((query) => query.data?.items ?? []).concat(list.data?.items ?? []);
  return <div className="grid gap-4">
    <FormField label={t("targetType")}>{(attributes) => <select {...attributes} className={fieldStyles + " max-w-xs"} value={kind} onChange={(event) => {
      setKind(event.target.value as TargetKind);
      setSearch("");
      setFilter({ q: "", page: 1 });
    }}>{kinds.map((value) => <option key={value} value={value}>{t(value)}</option>)}</select>}</FormField>
    <SearchBox label={t("targetSearch")} value={search} onChange={setSearch} />
    {selected.length > 0 && <div className="grid gap-2">
      <h3 className="text-sm font-bold">{t("chosenTargets")} ({selected.length})</h3>
      <ul className="flex flex-wrap gap-2">{selected.map((target) => {
        const label = display.find((item) => matching(target, item))?.name[locale] ?? target.id;
        return <li key={target.kind + target.id}><button type="button" className={secondaryButton + " max-w-full break-all"}
          aria-label={t("remove") + " · " + label} onClick={() => toggle(target)}>{label}<X size={15} /></button></li>;
      })}</ul>
    </div>}
    {list.isPending && <LoadingState />}
    {list.isError && <ErrorState retry={() => void list.refetch()} />}
    {list.data && <>
      {!list.data.items.length && <p className="text-sm text-muted">{t("empty")}</p>}
      <div className="grid min-w-0 gap-2 sm:grid-cols-2" role="group" aria-label={t("availableTargets")}>
        {list.data.items.map((item) => <button type="button" key={item.id} className={secondaryButton + " min-w-0 justify-start break-words text-start aria-pressed:border-green-900 aria-pressed:bg-green-100"}
          aria-pressed={selected.some((selection) => matching(selection, item))} onClick={() => toggle({ id: item.id, kind: item.kind })}>{item.name[locale]}</button>)}
      </div>
      <PageControls {...list.data} change={(page) => setFilter((previous) => ({ ...previous, page }))} />
    </>}
    {error && <p role="alert" className="text-sm text-error">{t(messageKey(error, "checkForm"))}</p>}
  </div>;
}

function Preview({ input, ready, onInvalid }: { input: OfferInput; ready: (valid: boolean) => void; onInvalid: (error: ApiError) => void }) {
  const { locale, t } = useLanguage();
  const [page, setPage] = useState(1);
  const result = useQuery<Page<OfferPreviewRow>, ApiError>({ staleTime: 0, queryKey: ["offers", "preview", input, page], queryFn: () => previewOffer(input, page) });
  useEffect(() => {
    if (result.error?.status === 422) onInvalid(result.error);
  }, [result.error, onInvalid]);
  useEffect(() => {
    ready(result.isSuccess && !result.isFetching);
    return () => ready(false);
  }, [result.isSuccess, result.isFetching, ready]);
  return <DataTable compact caption={t("previewPrices")} rows={result.data?.items ?? []} rowKey={(row) => row.variantId} loading={result.isPending} error={result.isError}
    retry={() => void result.refetch()} emptyAction={<p className="text-sm">{t("noPriceChanges")}</p>}
    pagination={result.data && { ...result.data, change: setPage }}
    columns={[
      { id: "product", heading: t("product"), cell: (item) => <div className="min-w-24 break-words sm:min-w-36"><p className="font-semibold">{item.name[locale]}</p><p className="text-muted">{item.label[locale]}</p></div> },
      { id: "old", heading: t("oldPrice"), cell: (item) => <bdi className="whitespace-nowrap text-muted">{formatCurrency(item.oldPrice, locale, 2)}</bdi> },
      { id: "new", heading: t("newPrice"), cell: (item) => <bdi className="font-bold whitespace-nowrap text-green-900">{formatCurrency(item.newPrice, locale, 2)}</bdi> },
    ]} />;
}

function Wizard({ current }: { current?: Offer }) {
  const { locale, t } = useLanguage();
  const dispatch = useAppDispatch();
  const draft = useAppSelector(selectOfferDraft);
  const router = useRouter();
  const { guardAction, setDirty } = useNavigationGuard();
  const client = useQueryClient();
  const notify = useToast();
  const [errors, setErrors] = useState<FormErrors>({});
  const [previewReady, setPreviewReady] = useState(false);
  const key = current?.id ?? "new";
  useEffect(() => {
    const existing = current && offerSchema.safeParse(current);
    dispatch(draftOpened({ key, existing: existing && existing.success ? existing.data : undefined }));
  }, [current, dispatch, key]);
  useEffect(() => () => { dispatch(draftClosed(key)); }, [dispatch, key]);
  useFormGuard(draft.key === key && draft.edited);

  const onInvalid = useCallback((error: ApiError) => {
    const fields = error.fields ?? {};
    const first = Object.keys(fields)[0];
    if (first) {
      setErrors(fields);
      dispatch(draftStepChanged(first === "targets" ? 1 : first === "startsAt" || first === "endsAt" ? 2 : 0));
    }
    notify(t(error.status === 409 ? "endedOffer" : apiMessage(error)));
  }, [dispatch, notify, t]);

  const save = useMutation({
    mutationFn: (input: OfferInput) => saveOffer(input, current?.id),
    onSuccess: () => {
      setDirty(false);
      dispatch(draftClosed(key));
      void client.invalidateQueries({ queryKey: ["offers"] });
      void client.invalidateQueries({ queryKey: ["products"] });
      notify(t("saved"));
      router.push("/offers");
    },
    onError: onInvalid,
  });

  if (draft.key !== key) return <div className={panelStyles}><LoadingState /></div>;
  const { input, step } = draft;
  const entry = steps[step];
  const title = current ? current.name[locale] : t("addOffer");
  const change = (value: Partial<Omit<OfferInput, "targets">>) => dispatch(draftChanged(value));
  const dateError = (field: "startsAt" | "endsAt") => errors[field] ? t(messageKey(errors[field], "invalidSchedule")) : undefined;

  function goTo(next: OfferStep) {
    setErrors({});
    setPreviewReady(false);
    dispatch(draftStepChanged(next));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const check = [offerBasicsSchema, offerTargetsSchema, offerDatesSchema, offerSchema][step].safeParse(input);
    if (!check.success) {
      setErrors(Object.fromEntries(check.error.issues.map(({ path, message }) => [path.join("."), message])));
      return;
    }
    if (step < 3) goTo((step + 1) as OfferStep);
    else if (previewReady && !save.isPending) save.mutate(offerSchema.parse(input));
  }

  return <>
    <MarketingBreadcrumb area="offers" current={title} />
    <CatalogHeading title={title} description={t(current ? "editOffer" : "offersIntro")} action={current && <ScheduleBadge status={current.status} />} />
    <form className={panelStyles + " grid min-w-0"} onSubmit={submit} noValidate>
      <ol className="grid grid-cols-2 gap-2 border-b border-sand-200 p-3 sm:grid-cols-4 sm:p-4" aria-label={t("currentStep")}>
        {steps.map(({ title, icon: Icon }, index) => <li key={title} aria-current={index === step ? "step" : undefined}
          className={"flex min-h-11 min-w-0 items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-semibold " + (index === step ? "bg-green-100 text-green-900" : "text-muted")}>
          <Icon size={16} className="shrink-0" aria-hidden="true" /><span>{t(title)}</span>
        </li>)}
      </ol>
      <div className="grid min-w-0 gap-4 p-4 sm:p-6">
        <div className="grid gap-1"><h2 className="text-xl font-bold">{t(entry.title)}</h2><p className="text-muted">{t(entry.description)}</p></div>
        {step === 0 && <Basics input={input} change={change} errors={errors} />}
        {step === 1 && <Targets selected={input.targets} toggle={(item) => dispatch(draftTargetToggled(item))} error={errors.targets} />}
        {step === 2 && <div className="grid gap-4 sm:grid-cols-2">
          <DateInput value={input.startsAt} onChange={(value) => change({ startsAt: value ?? "" })} label={t("startsAt")} required error={dateError("startsAt")} />
          <DateInput value={input.endsAt} onChange={(value) => change({ endsAt: value ?? "" })} label={t("endsAt")} required error={dateError("endsAt")} />
        </div>}
        {step === 3 && <Preview onInvalid={onInvalid} input={input} ready={setPreviewReady} />}
      </div>
      <div className="flex flex-wrap justify-between gap-2 border-t border-sand-200 p-3 sm:p-4">
        <button type="button" className={secondaryButton} onClick={() => guardAction(() => { dispatch(draftClosed(key)); router.push("/offers"); })}>{t("cancel")}</button>
        <div className="flex flex-wrap gap-2">
          {step > 0 && <button type="button" className={secondaryButton} onClick={() => goTo((step - 1) as OfferStep)}><ArrowLeft size={16} className="rtl:rotate-180" />{t("previousStep")}</button>}
          <button className={primaryButton} disabled={save.isPending || (step === 3 && !previewReady)}>
            {t(step < 3 ? "nextStep" : save.isPending ? "saving" : "saveOffer")}
            {step < 3 && <ArrowRight size={16} className="rtl:rotate-180" />}
          </button>
        </div>
      </div>
    </form>
  </>;
}

export function OfferWizard({ id }: { id?: string }) {
  const { t } = useLanguage();
  const result = useQuery({ queryKey: ["offers", "detail", id], queryFn: () => getOffer(id!), enabled: Boolean(id) });
  if (!id) return <Wizard />;
  if (result.isPending) return <div className={panelStyles}><LoadingState /></div>;
  if (!result.data) return <div className={panelStyles}><ErrorState retry={() => void result.refetch()} /></div>;
  if (result.data.status === "ended") return <><MarketingBreadcrumb area="offers" current={t("ended")} /><h1 className="text-xl font-bold">{t("endedOffer")}</h1></>;
  return <Wizard key={id} current={result.data} />;
}
