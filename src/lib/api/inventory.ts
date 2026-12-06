import { api, type Page } from "./client";
import type { StockAdjustment, StockMovement } from "./catalog-types";

export async function adjustStock(input: StockAdjustment): Promise<StockMovement> {
  return (await api.post<StockMovement>("/inventory/adjustments", input)).data;
}

export async function listStockMovements(variantId: string, page = 1): Promise<Page<StockMovement>> {
  return (await api.get<Page<StockMovement>>("/inventory/movements", { params: { variantId, page, limit: 10 } })).data;
}
