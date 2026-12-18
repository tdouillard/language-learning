import { useEffect } from "react";
import { useLocation } from "react-router";

/* The sign-in comes back to /auth/callback (the registered redirect URI). The static page auth/callback.html finishes it
   (it needs the kit and window.APP_CONFIG, not the app bundle): hand the query over to it. */
export function AuthCallbackPage() {
  const { search } = useLocation();
  useEffect(() => {
    window.location.replace(`${import.meta.env.BASE_URL}auth/callback.html${search}`);
  }, [search]);
  return null;
}
