"use client";

import { useCallback, useRef, useState } from "react";
import { authApi } from "@/lib/api";
import { clearAccount } from "./account";
import { forgetWorkspace } from "./workspace";

/**
 * Leaves the signed-in app with a full page load instead of a client-side router transition.
 * A router transition can sit queued behind other router work (in dev, a burst of HMR rebuilds kept the
 * button spinning for minutes), and it keeps this page's memory alive. A full load does not wait on the
 * router and throws away everything the page held for the previous account.
 */
export function leaveSignedOut(destination = "/login") {
  clearAccount();
  forgetWorkspace();
  window.location.replace(destination);
}

/** Adds `loggedOut=partial` so the login page can say the server may still hold the session. */
function markPartial(destination: string) {
  const url = new URL(destination, window.location.origin);
  url.searchParams.set("loggedOut", "partial");
  return `${url.pathname}${url.search}`;
}

/**
 * Signs out of this browser. The access token is always dropped from memory (authApi.logout `finally`) and
 * the server gets at most a few seconds to confirm, so the visitor always lands on sign-in quickly; when the
 * server could not be reached the login page says the server-side session may still be alive and suggests
 * "sign out everywhere".
 */
export function useLogout() {
  const [pending, setPending] = useState(false);
  const busy = useRef(false);

  const logout = useCallback(async (destination = "/login") => {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    let partial = false;
    try {
      await authApi.logout();
    } catch {
      partial = true;
    }
    leaveSignedOut(partial ? markPartial(destination) : destination);
  }, []);

  return { logout, pending };
}
