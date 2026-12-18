import { validationFields } from "../validation-errors";
import axios from "axios";

export interface ApiError {
  status: number;
  code: string;
  message: string;
  fields?: Record<string, string>;
}

export const sessionExpiredEvent = "upping:session-expired";
export const forbiddenEvent = "upping:forbidden";

export const api = axios.create({
  baseURL: "/api/admin/v1",
  withCredentials: true,
  timeout: 10000,
});

api.interceptors.response.use(undefined, (error: unknown) => {
  if (!axios.isAxiosError(error)) return Promise.reject(error);
  const status = error.response?.status ?? 0;
  const body = error.response?.data?.error;
  const result: ApiError = {
    status,
    code: body?.code ?? (status ? "REQUEST_FAILED" : "NETWORK_ERROR"),
    message: body?.message ?? error.message,
    fields: body?.fields,
  };
  result.fields = validationFields(result);
  if (typeof window !== "undefined") {
    if (status === 401 && error.config?.url !== "/auth/login") window.dispatchEvent(new Event(sessionExpiredEvent));
    if (status === 403) window.dispatchEvent(new Event(forbiddenEvent));
  }
  return Promise.reject(result);
});

export interface Page<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  pages: number;
}

export type Bilingual = { en: string; ar: string };
