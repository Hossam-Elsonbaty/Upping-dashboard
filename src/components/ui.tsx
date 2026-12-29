"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { AlertCircle, Inbox, X } from "lucide-react";
import { useId, type ReactNode } from "react";
import { useLanguage } from "./providers";

export const buttonStyles = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:bg-sand-100 disabled:text-ink-2";
export const destructiveButton = buttonStyles + " bg-error text-white hover:underline";
export const primaryButton = buttonStyles + " bg-green-900 text-sand-100 hover:bg-green-800";
export const secondaryButton = buttonStyles + " border border-green-900 bg-white text-green-900 hover:bg-green-50";
export const iconButton = "inline-grid size-11 shrink-0 place-items-center rounded-lg text-green-900 hover:bg-green-50 disabled:text-muted";
export const fieldStyles = "min-h-11 w-full min-w-0 rounded-lg border border-sand-200 bg-white px-3 py-2 text-base text-green-900 placeholder:text-muted focus:border-green-900";
export const panelStyles = "rounded-2xl border border-sand-200 bg-white";

export function Dialog({ open, onOpenChange, title, description, children }: {
  open: boolean; onOpenChange: (open: boolean) => void; title: string; description?: string; children: ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-green-900/45" />
        <DialogPrimitive.Content {...(!description ? { "aria-describedby": undefined } : {})} className="fixed top-1/2 left-1/2 z-50 grid max-h-[88dvh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 gap-4 overflow-y-auto rounded-2xl border border-sand-200 bg-white p-5 shadow-xl">
          <div className="flex items-start justify-between gap-2">
            <DialogPrimitive.Title className="pt-1 text-xl font-bold">{title}</DialogPrimitive.Title>
            <DialogPrimitive.Close className={iconButton} aria-label={t("close")}><X size={19} /></DialogPrimitive.Close>
          </div>
          {description && <DialogPrimitive.Description className="text-muted">{description}</DialogPrimitive.Description>}
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export function ConfirmDialog({ open, onOpenChange, title, description, action, onConfirm }: {
  open: boolean; onOpenChange: (open: boolean) => void; title: string; description: string; action: string; onConfirm: () => void;
}) {
  const { t } = useLanguage();
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={title} description={description}>
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" className={secondaryButton} onClick={() => onOpenChange(false)}>{t("cancel")}</button>
        <button type="button" className={destructiveButton} onClick={onConfirm}>{action}</button>
      </div>
    </Dialog>
  );
}

export function FormField({ label, required, error, children }: {
  label: ReactNode; required?: boolean; error?: string; children: (attributes: {
    id: string; "aria-required"?: boolean; "aria-invalid"?: boolean; "aria-describedby"?: string;
  }) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="grid min-w-0 gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">{label} {required && <span aria-hidden="true" className="text-error">*</span>}</label>
      {children({ id, "aria-required": required || undefined, "aria-invalid": !!error || undefined, "aria-describedby": error ? id + "-error" : undefined })}
      {error && <p id={id + "-error"} className="text-sm text-error">{error}</p>}
    </div>
  );
}

export function BilingualField({ label, required, errors, children }: {
  label: string; required?: boolean; errors?: { en?: string; ar?: string }; children: (locale: "en" | "ar", attributes: {
    id: string; "aria-required"?: boolean; "aria-invalid"?: boolean; "aria-describedby"?: string;
  }) => ReactNode;
}) {
  const { t, locale } = useLanguage();
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {([locale, locale === "ar" ? "en" : "ar"] as const).map((language) => (
        <FormField key={language} label={label + " · " + t(language === "en" ? "english" : "arabic")} required={required} error={errors?.[language]}>
          {(attributes) => children(language, attributes)}
        </FormField>
      ))}
    </div>
  );
}

export function EmptyState({ action }: { action?: ReactNode }) {
  const { t } = useLanguage();
  return <div className="grid justify-items-center gap-3 p-8 text-center text-muted"><Inbox aria-hidden="true" size={27} /><p>{t("empty")}</p>{action}</div>;
}

export function ErrorState({ retry }: { retry: () => void }) {
  const { t } = useLanguage();
  return <div role="alert" className="grid justify-items-center gap-3 p-8 text-center"><AlertCircle aria-hidden="true" className="text-error" /><p>{t("requestError")}</p><button type="button" className={secondaryButton} onClick={retry}>{t("tryAgain")}</button></div>;
}

export function LoadingState() {
  const { t } = useLanguage();
  return <div role="status" className="grid gap-3 p-6"><span className="sr-only">{t("loading")}</span>{[1, 2, 3].map((item) => <div key={item} className="h-9 animate-pulse rounded bg-green-50" />)}</div>;
}
