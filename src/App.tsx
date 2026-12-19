import { Suspense, lazy, useState, useSyncExternalStore } from "react";
import { Route, Routes } from "react-router";
import { AuthedApp } from "./app/AuthedApp";
import { AppFrame } from "./components/AppFrame";
import { readDemoParams } from "./app/demo/params";
import { Onboarding } from "./app/Onboarding";
import { t, useUiLang, type UiLang } from "./i18n";
import { createSupabaseRepo } from "./services";
import { auth, hub } from "./services/hub";
import { AuthCallbackPage } from "./pages/AuthCallbackPage";
import { NoAccessPage } from "./pages/NoAccessPage";
import { SignInPage } from "./pages/SignInPage";

/* Pages other than sign-in are split into their own chunks so the first load stays small. */
const AdminPage = lazy(() => import("./pages/AdminPage").then((m) => ({ default: m.AdminPage })));
const CommunityPage = lazy(() => import("./pages/CommunityPage").then((m) => ({ default: m.CommunityPage })));
const DevGames = import.meta.env.DEV ? lazy(() => import("./pages/DevGames").then((m) => ({ default: m.DevGames }))) : null;
const Play = lazy(() => import("./pages/Play").then((m) => ({ default: m.Play })));
const ProgressPage = lazy(() => import("./pages/ProgressPage").then((m) => ({ default: m.ProgressPage })));
const SettingsPage = lazy(() => import("./pages/SettingsPage").then((m) => ({ default: m.SettingsPage })));
const TestPage = lazy(() => import("./pages/TestPage").then((m) => ({ default: m.TestPage })));
const TranslatorPage = lazy(() => import("./pages/TranslatorPage").then((m) => ({ default: m.TranslatorPage })));

/* Dev-only demo mode (`?demo=1`): the module graph below is behind import.meta.env.DEV, so a production build has none of it. */
const DemoApp = import.meta.env.DEV ? lazy(() => import("./app/demo/DemoApp")) : null;
const repo = createSupabaseRepo(hub);

/* A snapshot of the sign-in state, so the gate follows token refreshes and sign-out. */
function useAuthState() {
  const token = useSyncExternalStore(
    (notify) => {
      window.addEventListener("storage", notify);
      return () => window.removeEventListener("storage", notify);
    },
    () => hub.session?.access_token ?? "",
  );
  return { token, signedIn: auth.signedIn, hasAccess: auth.hasAccess, role: auth.role };
}

function gateElement(lang: UiLang, demo: string | null, a: ReturnType<typeof useAuthState>) {
  if (demo && DemoApp) return <Suspense fallback={null}><DemoApp role={demo} lang={lang} /></Suspense>;
  if (!a.signedIn || !auth.user) return <AppFrame lang={lang}><SignInPage lang={lang} /></AppFrame>;
  if (!a.hasAccess) return <AppFrame lang={lang}><NoAccessPage lang={lang} /></AppFrame>;
  return <AuthedApp repo={repo} userId={auth.user.id} role={a.role} lang={lang} />;
}

/* Gate: callback route, then signed out (sign-in screen), then signed in without access, then the data layer and shell. */
export function App() {
  const lang = useUiLang();
  const authState = useAuthState();
  const [demo] = useState(() => (import.meta.env.DEV ? (readDemoParams()?.role ?? null) : null));
  const role = demo ?? authState.role;

  return (
    <Suspense fallback={<AppFrame lang={lang}><p className="pb-muted" role="status">{t("loading", lang)}</p></AppFrame>}>
    <Routes>
      <Route path="/auth/callback" element={<AuthCallbackPage />} />
      {/* Dev-only playground, outside the sign-in gate so games can be tried locally without a login. */}
      {DevGames && <Route path="/dev/games" element={<DevGames />} />}
      <Route path="*" element={gateElement(lang, demo, authState)}>
        <Route index element={<Play />} />
        <Route path="progress" element={<ProgressPage />} />
        <Route path="test" element={<TestPage />} />
        <Route path="translator" element={<TranslatorPage />} />
        <Route path="community" element={<CommunityPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="add-language" element={<Onboarding lang={lang} mode="add" />} />
        {role === "admin" && <Route path="admin" element={<AdminPage />} />}
        <Route path="*" element={<Play />} />
      </Route>
    </Routes>
    </Suspense>
  );
}
