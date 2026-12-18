import type { MessageKey } from "../i18n";
import type { FeatureKey } from "../services/settings";

export type NavId = "play" | "progress" | "test" | "translator" | "community" | "settings" | "admin";

export interface NavItem {
  id: NavId;
  labelKey: MessageKey;
  /* Name of a Pebble icon. */
  icon: string;
  path: string;
  adminOnly?: boolean;
  /* Hidden when the admin switched this feature off. */
  feature?: FeatureKey;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { id: "play", labelKey: "nav.play", icon: "play", path: "/" },
  { id: "progress", labelKey: "nav.progress", icon: "activity", path: "/progress" },
  { id: "test", labelKey: "nav.test", icon: "check", path: "/test", feature: "test" },
  { id: "translator", labelKey: "nav.translator", icon: "globe", path: "/translator", feature: "translator" },
  { id: "community", labelKey: "nav.community", icon: "chat", path: "/community", feature: "dashboard" },
  { id: "settings", labelKey: "nav.settings", icon: "settings", path: "/settings" },
  { id: "admin", labelKey: "nav.admin", icon: "power", path: "/admin", adminOnly: true },
];

/* The items a user sees: the admin item only for the `admin` role, feature items only while the feature is on. */
export function navItemsFor(role: string, featureEnabled: (f: FeatureKey) => boolean = () => true): NavItem[] {
  return NAV_ITEMS.filter((item) => (!item.adminOnly || role === "admin") && (!item.feature || featureEnabled(item.feature)));
}
