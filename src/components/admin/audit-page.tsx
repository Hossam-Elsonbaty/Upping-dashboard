"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { listAudit, type AuditEntry } from "@/lib/api/audit";
import { CatalogHeading, PageControls, useListUrl } from "../catalog/common";
import { useLanguage } from "../providers";
import { Dialog, ErrorState, LoadingState, fieldStyles, secondaryButton } from "../ui";
import { card } from "../sales/shared";
export function AuditPage() {
  const { t, locale } = useLanguage(),
    url = useListUrl(),
    [selected, setSelected] = useState<AuditEntry | null>(null);
  const params = { ...Object.fromEntries(url.params), page: url.page, limit: 15 };
  const query = useQuery({ queryKey: ["audit", params], queryFn: () => listAudit(params) });
  const fmt = new Intl.DateTimeFormat(locale, {
    timeZone: "Africa/Cairo",
    dateStyle: "medium",
    timeStyle: "short",
  });
  return (
    <>
      <CatalogHeading title={t("audit")} description={t("auditIntro")} />
      <div className={card + " sm:grid-cols-2 xl:grid-cols-5"}>
        {(["actor", "entity", "action", "from", "to"] as const).map((k) => (
          <label key={k} className="grid min-w-0 gap-1 font-semibold">
            {t(k === "from" ? "fromDate" : k === "to" ? "toDate" : k)}
            <input
              className={fieldStyles}
              type={k === "from" || k === "to" ? "date" : "search"}
              value={url.params.get(k) ?? ""}
              onChange={(ev) => url.update({ [k]: ev.target.value })}
            />
          </label>
        ))}
      </div>
      {query.isPending ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorState retry={() => void query.refetch()} />
      ) : (
        <section className={card} data-testid="audit-list">
          {query.data.items.map((entry) => (
            <article
              key={entry.id}
              className="flex flex-wrap items-center justify-between gap-2 border-b border-sand-200 pb-3"
            >
              <div>
                <strong>
                  <bdi>
                    {entry.entity} · {entry.action}
                  </bdi>
                </strong>
                <p>
                  {entry.actorName} · <bdi>{entry.actor}</bdi> · {fmt.format(new Date(entry.at))}
                </p>
                <small>{entry.entityId}</small>
              </div>
              <button className={secondaryButton} onClick={() => setSelected(entry)}>
                {t("auditDetails")}
              </button>
            </article>
          ))}
          {!query.data.items.length && <p>{t("noResults")}</p>}
          <PageControls {...query.data} change={(p) => url.update({ page: String(p) })} />
        </section>
      )}
      {selected && (
        <Dialog
          open
          title={t("auditDetails")}
          description={selected.entity + " · " + selected.entityId}
          onOpenChange={(open) => {
            if (!open) setSelected(null);
          }}
        >
          {(["before", "after"] as const).map((k) => (
            <section key={k}>
              <h2 className="font-bold">{t(k)}</h2>
              <pre
                dir="ltr"
                className="whitespace-pre-wrap break-all rounded-lg bg-sand-50 p-3 text-start text-sm"
              >
                {JSON.stringify(selected[k], null, 2)}
              </pre>
            </section>
          ))}
        </Dialog>
      )}
    </>
  );
}
