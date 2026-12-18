import { Outlet, useLocation, useNavigate } from "react-router";
import { t, type UiLang } from "../i18n";
import { useFlags } from "../state";
import { CourseSwitcher } from "./CourseSwitcher";
import { Icon } from "./Icon";
import { ProfileMenu } from "./ProfileMenu";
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

  return (
    <div className="pb-app">
      <a className="skip-link" href="#main">{t("nav.skip", lang)}</a>
      <header className="pb-top">
        <div className="shell-top">
          <span className="shell-brand">{t("app.name", lang)}</span>
          <CourseSwitcher lang={lang} />
          <ProfileMenu lang={lang} />
        </div>
      </header>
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
      <main className="pb-main" id="main" tabIndex={-1}>
        <div className="pb-view">
          <Outlet context={{ lang, role }} />
        </div>
      </main>
    </div>
  );
}
