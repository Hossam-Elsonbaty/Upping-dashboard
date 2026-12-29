"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  type StaffRecord,
  listStaff,
  createStaff,
  changeStaffRole,
  deactivateStaff,
  reactivateStaff,
  resetStaffPassword,
  getPermissionMatrix,
} from "@/lib/api/staff";
import { roles } from "@/lib/admin-validation";
import type { Role } from "@/lib/permissions";
import type { ApiError } from "@/lib/api/client";
import { useAuth } from "../auth-provider";
import { CatalogHeading, PageControls, SearchBox, useListUrl } from "../catalog/common";
import { useLanguage, useToast } from "../providers";
import { Dialog, ErrorState, LoadingState, fieldStyles, primaryButton, secondaryButton } from "../ui";
import { card, row, Section } from "../sales/shared";
type Mode = "reactivateStaffLabel" | "createStaffLabel" | "changeRole" | "resetStaffPasswordLabel" | "deactivateStaffLabel";
type Edit = { mode: Mode; person?: StaffRecord };
function StaffDialog({ edit, close }: { edit: Edit; close: () => void }) {
  const { t } = useLanguage(),
    notify = useToast(),
    client = useQueryClient(),
    { person, mode } = edit;
  const save = useMutation({
    mutationFn: (data: FormData) => {
      const val = (k: string) => String(data.get(k) ?? "");
      if (mode === "createStaffLabel")
        return createStaff({
          email: val("email"),
          name: val("name"),
          role: val("role") as Role,
        });
      if (mode === "changeRole") return changeStaffRole(person!.id, val("role") as Role);
      if (mode === "deactivateStaffLabel") return deactivateStaff(person!.id);
      if (mode === "reactivateStaffLabel") return reactivateStaff(person!.id);
      return resetStaffPassword(person!.id).then(() => person!);
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["staff"] });
      notify(t(mode === "createStaffLabel" ? "staffCreatedEmail" : mode === "resetStaffPasswordLabel" ? "sentReset" : "saved"));
      close();
    },
  });
  const failure = save.error as ApiError | null;
  const error = failure?.fields;
  return (
    <Dialog
      open
      title={t(mode)}
      description={person?.name}
      onOpenChange={(open) => {
        if (!open && !save.isPending) close();
      }}
    >
      <form
        className="grid gap-4"
        onSubmit={(ev) => {
          ev.preventDefault();
          save.mutate(new FormData(ev.currentTarget));
        }}
      >
        {mode === "createStaffLabel" &&
          (["name", "email"] as const).map((k) => (
            <label className="grid gap-1" key={k}>
              {t(k)}
              {error?.[k] && <span className="text-error">{t(error[k] === "duplicateValue" ? "duplicateValue" : "checkForm")}</span>}
              <input aria-invalid={Boolean(error?.[k])} name={k} type={k === "email" ? "email" : "text"} required className={fieldStyles} />
            </label>
          ))}
        {(mode === "createStaffLabel" || mode === "changeRole") && (
          <label className="grid gap-1">
            {t("role")}
            <select name="role" defaultValue={person?.role ?? "Warehouse"} className={fieldStyles}>
              {roles.map((r) => (
                <option key={r} value={r}>
                  {t(r)}
                </option>
              ))}
            </select>
          </label>
        )}
        
        {mode === "resetStaffPasswordLabel" && <p>{person?.email} · {t("resetConfirm")}</p>}
        {save.isError && (
          <p role="alert">
            {t(
              failure?.status === 429 ? "rateLimited" : error?.role === "ownAccount"
                ? "ownAccount"
                : error?.role === "lastOwner"
                  ? "lastOwner"
                  : error?.email === "duplicateValue"
                    ? "duplicateValue"
                    : "checkForm",
            )}
          </p>
        )}
        <button className={primaryButton} disabled={save.isPending}>
          {t("confirmAction")}
        </button>
      </form>
    </Dialog>
  );
}
export function StaffPage() {
  const { t } = useLanguage(),
    url = useListUrl(),
    { user } = useAuth(),
    [edit, setEdit] = useState<Edit | null>(null);
  const params = { page: url.page, limit: 12, q: url.query };
  const list = useQuery({ queryKey: ["staff", params], queryFn: () => listStaff(params) }),
    matrix = useQuery({ queryKey: ["staff", "permissions"], queryFn: getPermissionMatrix });
  return (
    <>
      <CatalogHeading
        title={t("staff")}
        description={t("staffIntro")}
        action={
          <button className={primaryButton} onClick={() => setEdit({ mode: "createStaffLabel" })}>
            {t("createStaffLabel")}
          </button>
        }
      />
      <SearchBox label={t("search")} value={url.search} onChange={url.setSearch} />
      {list.isPending ? (
        <LoadingState />
      ) : list.isError ? (
        <ErrorState retry={() => void list.refetch()} />
      ) : (
        <section className={card} data-testid="staff-list">
          {list.data.items.map((person) => (
            <article className="grid gap-2 border-b border-sand-200 pb-3" key={person.id}>
              <div>
                <strong>{person.name}</strong> · {t(person.role)} ·{" "}
                {t(person.active ? "active" : "inactiveStaff")}
                <p>{person.email}</p>
              </div>
              <div className={row}>
                {(person.active ? ["changeRole", "deactivateStaffLabel", "resetStaffPasswordLabel"] as const : ["reactivateStaffLabel"] as const).map((mode) => (
                  <button
                    key={mode}
                    className={secondaryButton}
                    disabled={
                      (person.email === user.email && mode !== "resetStaffPasswordLabel")
                    }
                    onClick={() => setEdit({ person, mode })}
                  >
                    {t(mode)}
                  </button>
                ))}
              </div>
            </article>
          ))}
          {!list.data.items.length && <p>{t("noResults")}</p>}
          <PageControls {...list.data} change={(page) => url.update({ page: String(page) })} />
        </section>
      )}
      <Section title={t("permissionMatrix")}>
        {matrix.isPending ? (
          <LoadingState />
        ) : matrix.isError ? (
          <ErrorState retry={() => void matrix.refetch()} />
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={t("permissionMatrix")}>
            <table className="w-full text-start text-sm">
              <caption className="sr-only">{t("permissionMatrix")}</caption>
              <thead>
                <tr>
                  <th className="p-2 text-start">{t("permission")}</th>
                  {roles.map((r) => (
                    <th key={r} className="p-2">
                      {t(r)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {matrix.data.Owner.map((p) => (
                  <tr key={p} className="border-t border-sand-200">
                    <th scope="row" className="p-2 text-start">
                      <bdi>{p}</bdi>
                    </th>
                    {roles.map((r) => (
                      <td key={r} className="text-center">
                        {matrix.data[r].includes(p) ? "✓" : "—"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>
      {edit && <StaffDialog edit={edit} close={() => setEdit(null)} />}
    </>
  );
}
