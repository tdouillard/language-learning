import { t, type UiLang } from "../../i18n";

/** The part of the Hub's auth object this page needs (so tests can pass a stub). */
export interface AccountAuth { accountUrl(): string; signOut(): Promise<unknown> }

/* Account details live on the Hub: this links there, and signs out. */
export function AccountSection({ lang, auth }: { lang: UiLang; auth: AccountAuth }) {
  return (
    <>
      <h2 className="pb-settings__section-title" id="settings-account">{t("settings.account.title", lang)}</h2>
      <p className="pb-settings__section-hint">{t("settings.account.hint", lang)}</p>
      <div className="pb-setting">
        <span>
          <span className="pb-setting__label">{t("settings.account.manage", lang)}</span>
          <span className="pb-setting__hint">{t("settings.account.manageHint", lang)}</span>
        </span>
        <span className="pb-setting__control">
          <a className="pb-btn" href={auth.accountUrl()}>{t("settings.account.open", lang)}</a>
        </span>
      </div>
      <div className="pb-setting">
        <span className="pb-setting__label">{t("settings.account.signOutLabel", lang)}</span>
        <span className="pb-setting__control">
          <button type="button" className="pb-btn pb-btn--danger" onClick={() => void auth.signOut()}>{t("menu.signOut", lang)}</button>
        </span>
      </div>
    </>
  );
}
