import type { components } from "../admin.generated";
import { api, type Page } from "./client";
export interface AuditEntry {
  id: string;
  at: string;
  actor: string;
  actorName: string;
  entity: string;
  entityId: string;
  action: string;
  before: unknown;
  after: unknown;
}
export interface AuditFilters {
  page: number;
  limit: number;
  actor?: string;
  entity?: string;
  action?: string;
  from?: string;
  to?: string;
}
export async function listAudit(params: AuditFilters): Promise<Page<AuditEntry>> {
  return (await api.get<components["schemas"]["PagedOfAuditRow"]>("/audit", { params })).data;
}
