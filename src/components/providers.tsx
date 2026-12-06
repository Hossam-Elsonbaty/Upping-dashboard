"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import * as Toast from "@radix-ui/react-toast";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { isLocale, localeCookie, messages, type Locale } from "@/lib/i18n";
import { forbiddenEvent } from "@/lib/api/client";
import { ConfirmDialog } from "./ui";

type MessageKey = keyof typeof messages.en;
type Language = { locale: Locale; t: (key: MessageKey) => string; setLocale: (locale: Locale) => void; identify: (id: string | null) => void };
const LanguageContext = createContext<Language | null>(null);
const ToastContext = createContext<(message: string) => void>(() => undefined);
const DirtyContext = createContext<{ setDirty: (dirty: boolean) => void; navigate: (path: string) => void }>({
  setDirty: () => {},
  navigate: () => {},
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
  const [userId, setUserId] = useState<string | null>(null);
  const [toast, setToast] = useState({ message: "", key: 0 });
  const [dirty, setDirty] = useState(false);
  const [destination, setDestination] = useState<string | null>(null);

  const setLocale = useCallback((value: Locale) => {
    setLanguage(value);
    if (userId) localStorage.setItem("upping.locale." + userId, value);
    document.cookie = localeCookie + "=" + value + "; Max-Age=31536000; Path=/; SameSite=Lax" + (location.protocol === "https:" ? "; Secure" : "");
  }, [userId]);

  const identify = useCallback((id: string | null) => {
    setUserId(id);
    if (id) {
      const stored = localStorage.getItem("upping.locale." + id);
      if (isLocale(stored)) {
        setLanguage(stored);
        document.cookie = localeCookie + "=" + stored + "; Max-Age=31536000; Path=/; SameSite=Lax" + (location.protocol === "https:" ? "; Secure" : "");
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

  const navigate = useCallback((path: string) => {
    if (dirty) setDestination(path);
    else router.push(path);
  }, [dirty, router]);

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
        setDestination(target.pathname + target.search + target.hash);
      }
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty, pathname]);

  return (
    <QueryClientProvider client={query}>
      <LanguageContext.Provider value={language}>
        <ToastContext.Provider value={notify}>
          <DirtyContext.Provider value={{ setDirty, navigate }}>
            <Toast.Provider duration={4500}>
              {children}
              {toast.message && <Toast.Root key={toast.key} defaultOpen className="rounded-xl bg-plum p-4 text-white shadow-lg">
                <Toast.Title>{toast.message}</Toast.Title>
              </Toast.Root>}
              <Toast.Viewport className="fixed end-4 bottom-4 z-[60] grid w-[min(22rem,calc(100%-2rem))] gap-2" />
            </Toast.Provider>
            <ConfirmDialog open={destination !== null} onOpenChange={(open) => { if (!open) setDestination(null); }} title={t("unsaved")} description={t("unsavedBody")} action={t("discard")} onConfirm={() => {
              if (destination) router.push(destination);
              setDirty(false);
              setDestination(null);
            }} />
          </DirtyContext.Provider>
        </ToastContext.Provider>
      </LanguageContext.Provider>
    </QueryClientProvider>
  );
}
