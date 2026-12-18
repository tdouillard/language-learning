import { useEffect, useMemo, useRef } from "react";
import { useNavigate } from "react-router";
import { t, type UiLang } from "../i18n";
import { auth } from "../services/hub";

/* The Hub kit's account menu (<hub-profile-menu>): the kit draws and translates it; this wrapper hands it the auth object
   and this app's labels, and turns its Settings item into a route change. */
export function ProfileMenu({ lang }: { lang: UiLang }) {
  const ref = useRef<HTMLElement>(null);
  const navigate = useNavigate();

  const labels = useMemo(
    () => ({
      menu: t("menu.profile", lang),
      signedInAs: t("menu.signedInAs", lang),
      notSignedIn: t("menu.notSignedIn", lang),
      openHub: t("menu.openHub", lang),
      account: t("menu.account", lang),
      language: t("menu.language", lang),
      theme: t("menu.theme", lang),
      light: t("menu.light", lang),
      dark: t("menu.dark", lang),
      settings: t("menu.settings", lang),
      signIn: t("menu.signIn", lang),
      signOut: t("menu.signOut", lang),
    }),
    [lang],
  );

  useEffect(() => {
    if (ref.current) Object.assign(ref.current, { auth, labels });
  }, [labels]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const openSettings = () => navigate("/settings");
    el.addEventListener("hub-settings", openSettings);
    return () => el.removeEventListener("hub-settings", openSettings);
  }, [navigate]);

  return <hub-profile-menu ref={ref} />;
}
