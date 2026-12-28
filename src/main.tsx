import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { applyTheme, defineHubElements, getLang, onPrefsChange } from "hub/kit";
import { notifyUiLang, setHubLangFallback } from "./i18n";
import { auth } from "./services/hub";
// Pebble: the tokens and the components used by the shell and the kit's elements.
import "shared-style-lib/pebble/src/css/tokens.css";
import "shared-style-lib/pebble/src/css/base.css";
import "shared-style-lib/pebble/src/css/shell.css";
import "shared-style-lib/pebble/src/css/surfaces.css";
import "shared-style-lib/pebble/src/css/button.css";
import "shared-style-lib/pebble/src/css/form.css";
import "shared-style-lib/pebble/src/css/dropdown.css";
import "shared-style-lib/pebble/src/css/menu.css";
import "shared-style-lib/pebble/src/css/appbar.css";
import "shared-style-lib/pebble/src/css/settings.css";
// The "What's new" panel of <hub-changelog> (the version line of the settings page): the kit's own stylesheet.
import "hub/kit/elements/changelog.css";
import "./app.css";
import { App } from "./App";

defineHubElements();
applyTheme();
/* The own UI language falls back to the Hub's shared language; a Hub language change re-renders the app. */
setHubLangFallback(() => getLang(auth.user));
onPrefsChange(() => {
  applyTheme();
  notifyUiLang();
});

/* Production only: the service worker caches the app shell. Never in dev (it would serve stale modules). */
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => { /* the app works without it */ });
  });
}

const queryClient = new QueryClient();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
