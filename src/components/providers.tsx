"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import * as Toast from "@radix-ui/react-toast";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { isLocale, localeCookie, messages, type Locale } from "@/lib/i18n";
import { forbiddenEvent } from "@/lib/api/client";
import { ConfirmDialog } from "./ui";

type MessageKey = keyof typeof messages.en;
type Language = { locale: Locale; t: (key: MessageKey) => string; setLocale: (locale: Locale) => void; identify: (id: string | null) => void };
const LanguageContext = createContext<Language | null>(null);
const ToastContext = createContext<(message: string) => void>(() => undefined);
const DirtyContext = createContext<{ setDirty: (dirty: boolean) => void; navigate: (path: string) => void; guardAction: (action: () => void) => void }>({
  setDirty: () => {},
  navigate: () => {},
  guardAction: (action) => action(),
});

export function useLanguage() {
  const language = useContext(LanguageContext);
  if (!language) throw new Error("Language provider missing");
  return language;
}

export const useToast = () => useContext(ToastContext);
export const useNavigationGuard = () => useContext(DirtyContext);

export function Providers({ locale: initialLocale, children }: { locale: Locale; children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [query] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 15000 } } }));
  const [locale, setLanguage] = useState(initialLocale);
  const localePreference = useRef(initialLocale);
  const [userId, setUserId] = useState<string | null>(null);
  const [toast, setToast] = useState({ message: "", key: 0 });
  const [dirty, setDirtyState] = useState(false);
  const dirtySource = useRef<{ url: string; path: string; state: unknown } | null>(null);
  const [pending, setPending] = useState<{ run: () => void } | null>(null);

  const setLocale = useCallback((value: Locale) => {
    localePreference.current = value;
    setLanguage(value);
    if (userId) localStorage.setItem("upping.locale." + userId, value);
    document.cookie = localeCookie + "=" + value + "; Max-Age=31536000; Path=/; SameSite=Lax" + (location.protocol === "https:" ? "; Secure" : "");
  }, [userId]);

  const identify = useCallback((id: string | null) => {
    setUserId(id);
    if (id) {
      const stored = localStorage.getItem("upping.locale." + id);
      if (isLocale(stored)) {
        localePreference.current = stored;
        setLanguage(stored);
        document.cookie = localeCookie + "=" + stored + "; Max-Age=31536000; Path=/; SameSite=Lax" + (location.protocol === "https:" ? "; Secure" : "");
      } else {
        localStorage.setItem("upping.locale." + id, localePreference.current);
      }
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
  }, [locale]);

  const t = useCallback((key: MessageKey) => messages[locale][key], [locale]);
  const notify = useCallback((message: string) => setToast((previous) => ({ message, key: previous.key + 1 })), []);
  const language = useMemo(() => ({ locale, t, setLocale, identify }), [locale, t, setLocale, identify]);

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
    <QueryClientProvider client={query}>
      <LanguageContext.Provider value={language}>
        <ToastContext.Provider value={notify}>
          <DirtyContext.Provider value={{ setDirty, navigate, guardAction }}>
            <Toast.Provider duration={4500}>
              {children}
              {toast.message && <Toast.Root key={toast.key} defaultOpen className="rounded-xl bg-plum p-4 text-white shadow-lg">
                <Toast.Title>{toast.message}</Toast.Title>
              </Toast.Root>}
              <Toast.Viewport className="fixed end-4 bottom-4 z-[60] grid w-[min(22rem,calc(100%-2rem))] gap-2" />
            </Toast.Provider>
            <ConfirmDialog open={pending !== null} onOpenChange={(open) => { if (!open) setPending(null); }} title={t("unsaved")} description={t("unsavedBody")} action={t("discard")} onConfirm={() => {
              setDirty(false);
              setPending(null);
              pending?.run();
            }} />
          </DirtyContext.Provider>
        </ToastContext.Provider>
      </LanguageContext.Provider>
    </QueryClientProvider>
  );
}
