import type { components } from "../admin.generated";
import { api, type Page } from "./client";
import type { Subscriber, Filters } from "./sales-types";
export async function listSubscribers(params: Filters) {
  return (await api.get<Page<Subscriber & components["schemas"]["Subscriber"]>>("/newsletter", { params })).data;
}
export async function unsubscribe(id: string) {
  await api.post("/newsletter/" + id + "/unsubscribe", {});
}
export async function exportSubscribers(params: Filters) {
  return (await api.get<Blob>("/newsletter/export", { params, responseType: "blob" })).data;
}
