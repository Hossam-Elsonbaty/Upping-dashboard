export type Permission =
  | "catalog.import" | "catalog.export" | "pricing.view_tiers" | "pricing.view_cost" | "pricing.write" | "pricing.set_website_list"
  | "dashboard.view" | "orders.manage" | "orders.ship" | "customers.view" | "reviews.manage"
  | "customers.contact" | "catalog.write" | "inventory.adjust" | "offers.manage" | "newsletter.manage"
  | "content.write" | "settings.manage" | "staff.manage" | "audit.view";

export type Role = "Owner" | "Admin" | "SalesManager" | "ContentEditor" | "Warehouse";

export interface StaffUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  permissions: Permission[];
}

const admin: Permission[] = [
  "catalog.import", "catalog.export", "pricing.view_tiers", "pricing.view_cost", "pricing.write",
  "dashboard.view", "orders.manage", "orders.ship", "customers.view", "customers.contact", "reviews.manage", "catalog.write",
  "inventory.adjust", "offers.manage", "newsletter.manage", "content.write", "settings.manage", "audit.view",
];

export const rolePermissions: Record<Role, Permission[]> = {
  Owner: [...admin, "staff.manage", "pricing.set_website_list"],
  Admin: admin,
  SalesManager: ["catalog.export", "pricing.view_tiers", "dashboard.view", "orders.manage", "customers.view", "reviews.manage", "offers.manage"],
  ContentEditor: ["catalog.export", "dashboard.view", "catalog.write", "content.write"],
  Warehouse: ["catalog.export", "dashboard.view", "orders.ship", "inventory.adjust"],
};

export const navigation = [
  { label: "overview", items: [{ label: "dashboard", path: "/", icon: "dashboard", permissions: ["dashboard.view"] }] },
  { label: "sales", items: [
    { label: "orders", path: "/orders", icon: "orders", permissions: ["orders.manage", "orders.ship"] },
    { label: "customers", path: "/customers", icon: "customers", permissions: ["customers.view"] },
    { label: "reviews", path: "/reviews", icon: "reviews", permissions: ["reviews.manage"] },
  ] },
  { label: "catalog", items: [
    { label: "products", path: "/products", icon: "products", permissions: ["catalog.export", "catalog.write", "inventory.adjust"] },
    { label: "categories", path: "/categories", icon: "categories", permissions: ["catalog.write"] },
    { label: "brands", path: "/brands", icon: "brands", permissions: ["catalog.write"] },
  ] },
  { label: "marketing", items: [
    { label: "offers", path: "/offers", icon: "offers", permissions: ["offers.manage"] },
    { label: "promos", path: "/promo-codes", icon: "promos", permissions: ["offers.manage"] },
    { label: "newsletter", path: "/newsletter", icon: "newsletter", permissions: ["newsletter.manage"] },
  ] },
  { label: "content", items: [
    { label: "banners", path: "/banners", icon: "banners", permissions: ["content.write"] },
    { label: "announcements", path: "/announcements", icon: "announcements", permissions: ["content.write"] },
    { label: "media", path: "/media", icon: "media", permissions: ["content.write"] },
  ] },
  { label: "settings", items: [
    { label: "storeSettings", path: "/settings", icon: "settings", permissions: ["settings.manage"] },
    { label: "staff", path: "/staff", icon: "staff", permissions: ["staff.manage"] },
    { label: "audit", path: "/audit-log", icon: "audit", permissions: ["audit.view"] },
  ] },
] as const;

export function hasPermission(user: StaffUser, permissions: readonly Permission[]) {
  return permissions.some((permission) => user.permissions.includes(permission));
}

export function visibleNavigation(user: StaffUser) {
  return navigation.map(({ label, items }) => ({
    label,
    items: [...items].filter((item) => hasPermission(user, item.permissions)),
  })).filter(({ items }) => items.length);
}
