"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { getMe, logout } from "@/lib/api/auth";
import { sessionExpiredEvent, type ApiError } from "@/lib/api/client";
import { hasPermission, type Permission, type StaffUser } from "@/lib/permissions";
import { safeReturnPath } from "@/lib/session";
import { useLanguage, useToast } from "./providers";
import { Dialog, ErrorState, LoadingState, primaryButton, secondaryButton } from "./ui";

const AuthContext = createContext<{ user: StaffUser; signOut: () => Promise<void> } | null>(null);
export const useAuth = () => {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("Auth provider missing");
  return auth;
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const query = useQuery<StaffUser, ApiError>({ queryKey: ["staff", "me"], queryFn: getMe, refetchOnMount: "always", refetchOnWindowFocus: "always" });
  const router = useRouter();
  const { t, identify } = useLanguage();
  const notify = useToast();
  const ready = useRef(false);
  const [expired, setExpired] = useState(false);

  function loginRedirect() {
    return "/login?returnTo=" + encodeURIComponent(safeReturnPath(location.pathname + location.search));
  }

  useEffect(() => {
    if (query.data) {
      ready.current = true;
      identify(query.data.id);
    }
  }, [query.data, identify]);

  useEffect(() => {
    const onExpiry = () => {
      if (ready.current) setExpired(true);
      else router.replace(loginRedirect());
    };
    window.addEventListener(sessionExpiredEvent, onExpiry);
    return () => window.removeEventListener(sessionExpiredEvent, onExpiry);
  }, [router]);

  if (query.isLoading) return <main><LoadingState /></main>;
  if (!query.data) {
    if (query.error?.status === 401) return <main><LoadingState /></main>;
    return <main><ErrorState retry={() => void query.refetch()} /></main>;
  }

  const signOut = async () => {
    try {
      await logout();
      identify(null);
      ready.current = false;
      queryClient.clear();
      router.replace("/login");
    } catch {
      notify(t("requestError"));
    }
  };

  return (
    <AuthContext.Provider value={{ user: query.data, signOut }}>
      {children}
      <Dialog open={expired} onOpenChange={() => {}} title={t("sessionExpired")} description={t("sessionBody")}>
        <button className={primaryButton} onClick={() => {
          ready.current = false;
          queryClient.clear();
          router.replace(loginRedirect());
        }}>{t("signIn")}</button>
      </Dialog>
    </AuthContext.Provider>
  );
}

export function Forbidden() {
  const { t } = useLanguage();
  return (
    <div className="grid justify-items-center gap-4 rounded-2xl border border-border bg-surface p-8 text-center">
      <ShieldAlert className="text-primary" size={35} />
      <span className="font-semibold text-primary">403</span>
      <h1 className="text-2xl font-bold">{t("forbidden")}</h1>
      <p className="text-muted">{t("forbiddenBody")}</p>
      <Link href="/" className={secondaryButton}>{t("backHome")}</Link>
    </div>
  );
}

export function RequirePermission({ permissions, children }: { permissions: readonly Permission[]; children: ReactNode }) {
  const { user } = useAuth();
  return hasPermission(user, permissions) ? children : <Forbidden />;
}
