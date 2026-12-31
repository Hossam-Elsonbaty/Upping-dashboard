"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Info } from "lucide-react";
import * as Toast from "@radix-ui/react-toast";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Provider } from "react-redux";
import { messages, type Locale } from "@/lib/i18n";
import { forbiddenEvent } from "@/lib/api/client";
import { makeStore } from "@/store";
import { selectUser } from "@/store/auth";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { localeChanged, readSidebarPreference, saveStaffLocale, selectLocale, sidebarChanged, writeLocaleCookie } from "@/store/preferences";
import { selectCurrentToast, toastAdded, toastDismissed } from "@/store/toasts";
import { ConfirmDialog } from "./ui";
import { Scrollbars } from "./scrollbars";

type MessageKey = keyof typeof messages.en;
const DirtyContext = createContext<{ setDirty: (dirty: boolean) => void; navigate: (path: string) => void; guardAction: (action: () => void) => void }>({
  setDirty: () => {},
  navigate: () => {},
  guardAction: (action) => action(),
});

export function useLanguage() {
  const locale = useAppSelector(selectLocale);
  const staffId = useAppSelector(selectUser)?.id;
  const dispatch = useAppDispatch();
  const t = useCallback((key: MessageKey) => messages[locale][key], [locale]);
  const setLocale = useCallback((value: Locale) => {
    dispatch(localeChanged(value));
    writeLocaleCookie(value);
    if (staffId) void saveStaffLocale(staffId, value);
  }, [dispatch, staffId]);
  return { locale, t, setLocale };
}

export function useToast() {
  const dispatch = useAppDispatch();
  return useCallback((message: string) => dispatch(toastAdded(message)), [dispatch]);
}
export const useNavigationGuard = () => useContext(DirtyContext);

export function Providers({ locale: initialLocale, children }: { locale: Locale; children: ReactNode }) {
  const [store] = useState(() => makeStore(initialLocale));
  const [query] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 15000 } } }));
  return <Provider store={store}><QueryClientProvider client={query}><AppProviders>{children}</AppProviders></QueryClientProvider></Provider>;
}

function AppProviders({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const dispatch = useAppDispatch();
  const { locale, t } = useLanguage();
  const toast = useAppSelector(selectCurrentToast);
  const notify = useToast();
  const [dirty, setDirtyState] = useState(false);
  const dirtySource = useRef<{ url: string; path: string; state: unknown } | null>(null);
  const [pending, setPending] = useState<{ run: () => void } | null>(null);

  useEffect(() => { dispatch(sidebarChanged(readSidebarPreference())); }, [dispatch]);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
  }, [locale]);

  const setDirty = useCallback((value: boolean) => {
    dirtySource.current = value ? { url: location.href, path: location.pathname, state: history.state } : null;
    setDirtyState(value);
  }, []);

  const guardAction = useCallback((run: () => void) => {
    if (dirtySource.current) setPending({ run });
    else run();
  }, []);
  const navigate = useCallback((path: string) => guardAction(() => router.push(path)), [guardAction, router]);

  useLayoutEffect(() => {
    const guardHistory = (event: PopStateEvent) => {
      const source = dirtySource.current;
      if (!source || location.pathname === source.path) return;
      const target = location.pathname + location.search + location.hash;
      event.stopImmediatePropagation();
      history.pushState(source.state, "", source.url);
      setPending({ run: () => router.replace(target) });
    };
    window.addEventListener("popstate", guardHistory, true);
    return () => window.removeEventListener("popstate", guardHistory, true);
  }, [router]);

  useEffect(() => {
    const onForbidden = () => notify(t("forbidden"));
    window.addEventListener(forbiddenEvent, onForbidden);
    return () => window.removeEventListener(forbiddenEvent, onForbidden);
  }, [notify, t]);

  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    const onClick = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(anchor instanceof HTMLAnchorElement) || anchor.target || anchor.hasAttribute("download")) return;
      const target = new URL(anchor.href);
      if (target.origin === location.origin && target.pathname !== pathname) {
        event.preventDefault();
        event.stopPropagation();
        navigate(target.pathname + target.search + target.hash);
      }
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty, navigate, pathname]);

  return (
    <DirtyContext.Provider value={{ setDirty, navigate, guardAction }}>
      <Toast.Provider duration={4500}>
        <Scrollbars />
        {children}
        {toast && <Toast.Root key={toast.id} defaultOpen onOpenChange={(open) => { if (!open) dispatch(toastDismissed(toast.id)); }} className="rounded-xl bg-green-900 p-4 text-sand-100 shadow-lg">
          <Toast.Title><Info className="me-2 inline" aria-hidden="true" size={18} />{toast.message}</Toast.Title>
        </Toast.Root>}
        <Toast.Viewport className="fixed end-4 bottom-4 z-[60] grid w-[min(22rem,calc(100%-2rem))] gap-2" />
      </Toast.Provider>
      <ConfirmDialog open={pending !== null} onOpenChange={(open) => { if (!open) setPending(null); }} title={t("unsaved")} description={t("unsavedBody")} action={t("discard")} onConfirm={() => {
        setDirty(false);
        setPending(null);
        pending?.run();
      }} />
    </DirtyContext.Provider>
  );
}
