import type { components } from "../admin.generated";
import { api, type Page } from "./client";
import type { Review, Filters } from "./sales-types";
export async function listReviews(params: Filters) {
  return (await api.get<Page<Review>>("/reviews", { params })).data;
}
export async function moderateReviews(ids: string[], status: "published" | "hidden") {
  await api.patch("/reviews/status", { ids, status } satisfies components["schemas"]["Moderation"]);
}
