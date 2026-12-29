"use client";

import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { getMe, logout } from "@/lib/api/auth";
import { forbiddenEvent, sessionExpiredEvent, type ApiError } from "@/lib/api/client";
import type { Permission } from "@/lib/permissions";
import { useAppDispatch, useAppSelector, useAppStore } from "@/store/hooks";
import { selectAuthStatus, selectPermissions, selectUser, sessionCheckFailed, sessionCleared, sessionDenied, sessionExpired, sessionLoaded } from "@/store/auth";
import { localeChanged, resolveStaffLocale, selectLocale, writeLocaleCookie } from "@/store/preferences";
import { safeReturnPath } from "@/lib/session";
import { useLanguage, useToast } from "./providers";
import { Dialog, ErrorState, LoadingState, primaryButton, secondaryButton } from "./ui";

export const useAuth = () => {
  const user = useAppSelector(selectUser);
  if (!user) throw new Error("A signed-in staff member is required");
  return { user };
};

function loginRedirect() {
  return "/login?returnTo=" + encodeURIComponent(safeReturnPath(location.pathname + location.search));
}

export function useSignOut() {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { t } = useLanguage();
  const notify = useToast();
  return async () => {
    try {
      await logout();
      dispatch(sessionCleared());
      queryClient.clear();
      router.replace("/login");
    } catch {
      notify(t("requestError"));
    }
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const store = useAppStore();
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectUser);
  const status = useAppSelector(selectAuthStatus);
  const { t } = useLanguage();
  const request = useRef<AbortController | null>(null);

  const check = useCallback(async () => {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    try {
      const user = await getMe(controller.signal);
      if (controller.signal.aborted || ["signedOut", "expired"].includes(selectAuthStatus(store.getState()))) return;
      if (selectUser(store.getState())?.id !== user.id) {
        const preference = await resolveStaffLocale(user.id, selectLocale(store.getState()));
        if (controller.signal.aborted) return;
        dispatch(localeChanged(preference));
        writeLocaleCookie(preference);
      }
      if (!["signedOut", "expired"].includes(selectAuthStatus(store.getState()))) dispatch(sessionLoaded(user));
    } catch (error) {
      if (controller.signal.aborted) return;
      const status = (error as ApiError).status;
      if (status === 403) {
        queryClient.clear();
        dispatch(sessionDenied());
      } else if (status !== 401) dispatch(sessionCheckFailed());
    } finally {
      if (request.current === controller) request.current = null;
    }
  }, [dispatch, queryClient, store]);

  useEffect(() => {
    const onExpiry = () => {
      dispatch(sessionExpired());
      if (!selectUser(store.getState())) router.replace(loginRedirect());
    };
    const onVisibility = () => { if (document.visibilityState === "visible") void check(); };
    const refreshPermissions = () => { if (selectUser(store.getState())) void check(); };
    window.addEventListener(forbiddenEvent, refreshPermissions);
    window.addEventListener(sessionExpiredEvent, onExpiry);
    window.addEventListener("visibilitychange", onVisibility);
    void check();
    return () => {
      request.current?.abort();
      request.current = null;
      window.removeEventListener(forbiddenEvent, refreshPermissions);
      window.removeEventListener(sessionExpiredEvent, onExpiry);
      window.removeEventListener("visibilitychange", onVisibility);
    };
  }, [check, dispatch, router, store]);

  if (status === "forbidden") return <main><Forbidden signIn /></main>;
  if (!user) return status === "error" ? <main><ErrorState retry={() => void check()} /></main> : <main><LoadingState /></main>;

  return (
    <>
      {children}
      <Dialog open={status === "expired"} onOpenChange={() => {}} title={t("sessionExpired")} description={t("sessionBody")}>
        <button className={primaryButton} onClick={() => {
          dispatch(sessionCleared());
          queryClient.clear();
          router.replace(loginRedirect());
        }}>{t("signIn")}</button>
      </Dialog>
    </>
  );
}

export function Forbidden({ signIn = false }: { signIn?: boolean }) {
  const { t } = useLanguage();
  return (
    <div className="grid justify-items-center gap-4 rounded-2xl border border-sand-200 bg-white p-8 text-center">
      <ShieldAlert className="text-green-900" size={35} />
      <span className="font-semibold text-green-900">403</span>
      <h1 className="text-2xl font-bold">{t("forbidden")}</h1>
      <p className="text-muted">{t("forbiddenBody")}</p>
      <Link href={signIn ? "/login" : "/"} className={secondaryButton}>{t(signIn ? "signIn" : "backHome")}</Link>
    </div>
  );
}

export function RequirePermission({ permissions, children }: { permissions: readonly Permission[]; children: ReactNode }) {
  const granted = useAppSelector(selectPermissions);
  return permissions.some((permission) => granted.includes(permission)) ? children : <Forbidden />;
}
