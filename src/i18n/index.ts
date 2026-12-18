/* UI strings (menus, buttons, game labels). English is the reference and the fallback; the others may lag behind. */
import { getUiLang } from "./lang";
import { bindCurrentLang } from "./messages";

bindCurrentLang(getUiLang);

export { UI_LANGS, type UiLang, type Dictionary } from "./dictionary";
export { FALLBACK_LANG, isUiLang, resolveLang, t, interpolate, type MessageKey, type MessageParams } from "./messages";
export { getUiLang, setUiLang, subscribeUiLang, notifyUiLang, setHubLangFallback, useUiLang, UI_LANG_KEY } from "./lang";
export { DICTIONARIES } from "./dictionary";
