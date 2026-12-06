"use client";

import * as Dialog from "@radix-ui/react-dialog";
import * as Dropdown from "@radix-ui/react-dropdown-menu";
import {
  Bell, Boxes, ChevronDown, CircleHelp, ClipboardList, FileClock, Image, LayoutGrid, LogOut, Mail,
  Megaphone, Menu, Package, PanelLeftClose, PanelLeftOpen, Settings, ShoppingBag, Star, Tag, Ticket,
  UserCircle, Users, X, type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { hasPermission, navigation, visibleNavigation } from "@/lib/permissions";
import { getDashboardSummary } from "@/lib/api/dashboard";
import { AuthProvider, Forbidden, useAuth, useSignOut } from "./auth-provider";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { saveSidebarPreference, selectSidebarCollapsed, sidebarChanged } from "@/store/preferences";
import { useLanguage, useNavigationGuard } from "./providers";
import { iconButton } from "./ui";

const icons: Record<string, LucideIcon> = {
  dashboard: LayoutGrid, orders: ClipboardList, customers: Users, reviews: Star, products: Package,
  categories: Boxes, brands: Tag, offers: Ticket, promos: Ticket, newsletter: Mail, banners: Image,
  announcements: Megaphone, media: Image, settings: Settings, staff: Users, audit: FileClock,
};

export function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex shrink-0 items-center gap-2.5 whitespace-nowrap" dir="ltr">
      <span className="grid size-9 shrink-0 place-items-center rounded-[11px] bg-primary text-white"><ShoppingBag size={19} aria-hidden="true" /></span>
      {!compact && <span className="text-[23px] font-extrabold tracking-[-0.07em] text-primary" lang="en">upping<span className="text-[#a45b6b]">.</span></span>}
    </span>
  );
}

export function LanguageSwitch() {
  const { locale, t, setLocale } = useLanguage();
  return (
    <div className="flex shrink-0 items-center rounded-lg border border-border bg-cream p-0.5 text-sm font-bold" dir="ltr" role="group" aria-label={t("switchLanguage")}>
      {(["en", "ar"] as const).map((language) => <button key={language} type="button" onClick={() => setLocale(language)} aria-pressed={locale === language} className={"min-h-11 min-w-11 rounded-md px-2 " + (locale === language ? "bg-surface text-primary shadow-sm" : "text-muted hover:text-primary")}>{language.toUpperCase()}</button>)}
    </div>
  );
}

function Navigation({ compact, onSelect }: { compact?: boolean; onSelect?: (path: string) => void }) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const path = usePathname();
  return (
    <nav aria-label={t("admin")} className={"grid gap-4 overflow-y-auto px-3 pb-5 " + (compact ? "pt-2" : "pt-1")}>
      {visibleNavigation(user).map((group) => <div key={group.label} className="grid gap-0.5">
        {!compact && <p className="px-3 pb-1 text-xs font-bold uppercase tracking-[0.05em] text-muted">{t(group.label)}</p>}
        {group.items.map((item) => {
          const Icon = icons[item.icon] ?? CircleHelp;
          const active = item.path === "/" ? path === "/" : path === item.path || path.startsWith(item.path + "/");
          return <Link key={item.path} href={item.path} title={compact ? t(item.label) : undefined} aria-label={compact ? t(item.label) : undefined} aria-current={active ? "page" : undefined} onClick={onSelect ? (event) => { event.preventDefault(); onSelect(item.path); } : undefined} className={"flex min-h-11 items-center gap-2.5 rounded-lg py-2 text-sm font-semibold " + (compact ? "justify-center px-2 " : "px-3 ") + (active ? "bg-blush text-primary" : "text-muted hover:bg-blush-light hover:text-plum")}>
            <Icon size={17} aria-hidden="true" />{!compact && t(item.label)}
          </Link>;
        })}
      </div>)}
    </nav>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const signOut = useSignOut();
  const { t, locale } = useLanguage();
  const path = usePathname();
  const { navigate, guardAction } = useNavigationGuard();
  const compact = useAppSelector(selectSidebarCollapsed);
  const dispatch = useAppDispatch();
  const [drawer, setDrawer] = useState(false);
  const item = navigation.flatMap((group) => [...group.items]).find((entry) => entry.path === (path === "/" ? path : "/" + path.split("/")[1]));
  const canSeeOrders = hasPermission(user, ["orders.manage", "orders.ship"]);
  const summary = useQuery({ queryKey: ["dashboard", "summary"], queryFn: getDashboardSummary, enabled: canSeeOrders, refetchInterval: 60000 });
  const newCount = summary.data?.awaitingAction ?? 0;

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[auto_minmax(0,1fr)]">
      <a href="#main" className="sr-only z-50 rounded bg-surface p-3 focus:not-sr-only focus:absolute">{t("skipToContent")}</a>
      <aside className={"sticky top-0 hidden h-dvh flex-col border-e border-border bg-surface lg:flex " + (compact ? "w-[74px]" : "w-[232px]")}>
        <Link href="/" aria-label="Upping" className={"flex min-h-[70px] items-center " + (compact ? "justify-center" : "px-6")}><Wordmark compact={compact} /></Link>
        <Navigation compact={compact} />
      </aside>
      <div className="min-w-0">
        <header className="flex min-h-[70px] items-center justify-between gap-2 border-b border-border bg-surface px-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <div className="hidden lg:block">
              <button type="button" className={iconButton} aria-label={t(compact ? "expand" : "collapse")} onClick={() => { dispatch(sidebarChanged(!compact)); saveSidebarPreference(!compact); }}>
                {compact ? <PanelLeftOpen size={19} className="rtl:scale-x-[-1]" /> : <PanelLeftClose size={19} className="rtl:scale-x-[-1]" />}
              </button>
            </div>
            <Dialog.Root open={drawer} onOpenChange={setDrawer}>
              <Dialog.Trigger aria-label={t("menu")} className={iconButton + " lg:hidden"}><Menu size={21} /></Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Overlay className="fixed inset-0 z-30 bg-plum/45" />
                <Dialog.Content aria-describedby={undefined} className="fixed inset-y-0 start-0 z-40 flex w-[min(19rem,calc(100%-2rem))] flex-col border-e border-border bg-surface">
                  <div className="flex min-h-[70px] items-center justify-between px-4">
                    <Dialog.Title><span className="sr-only">{t("admin")}</span><Wordmark /></Dialog.Title>
                    <Dialog.Close className={iconButton} aria-label={t("close")}><X size={21} /></Dialog.Close>
                  </div>
                  <Navigation onSelect={(destination) => { setDrawer(false); navigate(destination); }} />
                </Dialog.Content>
              </Dialog.Portal>
            </Dialog.Root>
            <span className="truncate text-sm font-bold sm:text-base">{item ? t(item.label) : t("profile")}</span>
          </div>
          <div className="flex min-w-0 shrink-0 items-center gap-1 sm:gap-3">
            <LanguageSwitch />
            {canSeeOrders && <Link className={iconButton + " relative"} href="/orders" aria-label={t("newOrders") + " (" + newCount + ")"}><Bell size={19} />{newCount > 0 && <span className="absolute end-1 top-0.5 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[11px] font-bold text-white">{newCount}</span>}</Link>}
            <Dropdown.Root dir={locale === "ar" ? "rtl" : "ltr"}>
              <Dropdown.Trigger aria-label={t("profile")} className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xl px-1.5 hover:bg-blush-light sm:px-2">
                <span aria-hidden="true" className="grid size-8 place-items-center rounded-full bg-blush text-xs font-bold text-primary">{user.name.split(" ").map((name) => name[0]).slice(0, 2).join("")}</span>
                <span className="hidden text-start text-sm font-semibold md:block">{user.name}</span><ChevronDown size={14} className="hidden sm:block" />
              </Dropdown.Trigger>
              <Dropdown.Portal>
                <Dropdown.Content align="end" sideOffset={8} className="z-30 min-w-44 rounded-xl border border-border bg-surface p-1.5 shadow-lg">
                  <Dropdown.Item onSelect={() => navigate("/profile")} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-2 text-sm outline-none data-highlighted:bg-blush-light"><UserCircle size={16} />{t("profile")}</Dropdown.Item>
                  <Dropdown.Item onSelect={() => navigate("/profile#password")} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-2 text-sm outline-none data-highlighted:bg-blush-light"><Settings size={16} />{t("changePassword")}</Dropdown.Item>
                  <Dropdown.Item onSelect={() => guardAction(() => void signOut())} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-2 text-sm text-danger outline-none data-highlighted:bg-blush-light"><LogOut size={16} />{t("signOut")}</Dropdown.Item>
                </Dropdown.Content>
              </Dropdown.Portal>
            </Dropdown.Root>
          </div>
        </header>
        <main id="main" className="mx-auto grid max-w-[1500px] min-w-0 gap-5 p-4 sm:gap-6 sm:p-6 xl:p-8">
          {item && !hasPermission(user, item.permissions) ? <Forbidden /> : children}
        </main>
      </div>
    </div>
  );
}

export function AdminShell({ children }: { children: ReactNode }) {
  return <AuthProvider><Shell>{children}</Shell></AuthProvider>;
}
