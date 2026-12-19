import { Suspense } from "react";
import { Outlet, useLocation, useNavigate } from "react-router";
import { t, type UiLang } from "../i18n";
import { useFlags } from "../state";
import { AppFrame } from "./AppFrame";
import { CourseSwitcher } from "./CourseSwitcher";
import { Icon } from "./Icon";
import { navItemsFor, type NavItem } from "./navItems";

/* The route a nav item is current for: "/" only on the exact path, the others on their sub-paths too. */
export function isCurrent(item: NavItem, pathname: string): boolean {
  return item.path === "/" ? pathname === "/" : pathname === item.path || pathname.startsWith(`${item.path}/`);
}

/* Pebble shell: header on top, content, tab bar at the bottom on phones and a side menu from 1024 px. */
export function Shell({ role, lang }: { role: string; lang: UiLang }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { featureEnabled } = useFlags();
  const items = navItemsFor(role, featureEnabled);

  const nav = (
    <nav className="pb-nav" aria-label={t("nav.label", lang)}>
      <div className="pb-nav__brand">{t("app.name", lang)}</div>
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          className="pb-nav__btn"
          aria-current={isCurrent(item, pathname) ? "page" : undefined}
          onClick={() => navigate(item.path)}
        >
          <Icon name={item.icon} />
          <span>{t(item.labelKey, lang)}</span>
        </button>
      ))}
    </nav>
  );

  return (
    <AppFrame lang={lang} nav={nav} switcher={<CourseSwitcher lang={lang} />}>
      <Suspense fallback={<p className="pb-muted" role="status">{t("loading", lang)}</p>}>
        <Outlet context={{ lang, role }} />
      </Suspense>
    </AppFrame>
  );
}
